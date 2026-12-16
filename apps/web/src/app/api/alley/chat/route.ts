import { NextResponse } from "next/server";
import { buildAlleyReply } from "@/lib/engine";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const baseReply = buildAlleyReply({
      question: String(body.question ?? ""),
      wishCount: Number(body.wishCount ?? 23),
      needKrw: Number(body.needKrw ?? 36088),
      ticketsNeeded: Number(body.ticketsNeeded ?? 1),
      staff: Number(body.staff ?? 1),
      is5Plus: Boolean(body.is5Plus),
      crowd: body.crowd === "busy" || body.crowd === "calm" ? body.crowd : "normal",
      bestCount: Number(body.bestCount ?? 5),
      lit: Boolean(body.lit),
      qrCount: Number(body.qrCount ?? 0),
    });

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      return NextResponse.json({
        reply: baseReply,
        source: "rule-engine",
      });
    }

    // Optional Gemini phrasing polish (numeric guardrail: falls back to baseReply on error)
    const prompt = [
      "너는 서울 광진구 '화양사거리 골목' 자체를 1인칭으로 연기하는 따뜻한 장사 파트너야.",
      "아래 [엔진 계산 답변]에 포함된 모든 숫자(배수, 금액, 팀 수, 가게 수)를 단 하나도 바꾸지 말고, 2~3문장의 자연스러운 한국어 구어체로만 다듬어.",
      `[사장님 질문] ${String(body.question ?? "")}`,
      `[엔진 계산 답변] ${baseReply}`,
    ].join("\n");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({ reply: baseReply, source: "rule-engine" });
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return NextResponse.json({
      reply: text || baseReply,
      source: text ? "gemini+guardrail" : "rule-engine",
    });
  } catch {
    return NextResponse.json(
      { reply: "잠시 응답을 정리하지 못했어요. 다시 한 번 물어봐 주세요.", source: "fallback" },
      { status: 200 }
    );
  }
}
