import { NextResponse } from "next/server";
import type { CharacterClass, CharacterGender, CharacterRace } from "@/types/game";

const IMAGE_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image",
];
const RETRYABLE_STATUSES = new Set([503, 429, 404]);

const RACE_PROMPT: Record<CharacterRace, string> = {
  human: "human adventurer with weathered features",
  elf: "graceful dark-fantasy elf with pointed ears and sharp piercing eyes",
  dwarf: "sturdy battle-hardened dwarf with braided hair and rugged features",
  tiefling:
    "mysterious tiefling with curved obsidian horns, glowing eyes, and arcane aura",
};

const GENDER_PROMPT: Record<CharacterGender, string> = {
  male: "male",
  female: "female",
  nonbinary: "androgynous",
};

const CLASS_PROMPT: Record<CharacterClass, string> = {
  warrior:
    "wearing weathered obsidian-and-gold plate armor, gripping a steel longsword",
  rogue:
    "wearing a hooded dark stitched leather cloak with twin curved daggers and misty shadows",
  mage:
    "wearing ornate dark velvet robes with gold embroidery, holding a glowing sapphire arcane staff with floating runes",
  samurai:
    "wearing dark lacquered samurai armor with crimson cord details, gripping a gleaming curved katana blade",
  gunslinger:
    "wearing a weathered dark fantasy long coat and wide-brimmed hat, holding an ornate silver-engraved flintlock revolver with faint gunsmoke",
};

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json(
      { error: "Missing GEMINI_API_KEY" },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      gender?: CharacterGender;
      raceId?: CharacterRace;
      classId?: CharacterClass;
      personality?: string;
      backstory?: string;
    };

    const genderDesc = GENDER_PROMPT[body.gender ?? "male"] ?? "male";
    const raceDesc = RACE_PROMPT[body.raceId ?? "human"] ?? RACE_PROMPT.human;
    const classDesc = CLASS_PROMPT[body.classId ?? "warrior"] ?? CLASS_PROMPT.warrior;
    const personalityHint = body.personality?.trim()
      ? `Expression and demeanor reflecting: ${body.personality.trim()}.`
      : "";
    const backstoryHint = body.backstory?.trim()
      ? `Subtle atmospheric details inspired by their background: ${body.backstory
          .trim()
          .slice(0, 220)}.`
      : "";

    const prompt = `Square painterly Dark Fantasy tabletop RPG character portrait of a ${genderDesc} ${raceDesc}, ${classDesc}. ${personalityHint} ${backstoryHint} Dramatic chiaroscuro torchlight against a dark moody background, rich textures, high detail, centered bust portrait, NO text, NO letters, NO watermarks.`;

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
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ["TEXT", "IMAGE"],
            },
          }),
          signal: AbortSignal.timeout(20000),
        });

        if (!res.ok) {
          if (RETRYABLE_STATUSES.has(res.status) && i < IMAGE_MODELS.length - 1) {
            continue;
          }
          return NextResponse.json(
            { error: `Image API error (${res.status})` },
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

        const parts = data?.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find((p) => p.inlineData?.data);
        if (imgPart?.inlineData?.data) {
          const mime = imgPart.inlineData.mimeType || "image/png";
          return NextResponse.json({
            imageDataUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
          });
        }
      } catch (err) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        if (isTimeout && i < IMAGE_MODELS.length - 1) {
          continue;
        }
        throw err;
      }
    }

    return NextResponse.json(
      { error: "No image returned by Gemini" },
      { status: 502 }
    );
  } catch (err) {
    console.error("/api/character/portrait error:", err);
    return NextResponse.json(
      { error: "Failed to generate character portrait" },
      { status: 500 }
    );
  }
}
