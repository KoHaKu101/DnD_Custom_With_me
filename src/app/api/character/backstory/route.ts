import { NextResponse } from "next/server";

const BACKSTORY_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.5-flash-lite",
];
const RETRYABLE_STATUSES = new Set([503, 429, 404]);

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json(
      { error: "ไม่พบ GEMINI_API_KEY ในไฟล์ .env.local" },
      { status: 500 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      genderNameTh?: string;
      raceNameTh?: string;
      classNameTh?: string;
      personality?: string;
    };

    const name = (body?.name || "นักผจญภัยนิรนาม").trim();
    const gender = body?.genderNameTh || "ไม่ระบุ";
    const race = body?.raceNameTh || "มนุษย์";
    const cls = body?.classNameTh || "นักรบ";
    const personality = (body?.personality || "ลึกลับ เงียบขรึม").trim();

    const prompt = `แต่งภูมิหลังตัวละคร (Backstory) สำหรับเกม Dark Fantasy Tabletop RPG ภาษาไทย
ข้อมูลตัวละคร:
- ชื่อ: ${name}
- เพศ: ${gender}
- เผ่า: ${race}
- อาชีพ: ${cls}
- นิสัย: ${personality}

กติกา:
- เขียนเป็นภาษาไทยสละสลวย โทน Dark Fantasy น่าติดตาม ความยาว 2-4 ประโยคกระชับ
- เชื่อมโยงอดีตที่ลึกลับหรือปมแค้น/แรงจูงใจที่ทำให้ตัวละครนี้เดินทางมายัง "หมู่บ้านชายขอบต้องสาปแห่งหุบเขาหมอกทมิฬ"
- ห้ามใช้ Markdown (*, **, #, -) และห้ามใส่วงเล็บคำอธิบาย`;

    for (let i = 0; i < BACKSTORY_MODELS.length; i++) {
      const model = BACKSTORY_MODELS[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const generationConfig: Record<string, unknown> = {
        temperature: 0.9,
        maxOutputTokens: 320,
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
          signal: AbortSignal.timeout(10000),
        });

        if (!res.ok) {
          if (RETRYABLE_STATUSES.has(res.status) && i < BACKSTORY_MODELS.length - 1) {
            continue;
          }
          return NextResponse.json(
            { error: `ไม่สามารถสร้างภูมิหลังได้ (${res.status})` },
            { status: 502 }
          );
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw && typeof raw === "string" && raw.trim()) {
          const cleaned = raw.replace(/[*_`#>~]/g, "").trim();
          return NextResponse.json({ backstory: cleaned });
        }
      } catch (err) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        if (isTimeout && i < BACKSTORY_MODELS.length - 1) {
          continue;
        }
        throw err;
      }
    }

    return NextResponse.json(
      { error: "AI ไม่สามารถสร้างภูมิหลังได้ในขณะนี้" },
      { status: 502 }
    );
  } catch (err) {
    console.error("/api/character/backstory error:", err);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการสร้างภูมิหลัง" },
      { status: 500 }
    );
  }
}
