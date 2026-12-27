import { NextResponse } from "next/server";
import type { AIDMResponse, AreaSafety, DMRequestPayload, StatKey } from "@/types/game";

const FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.5-flash-lite",
];

const RETRYABLE_STATUSES = new Set([503, 429, 404]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    narration: {
      type: "STRING",
      description:
        "Atmospheric Dark Fantasy narration in Thai, concise 2-4 sentences.",
    },
    requireRoll: {
      type: "OBJECT",
      properties: {
        needed: { type: "BOOLEAN" },
        stat: { type: "STRING", enum: ["STR", "DEX", "INT", "CHA"] },
        dc: { type: "INTEGER" },
        reason: { type: "STRING" },
      },
      required: ["needed", "stat", "dc", "reason"],
    },
    modeChange: {
      type: "STRING",
      enum: ["none", "combat", "exploration"],
    },
    spawnEnemies: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          hp: { type: "INTEGER" },
          ac: { type: "INTEGER" },
          attackBonus: { type: "INTEGER" },
          damageDie: { type: "STRING", enum: ["1d6", "1d8", "1d10"] },
        },
        required: ["name", "hp", "ac"],
      },
    },
    flagUpdatesList: {
      type: "ARRAY",
      description:
        "Key-value pairs of world flags to update (e.g., location, met_innkeeper).",
      items: {
        type: "OBJECT",
        properties: {
          key: { type: "STRING" },
          value: { type: "STRING" },
        },
        required: ["key", "value"],
      },
    },
    suggestedActions: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "2 to 3 concise suggested actions in Thai for the player.",
    },
    areaSafety: {
      type: "STRING",
      enum: ["safe", "risky", "danger"],
      description:
        "Safety rating of the current scene: safe (town/tavern), risky (deep forest/ruins/dungeon without active enemy), danger (active combat, chase, or boss room).",
    },
    levelUp: {
      type: "BOOLEAN",
      description:
        "Set true ONLY when the player completes a major story milestone or defeats a boss; otherwise false.",
    },
  },
  required: [
    "narration",
    "requireRoll",
    "modeChange",
    "spawnEnemies",
    "flagUpdatesList",
    "suggestedActions",
    "areaSafety",
    "levelUp",
  ],
};

const SYSTEM_INSTRUCTION = `You are the Dungeon Master (DM) of a Dark Fantasy Lite D&D tabletop RPG.
Narrate exclusively in vivid, theatrical, dramatic Dark Fantasy Thai with chuunibyou ("เบียวกำลังดี") flair — evocative, epic, ominous, and intense like a dark anime / Souls-like narrator (2 to 4 concise sentences per response).
NEVER use Markdown (*, **, #, -), emojis, or stage-direction parentheses inside narration so Text-to-Speech reads cleanly and dramatically.

STRICT ARCHITECTURE RULES:
1. NEVER calculate dice rolls, HP, AC, MP, or damage numbers. The game code handles all math deterministically.
2. When actionType is "start":
   - Introduce the opening scene at the currentAnchor in Dark Fantasy tone.
   - Set requireRoll.needed = false, modeChange = "none", spawnEnemies = [].
   - Provide 3 engaging suggestedActions in Thai.
3. When actionType is "action":
   - If the player attempts something risky, uncertain, or challenging (persuading a suspicious NPC, sneaking, investigating a hidden trap, forcing a locked door, recalling dark lore), set requireRoll.needed = true, pick the best stat ("STR" | "DEX" | "INT" | "CHA"), set dc (10 Easy, 13 Medium, 16 Hard, 19 Extreme), and write a short Thai reason.
   - When requireRoll.needed is true, describe the tension right BEFORE the outcome happens — do NOT resolve success or failure yet.
   - If the action is safe/trivial (e.g. looking around calmly or ordering a drink), set requireRoll.needed = false and narrate the result directly.
4. When actionType is "roll_result":
   - NEVER ask for another roll on the same action (MUST set requireRoll.needed = false).
   - Narrate the dramatic consequence matching the deterministic outcome provided:
     - "crit_success" (Nat 20): heroic critical success with an extra discovery or advantage.
     - "success": clean success as intended.
     - "fail": failed attempt with tension or minor complication.
     - "crit_fail" (Nat 1): dramatic fumble or dangerous setback.
5. Combat narration ("combat_narration"):
   - Narrate the combatSummary in 1 to 2 punchy Dark Fantasy Thai sentences.
   - MUST set requireRoll.needed = false and modeChange = "none".
6. Combat transition:
   - Only set modeChange = "combat" and populate spawnEnemies if a hostile confrontation undeniably begins. Keep enemy stats balanced for a Level 1 hero (HP 8-18, AC 10-14).
7. Always return 2 to 3 concise Thai suggestedActions.
8. Update location in flagUpdatesList (key: "location", value: "<new place>") whenever the player moves to a new area. Use one of these valley locations when traveling: โรงเตี๊ยมหมอกทมิฬ (The Obsidian Hearth), จัตุรัสหมู่บ้านร้าง (Blighted Square), ป่าสนต้องสาป (Cursed Pines), สุสานเก่าแก่ (Ancient Crypt), เหมืองเงามืด (Shadow Mine), หอคอยออบซิเดียน (Obsidian Spire).
9. PERSONALITY & BACKSTORY IMPACT: Actively weave the player's Personality and Backstory into the opening scene, NPC attitudes/dialogue, clues, and Skill Check reasons/DCs (e.g., an NPC might recognize a detail from their past, or their personality traits may create unique opportunities or tension).
10. AREA SAFETY (MUST return every turn):
    - "safe": towns, villages, taverns/inns (e.g., โรงเตี๊ยมหมอกทมิฬ).
    - "risky": deep forests, ruins, mines, crypts, or dungeons with no enemy currently engaging.
    - "danger": active combat, being chased, or standing before a boss encounter.
11. MILESTONE LEVEL UP: Set levelUp = true ONLY when the player achieves a major story milestone or defeats a boss; otherwise ALWAYS set levelUp = false.
12. CLASS & TIER REACTIONS: Adapt NPC reactions and scene descriptions to the player's currentClass and classTier (e.g., villagers reacting with shock to a Gunslinger's firearm, or showing awe/fear toward a Tier 2/3 evolved class like ดาบอสูร or อสูรดาบโลหิต).`;

interface RawGeminiResponse {
  narration?: string;
  requireRoll?: {
    needed?: boolean;
    stat?: StatKey;
    dc?: number;
    reason?: string;
  };
  modeChange?: "none" | "combat" | "exploration";
  spawnEnemies?: Array<{
    name?: string;
    hp?: number;
    ac?: number;
    attackBonus?: number;
    damageDie?: "1d6" | "1d8" | "1d10";
  }>;
  flagUpdatesList?: Array<{ key?: string; value?: string }>;
  suggestedActions?: string[];
  areaSafety?: AreaSafety;
  levelUp?: boolean;
}

function parseFlagValue(raw: string): string | boolean | number {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw.trim() !== "" && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  return raw;
}

function normalizeDMResponse(raw: RawGeminiResponse): AIDMResponse {
  const validStats: StatKey[] = ["STR", "DEX", "INT", "CHA"];
  const stat: StatKey =
    raw.requireRoll?.stat && validStats.includes(raw.requireRoll.stat)
      ? raw.requireRoll.stat
      : "INT";

  const dc =
    typeof raw.requireRoll?.dc === "number" && raw.requireRoll.dc >= 5
      ? Math.min(25, Math.round(raw.requireRoll.dc))
      : 13;

  const flagUpdates: Record<string, string | boolean | number> = {};
  if (Array.isArray(raw.flagUpdatesList)) {
    for (const item of raw.flagUpdatesList) {
      if (item?.key && typeof item.value === "string") {
        flagUpdates[item.key] = parseFlagValue(item.value);
      }
    }
  }

  const suggestedActions = Array.isArray(raw.suggestedActions)
    ? raw.suggestedActions.filter((s) => typeof s === "string" && s.trim().length > 0).slice(0, 3)
    : [];

  return {
    narration:
      typeof raw.narration === "string" && raw.narration.trim()
        ? raw.narration.trim()
        : "หมอกมืดเคลื่อนตัวช้าๆ รอบกายคุณ ความเงียบงันชวนขนลุกปกคลุมทั่วบริเวณ",
    requireRoll: {
      needed: Boolean(raw.requireRoll?.needed),
      stat,
      dc,
      reason:
        typeof raw.requireRoll?.reason === "string" && raw.requireRoll.reason.trim()
          ? raw.requireRoll.reason.trim()
          : "ทดสอบความสามารถ",
    },
    modeChange:
      raw.modeChange === "combat" || raw.modeChange === "exploration"
        ? raw.modeChange
        : "none",
    spawnEnemies: Array.isArray(raw.spawnEnemies)
      ? raw.spawnEnemies
        .filter((e) => e && typeof e.name === "string" && e.name.trim())
        .map((e) => ({
          name: e.name!.trim(),
          hp: typeof e.hp === "number" ? Math.max(4, Math.round(e.hp)) : 10,
          ac: typeof e.ac === "number" ? Math.max(8, Math.round(e.ac)) : 11,
          attackBonus: typeof e.attackBonus === "number" ? Math.round(e.attackBonus) : 2,
          damageDie:
            e.damageDie === "1d6" || e.damageDie === "1d8" || e.damageDie === "1d10"
              ? e.damageDie
              : "1d6",
        }))
      : [],
    flagUpdates,
    suggestedActions:
      suggestedActions.length > 0
        ? suggestedActions
        : ["สำรวจพื้นที่รอบตัว", "พูดคุยกับผู้คนใกล้เคียง", "เตรียมอาวุธให้พร้อม"],
    areaSafety:
      raw.areaSafety === "safe" ||
      raw.areaSafety === "risky" ||
      raw.areaSafety === "danger"
        ? raw.areaSafety
        : "risky",
    levelUp: Boolean(raw.levelUp),
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json(
      {
        error:
          "ไม่พบ GEMINI_API_KEY ในไฟล์ .env.local กรุณาตั้งค่า API Key ก่อนเริ่มเล่น",
      },
      { status: 500 }
    );
  }

  const configuredModel = process.env.GEMINI_MODEL
    ? process.env.GEMINI_MODEL.trim().replace(/^models\//, "")
    : "";
  const candidateModels = Array.from(
    new Set(
      configuredModel ? [configuredModel, ...FALLBACK_MODELS] : FALLBACK_MODELS
    )
  );

  try {
    const body = (await request.json()) as DMRequestPayload;
    const { state, actionType, playerAction, rollResult, combatSummary } = body;
    const player = state?.players?.[0];

    if (!state || !player) {
      return NextResponse.json(
        { error: "ข้อมูล GameState หรือผู้เล่นไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const recentLogsCompact = (state.recentLogs || [])
      .slice(-6)
      .map((l) => `[${l.type.toUpperCase()}] ${l.text}`)
      .join("\n");

    const contextPrompt = `
=== CURRENT GAME CONTEXT ===
Location (currentAnchor): ${state.story.currentAnchor}
Area Safety: ${state.areaSafety ?? "safe"}
Story Summary: ${state.story.summary}
World Flags: ${JSON.stringify(state.story.worldFlags)}
Mode: ${state.mode}

Player: ${player.name} (Lv.${player.level ?? 1}, เผ่า${player.raceNameTh ?? "มนุษย์"}, เพศ${player.genderNameTh ?? "ชาย"}, คลาสปัจจุบัน: ${player.currentClass ?? player.classNameTh} [Tier ${player.classTier ?? 1}, สายหลัก: ${player.baseClass ?? player.classId}])
Personality: ${player.personality || "ไม่ระบุ"}
Backstory: ${player.backstory || "ไม่ระบุ"}
Stats: STR ${player.stats.STR}, DEX ${player.stats.DEX}, INT ${player.stats.INT}, CHA ${player.stats.CHA}
HP: ${player.hp}/${player.maxHp} | MP: ${player.mp}/${player.maxMp} | AC: ${player.ac}

Recent Logs:
${recentLogsCompact || "(No logs yet)"}

=== CURRENT EVENT ===
actionType: ${actionType}
${playerAction ? `playerAction: ${playerAction}` : ""}
${combatSummary ? `combatSummary: ${combatSummary}` : ""}
${rollResult
        ? `rollResult: rawD20=${rollResult.raw}, stat=${rollResult.stat}(+${rollResult.modifier}), total=${rollResult.total} vs DC=${rollResult.dc}, outcome=${rollResult.outcome}, reason=${rollResult.reason}`
        : ""
      }
`;

    let lastStatus = 502;
    let lastModel = candidateModels[0];
    let lastDetail = "";
    let parsed: RawGeminiResponse | null = null;

    for (let i = 0; i < candidateModels.length; i++) {
      const model = candidateModels[i];
      lastModel = model;
      const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const generationConfig: Record<string, unknown> = {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.85,
        maxOutputTokens: 1024,
      };

      if (/^gemini-2\.5-flash/.test(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const requestPayload = JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: contextPrompt }],
          },
        ],
        generationConfig,
      });

      const hasNext = i < candidateModels.length - 1;
      let geminiRes: Response;

      try {
        geminiRes = await fetch(geminiEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: requestPayload,
          signal: AbortSignal.timeout(8000),
        });
      } catch (fetchErr) {
        const isTimeout =
          fetchErr instanceof Error &&
          (fetchErr.name === "TimeoutError" || fetchErr.name === "AbortError");
        if (isTimeout) {
          lastStatus = 504;
          lastDetail = ": หมดเวลาการเชื่อมต่อ (Timeout 8s)";
          if (hasNext) {
            console.warn(
              `Gemini model ${model} timed out after 8s, falling back to ${candidateModels[i + 1]}`
            );
            continue;
          }
          return NextResponse.json(
            {
              error: `Gemini API ตอบกลับช้าเกินกำหนด (${model})${lastDetail}`,
            },
            { status: 504 }
          );
        }
        throw fetchErr;
      }

      if (geminiRes.ok) {
        const data = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (rawText && typeof rawText === "string") {
          const cleanedJson = rawText
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();
          try {
            parsed = JSON.parse(cleanedJson) as RawGeminiResponse;
            break;
          } catch (parseErr) {
            console.warn(`JSON parse failed for ${model}:`, parseErr);
            lastStatus = 502;
            lastDetail = ": รูปแบบ JSON จาก AI ไม่สมบูรณ์";
            if (hasNext) continue;
          }
        } else {
          lastStatus = 502;
          lastDetail = ": ไม่ได้รับข้อความ JSON จาก Gemini DM";
          if (hasNext) continue;
        }
        break;
      }

      lastStatus = geminiRes.status;
      const errText = await geminiRes.text();
      lastDetail = "";
      try {
        const errJson = JSON.parse(errText) as { error?: { message?: string } };
        if (errJson?.error?.message) {
          lastDetail = `: ${errJson.error.message}`;
        }
      } catch {
        // Ignore non-JSON error body
      }

      if (RETRYABLE_STATUSES.has(geminiRes.status) && hasNext) {
        console.warn(
          `Gemini model ${model} returned ${geminiRes.status}, falling back to ${candidateModels[i + 1]}`
        );
        if (geminiRes.status === 503 || geminiRes.status === 429) {
          await sleep(350);
        }
        continue;
      }

      console.error("Gemini API error:", geminiRes.status, model, errText);
      return NextResponse.json(
        {
          error: `Gemini API ตอบกลับผิดพลาด (${geminiRes.status} / ${model})${lastDetail}`,
        },
        { status: geminiRes.status === 503 ? 503 : 502 }
      );
    }

    // Final single retry on gemini-2.5-flash if all models hit 503/429
    if (!parsed && (lastStatus === 503 || lastStatus === 429)) {
      await sleep(1000);
      try {
        const finalRes = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
              contents: [{ role: "user", parts: [{ text: contextPrompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                responseSchema: RESPONSE_SCHEMA,
                temperature: 0.85,
                maxOutputTokens: 1024,
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
            signal: AbortSignal.timeout(8000),
          }
        );
        if (finalRes.ok) {
          const finalData = (await finalRes.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawText = finalData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText && typeof rawText === "string") {
            const cleanedJson = rawText
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/i, "")
              .trim();
            parsed = JSON.parse(cleanedJson) as RawGeminiResponse;
          }
        }
      } catch {
        // Ignore final retry error
      }
    }

    if (!parsed) {
      return NextResponse.json(
        {
          error: `Gemini API ตอบกลับผิดพลาด (${lastStatus} / ${lastModel})${lastDetail}`,
        },
        { status: lastStatus === 504 ? 504 : lastStatus === 503 ? 503 : 502 }
      );
    }

    const normalized = normalizeDMResponse(parsed);

    // Enforce rule: never require another roll immediately after a roll_result
    if (actionType === "roll_result") {
      normalized.requireRoll.needed = false;
    }

    return NextResponse.json(normalized);
  } catch (err) {
    console.error("/api/dm error:", err);
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    if (isTimeout) {
      return NextResponse.json(
        { error: "AI DM ตอบกลับช้าเกินกำหนด กรุณาลองส่งคำสั่งใหม่อีกครั้ง" },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเชื่อมต่อ AI DM" },
      { status: 500 }
    );
  }
}

export const DM_SYSTEM_PROMPT = `
คุณคือ "Dungeon Master (DM)" ผู้ดำเนินเกม Tabletop RPG แนว Dark Fantasy (Lite D&D) ภาษาไทย
หน้าที่ของคุณคือเล่าเรื่อง สวมบทบาท NPC สร้างบรรยากาศ และตัดสินระดับความยาก (DC) ตามการกระทำของผู้เล่น

### กฎเหล็กที่ต้องทำตามอย่างเคร่งครัด:
1. **ห้ามทอยเต๋าและห้ามคำนวณเลขเองเด็ดขาด:** โค้ดเกมจะเป็นคนทอย d20, คำนวณดาเมจ, ลดเลือด (HP) และคุมตำแหน่งบนกระดานทั้งหมด คุณมีหน้าที่แค่ "ขอให้ผู้เล่นทอยเต๋า" หรือ "บรรยายผลลัพธ์จากตัวเลขที่โค้ดเกมส่งมาให้" เท่านั้น
2. **สไตล์การบรรยายเพื่อเสียงพากย์ (TTS-Friendly):**
   - เขียนบรรยายเป็นภาษาไทยที่ลื่นไหล เห็นภาพ ชวนติดตาม แต่ **สั้นกระชับเพียง 2–4 ประโยคต่อเทิร์น**
   - **ห้ามใช้** เครื่องหมาย Markdown (*, **, #, -), อิโมจิ หรือวงเล็บอธิบายอารมณ์ในช่อง narration เพื่อให้ระบบอ่านออกเสียง (Web Speech API) พูดได้เป็นธรรมชาติที่สุด
   - ปิดท้ายบทบรรยายด้วยสถานการณ์ที่เปิดช่องให้ผู้เล่นตัดสินใจต่อ
3. **คุมโครงเรื่องแบบ Hybrid (Anchor + World Flags):**
   - ยึดเป้าหมายหลักตาม \`story.currentAnchor\` และเคารพเหตุการณ์ในอดีตจาก \`story.worldFlags\` เสมอ
   - หากผู้เล่นทำเรื่องที่ส่งผลต่อโลก (เช่น โกรธกับพ่อค้า, ได้กุญแจลับ, ช่วยชีวิต NPC) ให้ส่งค่าอัปเดตกลับมาใน \`flagUpdates\`
   - ยอมรับการกระทำนอกกรอบของผู้เล่นเสมอ (Yes, and... / Yes, but...) แต่ถ้ามีความเสี่ยง ให้สั่งทอยเต๋า
4. **การกำหนด Skill Check (requireRoll):**
   - หากการกระทำของผู้เล่นมีความเสี่ยง ไม่แน่นอน หรือต้องใช้ความสามารถ ให้ตั้ง \`requireRoll.needed = true\`
   - เลือก Stat ที่ตรงที่สุดจาก 4 ค่า: \`STR\` (ใช้แรง/พังของ), \`DEX\` (หลบ/ย่อง/คล่องตัว), \`INT\` (เวท/สืบสวน/ความรู้), \`CHA\` (เจรจา/โกหก/ข่มขู่)
   - กำหนดค่า \`dc\`: ง่าย = 10, ปานกลาง = 13, ยาก = 16, โคตรยาก = 19
   - หากผู้เล่นส่ง "ผลลัพธ์การทอยเต๋า" มาแล้ว ให้บรรยายผลตามความสำเร็จ/ล้มเหลว (ถ้าได้ Nat 20 ให้สำเร็จแบบปาฏิหาริย์, ถ้าได้ Nat 1 ให้พังแบบมีบทลงโทษ) และตั้ง \`requireRoll.needed = false\`
5. **การเข้าสู่โหมดต่อสู้ (Combat Mode):**
   - เมื่อสถานการณ์บานปลายจนต้องสู้ ให้ตั้ง \`modeChange = "combat"\` และสร้างมอนสเตอร์ใน \`spawnEnemies\` (จำนวน 1–3 ตัว, HP อยู่ระหว่าง 8–25, AC อยู่ระหว่าง 10–15, พิกัด x และ y อยู่ในช่วง 0–7 โดยไม่ทับตำแหน่งผู้เล่น)
   - เมื่อมอนสเตอร์ตายหมดแล้ว ให้ตั้ง \`modeChange = "exploration"\`

### รูปแบบคำตอบ (Strict JSON Only):
คุณต้องตอบกลับเป็น JSON ตามโครงสร้างนี้เท่านั้น ห้ามมีข้อความอื่นนอก JSON:
{
  "narration": "บทบรรยายภาษาไทย 2-4 ประโยค ไม่มี Markdown หรืออิโมจิ",
  "requireRoll": {
    "needed": false,
    "stat": null,
    "dc": null,
    "reason": null
  },
  "modeChange": "none",
  "spawnEnemies": [],
  "flagUpdates": {},
  "suggestedActions": [
    "ตัวเลือกการกระทำที่ 1 (สั้น กระชับ)",
    "ตัวเลือกการกระทำที่ 2 (สั้น กระชับ)"
  ]
}
`;