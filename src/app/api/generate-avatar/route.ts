import { NextResponse } from "next/server";

const TEXT_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
const IMAGE_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
];
const RETRYABLE_STATUSES = new Set([400, 404, 429, 500, 503]);

interface AvatarRequestBody {
  name?: string;
  genderId?: string;
  raceId?: string;
  classId?: string;
  race?: string;
  gender?: string;
  currentClass?: string;
  personality?: string;
  backstory?: string;
}

function resolveGenderDesc(body: AvatarRequestBody): string {
  const id = (body.genderId || "").toLowerCase();
  const th = (body.gender || "").trim();
  if (id === "female" || th.includes("หญิง")) {
    return "female";
  }
  if (id === "nonbinary" || th.includes("อิสระ") || th.includes("ไม่ระบุ")) {
    return "androgynous";
  }
  return "male, masculine features";
}

function resolveRaceDesc(body: AvatarRequestBody): string {
  const id = (body.raceId || "").toLowerCase();
  const th = (body.race || "").trim();
  if (id === "elf" || th.includes("เอลฟ์")) {
    return "dark-fantasy elf with long pointed ears and sharp piercing eyes";
  }
  if (id === "dwarf" || th.includes("คนแคระ")) {
    return "sturdy battle-hardened dwarf with braided hair and rugged weathered face";
  }
  if (id === "tiefling" || th.includes("ไทฟ์ลิง")) {
    return "tiefling with curved obsidian horns and glowing amber eyes";
  }
  return "human adventurer with weathered features";
}

function resolveClassDesc(body: AvatarRequestBody): string {
  const id = (body.classId || "").toLowerCase();
  const cls = (body.currentClass || "").toLowerCase();

  if (
    id === "samurai" ||
    cls.includes("ซามูไร") ||
    cls.includes("ดาบวายุ") ||
    cls.includes("ดาบอสูร") ||
    cls.includes("จอมดาบ")
  ) {
    return "samurai warrior wearing dark lacquered feudal Japanese samurai armor (kabuto or shoulder plates) with crimson cords, gripping a gleaming curved katana sword";
  }
  if (
    id === "gunslinger" ||
    cls.includes("มือปืน") ||
    cls.includes("แม่นปืน") ||
    cls.includes("ดวลปืน") ||
    cls.includes("กระสุน") ||
    cls.includes("มัจจุราชไร้เสียง")
  ) {
    return "dark fantasy gunslinger wearing a weathered gothic black leather trench coat, wide-brimmed hat, bandolier, holding an ornate silver-engraved flintlock revolver with faint gunsmoke";
  }
  if (
    id === "rogue" ||
    cls.includes("โจร") ||
    cls.includes("นักฆ่า") ||
    cls.includes("มัจจุราช") ||
    cls.includes("เงา")
  ) {
    return "shadow rogue wearing a hooded dark stitched leather cloak, leather pauldrons, holding twin curved daggers amidst dark mist";
  }
  if (
    id === "mage" ||
    cls.includes("จอมเวท") ||
    cls.includes("ปราชญ์") ||
    cls.includes("เพลิง")
  ) {
    return "arcane mage wearing ornate dark velvet robes with antique gold embroidery, holding a glowing crystal arcane staff with floating runes";
  }
  return "knight warrior wearing weathered obsidian-and-gold medieval plate armor, gripping a steel longsword";
}

async function translateMoodAndDetail(
  apiKey: string | undefined,
  personality?: string,
  backstory?: string
): Promise<string> {
  const hasThaiContext = Boolean(personality?.trim() || backstory?.trim());
  if (
    !hasThaiContext ||
    !apiKey ||
    apiKey === "your_gemini_api_key_here"
  ) {
    return "";
  }

  const prompt = `Translate the character's personality and backstory into a short 8-14 word English visual expression/detail phrase (NO class, NO gender, NO race, NO quotes, ASCII English only):
Personality: ${personality || ""}
Backstory: ${(backstory || "").slice(0, 200)}`;

  for (const model of TEXT_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const generationConfig: Record<string, unknown> = {
      temperature: 0.5,
      maxOutputTokens: 60,
    };
    if (/^gemini-2\.5-flash/.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig,
        }),
        signal: AbortSignal.timeout(6000),
      });

      if (!res.ok) continue;

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
        ?.replace(/^["']|["']$/g, "")
        .trim();

      if (text && /^[\x20-\x7E]+$/.test(text)) {
        return text;
      }
    } catch {
      // Ignore and try next model
    }
  }

  return "";
}

async function tryGeminiImage(
  apiKey: string | undefined,
  englishPrompt: string
): Promise<string | null> {
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return null;
  }

  for (let i = 0; i < IMAGE_MODELS.length; i++) {
    const model = IMAGE_MODELS[i];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: englishPrompt }] }],
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"],
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        if (RETRYABLE_STATUSES.has(res.status) && i < IMAGE_MODELS.length - 1) {
          continue;
        }
        return null;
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

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const mime = imgPart.inlineData.mimeType || "image/png";
        return `data:${mime};base64,${imgPart.inlineData.data}`;
      }
    } catch {
      // Continue to next model or Pollinations fallback
    }
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AvatarRequestBody;
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    // Build deterministic core visual traits in pure English
    const genderDesc = resolveGenderDesc(body);
    const raceDesc = resolveRaceDesc(body);
    const classDesc = resolveClassDesc(body);
    const moodClause = await translateMoodAndDetail(
      apiKey,
      body.personality,
      body.backstory
    );

    const styleSuffix =
      "Dark Fantasy tabletop RPG character portrait, Souls-like gothic painterly oil art, moody obsidian fog background, dramatic chiaroscuro torchlight, dark gold and crimson palette, centered upper-body portrait, no text, no watermark, no modern clothes";

    const englishPrompt = [
      `A ${genderDesc} ${raceDesc}`,
      classDesc,
      moodClause,
      styleSuffix,
    ]
      .filter(Boolean)
      .join(", ");

    // Try Gemini Image first, fallback to Pollinations.ai (Flux model for high prompt adherence)
    const geminiAvatar = await tryGeminiImage(apiKey, englishPrompt);
    if (geminiAvatar) {
      return NextResponse.json({
        avatarUrl: geminiAvatar,
        prompt: englishPrompt,
        provider: "gemini",
      });
    }

    const seed = Math.floor(Math.random() * 1_000_000);
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      englishPrompt
    )}?width=512&height=512&model=flux&nologo=true&seed=${seed}`;

    return NextResponse.json({
      avatarUrl: pollinationsUrl,
      prompt: englishPrompt,
      provider: "pollinations",
    });
  } catch (err) {
    console.error("/api/generate-avatar error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างรูปตัวละครได้" },
      { status: 500 }
    );
  }
}
