import { NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const TTS_MODELS = [
  "gemini-2.5-flash-preview-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
];
const RETRYABLE_STATUSES = new Set([400, 404, 429, 500, 503]);

function sanitizeText(raw: string): string {
  return raw
    .replace(/[*_`#>~]/g, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/(\.{2,}|…+|[!?]{2,}|[.,!?\s]+$)/g, "")
    .trim()
    .slice(0, 1200);
}

function parseSampleRate(mimeType?: string): number {
  if (!mimeType) return 24000;
  const match = mimeType.match(/rate=(\d+)/i);
  if (match && match[1]) {
    const parsed = Number(match[1]);
    if (!Number.isNaN(parsed) && parsed >= 8000 && parsed <= 96000) {
      return parsed;
    }
  }
  return 24000;
}

/**
 * Strips any trailing digital pop / static burst from 16-bit LE mono PCM,
 * applies raised-cosine fade-in/fade-out ramps, and appends trailing silence.
 */
function wrapPcmInWav(rawPcm: Buffer, sampleRate: number): Uint8Array {
  let sampleCount = Math.floor(rawPcm.length / 2);
  if (sampleCount === 0) {
    return new Uint8Array(44);
  }

  // 1. Detect post-silence static burst in the last 350ms
  const windowSamples = Math.max(1, Math.floor(sampleRate * 0.01)); // 10ms window
  const tailScanSamples = Math.min(sampleCount, Math.floor(sampleRate * 0.35));
  const scanStart = sampleCount - tailScanSamples;

  let quietGapSample: number | null = null;
  for (let start = scanStart; start + windowSamples <= sampleCount; start += windowSamples) {
    let sumSq = 0;
    for (let j = 0; j < windowSamples; j++) {
      const s = rawPcm.readInt16LE((start + j) * 2);
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / windowSamples);
    if (rms < 450 && quietGapSample === null) {
      quietGapSample = start;
    } else if (rms > 900 && quietGapSample !== null) {
      // Found a loud burst after a quiet gap near the end -> cut at the quiet gap
      sampleCount = Math.max(windowSamples, quietGapSample);
      break;
    }
  }

  // 2. Detect high-slew digital spike in the last 300ms
  const spikeScanStart = Math.max(1, sampleCount - Math.floor(sampleRate * 0.3));
  for (let i = spikeScanStart; i < sampleCount; i++) {
    const prev = rawPcm.readInt16LE((i - 1) * 2);
    const curr = rawPcm.readInt16LE(i * 2);
    if (Math.abs(curr - prev) > 14000) {
      sampleCount = Math.max(1, i - 4);
      break;
    }
  }

  // 3. Trim the final 40ms of raw decoder tail if total audio > 300ms
  const trimTailSamples = Math.floor(sampleRate * 0.04);
  if (sampleCount > Math.floor(sampleRate * 0.3) + trimTailSamples) {
    sampleCount -= trimTailSamples;
  }

  const pcmBuffer = Buffer.alloc(sampleCount * 2);
  rawPcm.copy(pcmBuffer, 0, 0, sampleCount * 2);

  // 4. 15ms raised-cosine fade-in
  const fadeInSamples = Math.min(sampleCount, Math.floor(sampleRate * 0.015));
  for (let i = 0; i < fadeInSamples; i++) {
    const t = i / fadeInSamples;
    const gain = 0.5 * (1 - Math.cos(Math.PI * t));
    const sample = pcmBuffer.readInt16LE(i * 2);
    pcmBuffer.writeInt16LE(Math.round(sample * gain), i * 2);
  }

  // 5. 100ms raised-cosine fade-out
  const fadeOutSamples = Math.min(sampleCount, Math.floor(sampleRate * 0.1));
  for (let i = 0; i < fadeOutSamples; i++) {
    const idx = sampleCount - 1 - i;
    const t = i / fadeOutSamples;
    const gain = 0.5 * (1 - Math.cos(Math.PI * t));
    const sample = pcmBuffer.readInt16LE(idx * 2);
    pcmBuffer.writeInt16LE(Math.round(sample * gain), idx * 2);
  }

  // 6. 150ms pure zero-byte trailing silence
  const silenceBytes = Math.floor(sampleRate * 0.15) * 2;
  const paddedPcm = Buffer.concat([pcmBuffer, Buffer.alloc(silenceBytes)]);

  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = paddedPcm.length;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM subchunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return new Uint8Array(Buffer.concat([header, paddedPcm]));
}

function extractPcmFromWavIfNeeded(buf: Buffer): Buffer {
  if (
    buf.length >= 44 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WAVE"
  ) {
    const dataIdx = buf.indexOf("data", 12, "ascii");
    if (dataIdx !== -1 && dataIdx + 8 <= buf.length) {
      return buf.subarray(dataIdx + 8);
    }
    return buf.subarray(44);
  }
  return buf;
}

async function synthesizeWithMicrosoft(text: string): Promise<Uint8Array> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(
    "th-TH-NiwatNeural",
    OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
  );

  return new Promise<Uint8Array>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      tts.close();
      reject(new Error("Microsoft Neural TTS timed out"));
    }, 8000);

    try {
      const { audioStream } = tts.toStream(text);
      audioStream.on("data", (chunk: Buffer | Uint8Array) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on("end", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        tts.close();
        if (chunks.length === 0) {
          reject(new Error("Empty audio stream from Microsoft TTS"));
          return;
        }
        resolve(new Uint8Array(Buffer.concat(chunks)));
      });
      audioStream.on("error", (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        tts.close();
        reject(err);
      });
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        tts.close();
        reject(err);
      }
    }
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      provider?: "microsoft" | "google";
    };
    const cleaned = sanitizeText(body?.text || "");
    if (!cleaned) {
      return NextResponse.json({ error: "Empty text" }, { status: 400 });
    }

    const provider = body?.provider === "google" ? "google" : "microsoft";

    if (provider === "microsoft") {
      try {
        const mp3Bytes = await synthesizeWithMicrosoft(cleaned);
        return new NextResponse(mp3Bytes as unknown as BodyInit, {
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      } catch (msErr) {
        console.error("Microsoft Neural TTS error:", msErr);
        return NextResponse.json(
          { error: "Microsoft Neural TTS unavailable" },
          { status: 502 }
        );
      }
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        { error: "Missing GEMINI_API_KEY" },
        { status: 500 }
      );
    }

    const payload = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: cleaned,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: "Fenrir",
            },
          },
        },
      },
    });

    let lastStatus = 502;
    let lastDetail = "";

    for (let i = 0; i < TTS_MODELS.length; i++) {
      const model = TTS_MODELS[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: payload,
          signal: AbortSignal.timeout(8000),
        });

        if (!res.ok) {
          lastStatus = res.status;
          const errText = await res.text();
          console.error("Gemini TTS error:", model, res.status, errText);
          try {
            const errJson = JSON.parse(errText) as { error?: { message?: string } };
            if (errJson?.error?.message) {
              lastDetail = errJson.error.message;
            }
          } catch {
            // Ignore non-JSON error body
          }
          if (RETRYABLE_STATUSES.has(res.status) && i < TTS_MODELS.length - 1) {
            continue;
          }
          return NextResponse.json(
            { error: `TTS API error (${lastStatus}): ${lastDetail}` },
            { status: 502 }
          );
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                inlineData?: { data?: string; mimeType?: string };
              }>;
            };
          }>;
        };

        const inlineData = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inlineData?.data) {
          console.warn("Gemini TTS returned no inlineData for model:", model);
          if (i < TTS_MODELS.length - 1) {
            continue;
          }
          return NextResponse.json(
            { error: "No audio returned by Gemini TTS" },
            { status: 502 }
          );
        }

        const rawAudio = Buffer.from(inlineData.data, "base64");
        const mime = (inlineData.mimeType || "").toLowerCase();

        if (mime.includes("mpeg") || mime.includes("mp3") || mime.includes("ogg")) {
          return new NextResponse(new Uint8Array(rawAudio) as unknown as BodyInit, {
            headers: {
              "Content-Type": inlineData.mimeType || "audio/mpeg",
              "Cache-Control": "no-store",
            },
          });
        }

        const pcmBuffer = extractPcmFromWavIfNeeded(rawAudio);
        const sampleRate = parseSampleRate(inlineData.mimeType);
        const wavBytes = wrapPcmInWav(pcmBuffer, sampleRate);

        return new NextResponse(wavBytes as unknown as BodyInit, {
          headers: {
            "Content-Type": "audio/wav",
            "Cache-Control": "no-store",
          },
        });
      } catch (err) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        if (isTimeout && i < TTS_MODELS.length - 1) {
          continue;
        }
        throw err;
      }
    }

    return NextResponse.json({ error: "TTS unavailable" }, { status: 502 });
  } catch (err) {
    console.error("/api/tts error:", err);
    return NextResponse.json(
      { error: "Failed to synthesize speech" },
      { status: 500 }
    );
  }
}
