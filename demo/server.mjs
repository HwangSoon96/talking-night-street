import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

// Optional .env.local loader for local execution without dependencies
function loadLocalEnv() {
  const candidates = [
    path.join(__dirname, ".env.local"),
    path.join(__dirname, "..", "apps", "web", ".env.local"),
    path.join(__dirname, "..", ".env.local"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key] && val) process.env[key] = val;
    }
  }
}

loadLocalEnv();
const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_MAP_KEY || "";

function formatWon(amount) {
  const rounded = Math.round(amount / 1000) * 1000;
  if (rounded <= 0) return "0원";
  const man = Math.floor(rounded / 10000);
  const cheon = Math.round((rounded % 10000) / 1000);
  return `${man ? `${man}만 ` : ""}${cheon ? `${cheon}천 ` : ""}원`;
}

function buildAlleyReply(params) {
  const q = String(params.question || "").trim();
  const staff = Number(params.staff ?? 1);
  const needKrw = Number(params.needKrw ?? 36088);
  const ticketsNeeded = Number(params.ticketsNeeded ?? 1);
  const is5Plus = Boolean(params.is5Plus);
  const wishCount = Number(params.wishCount ?? 23);
  const bestCount = Number(params.bestCount ?? 5);
  const lit = Boolean(params.lit);
  const qrCount = Number(params.qrCount ?? 0);
  const crowdKo =
    params.crowd === "busy"
      ? "붐빔"
      : params.crowd === "calm"
        ? "여유"
        : "보통";
  const needStr = staff === 0 ? "0원" : formatWon(needKrw);

  if (/손익|남아|직원|인건비|얼마/.test(q)) {
    if (staff === 0) {
      return "사장님 혼자 여시면 추가 인건비가 0원이라 재료비(40.7%)만 남기면 바로 흑자예요. 화양사거리 한식 밤 결제는 1건당 약 6만 7천 원이라 한 팀만 받아도 여유 있게 남아요.";
    }
    return `직원 ${staff}명${is5Plus ? "(5인 이상 야간가산 1.5배 반영)" : ""} 기준 손익분기는 ${needStr}이에요. 이 골목 한식집 밤 결제가 1건에 약 6만 7천 원이라, 딱 ${ticketsNeeded}팀만 더 받으시면 바로 흑자로 돌아서요.`;
  }
  if (/홍보|어떻게|알고|유입/.test(q)) {
    return `불을 켜는 순간 3중 자동 홍보가 동시에 켜져요. ① 참여 5곳의 저녁 6~9시 1차 손님 테이블 QR로 10시 이후 옆집 2차를 묶고, ② 건대 야장(현재 '${crowdKo}')에서 능동로13길 7분 도보 흐름선과 달빛상품권을 안내하며, ③ 5곳이 같은 골목 지도를 공동 공유해 노출을 5배 키워요.`;
  }
  if (/금요일|유리|왜|데이터|근거/.test(q)) {
    return `지난 8주간 금요일 밤 9시~자정 화양동 지하철 승차가 평소보다 1.25배 많았고, 바로 580m 옆 건대 달빛야장 스파이크가 붉게 치솟아요. 지난 성사 밤에는 참여 5곳에 QR 손님 14팀(평균 2.8팀)이 왔고, 오늘도 벌써 ${wishCount}팀이 혜택을 찜해 뒀어요.`;
  }
  if (/비|눈|날씨|민원|주민/.test(q)) {
    return '금요일 낮 24시간 날씨 예보에 비·눈이 잡히면 "같이 쉴까요?"를 묻고 남은 가게로 조건을 다시 세요. 또 밤 11시 30분이 되거나 주민 불편이 접수되면 야장에서의 새 이동 안내를 바로 멈춰 질서 있는 마감을 지켜요.';
  }
  if (/상품권|달빛/.test(q)) {
    return "화양사거리는 건대 달빛야장과 같은 화양동이라 달빛상품권(오후 5시~자정)을 그대로 쓸 수 있어요. 야장에서 쓰고 남은 상품권 잔액을 우리 골목 2차 결제로 자연스럽게 끌어와요.";
  }
  if (/찜|수요|손님/.test(q)) {
    const perStore = Math.max(2, Math.round(wishCount / Math.max(bestCount, 5)));
    return `지금 손님 지도에서 벌써 ${wishCount}팀이 화양사거리 야간 드롭을 찜했어요. 참여 가게가 나누면 가게당 약 ${perStore}팀이 이미 대기 중이라 빈 밤 걱정을 크게 줄일 수 있어요.`;
  }
  return `좋은 질문이에요! 지금 화양사거리 골목 기준 금요일 밤 유동은 평소 1.25배, 손님 찜은 ${wishCount}팀이고 사장님 손익분기는 ${needStr}(결제 ${ticketsNeeded || 1}건)이에요. ${
    lit
      ? `현재 ${bestCount}곳에 불이 켜져 있고 우리 가게 QR 방문은 ${qrCount}팀이에요.`
      : "아래에서 조건과 야간 드롭을 골라 실제 카카오맵 위에 함께 불을 켜 보세요!"
  }`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(302, { Location: `/service.html${url.search}` });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/archive/kakao-live.html") {
    const htmlPath = path.join(__dirname, "archive", "kakao-live.html");
    const raw = fs.readFileSync(htmlPath, "utf8");
    const kakaoKey = KAKAO_KEY;
    const injected = raw.replace(
      "__INJECT_KAKAO_MAP_KEY__",
      JSON.stringify(kakaoKey)
    );
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(injected);
    return;
  }

  if (req.method === "GET" && url.pathname === "/service.html") {
    const raw = fs.readFileSync(path.join(__dirname, "service.html"), "utf8");
    const lan = Object.values(os.networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal);
    const values = `window.__KAKAO_KEY__=${JSON.stringify(KAKAO_KEY)};window.__LAN__=${JSON.stringify(lan ? `http://${lan.address}:${PORT}` : "")}`;
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(raw.replace("<!--KAKAO_KEY-->", () => `<script>${values}</script>`));
    return;
  }
  const STATIC = { "/guest.html": "text/html", "/office.html": "text/html", "/vendor/qrcode.js": "text/javascript" };
  if (req.method === "GET" && Object.hasOwn(STATIC, url.pathname)) {
    res.writeHead(200, { "Content-Type": `${STATIC[url.pathname]}; charset=utf-8` });
    res.end(fs.readFileSync(path.join(__dirname, url.pathname)));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/alley/chat") {
    let rawBody = "";
    for await (const chunk of req) rawBody += chunk;
    try {
      const body = JSON.parse(rawBody || "{}");
      const baseReply = buildAlleyReply(body);
      const geminiKey = process.env.GEMINI_API_KEY;
      if (geminiKey) {
        try {
          const prompt = [
            "너는 서울 광진구 '화양사거리 골목' 자체를 1인칭으로 연기하는 따뜻한 장사 파트너야.",
            "아래 [엔진 계산 답변]의 모든 숫자를 단 하나도 바꾸지 말고 2~3문장의 자연스러운 한국어 구어체로 다듬어.",
            `[사장님 질문] ${body.question || ""}`,
            `[엔진 계산 답변] ${baseReply}`,
          ].join("\n");
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
              geminiKey
            )}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
            }
          );
          if (gRes.ok) {
            const gJson = await gRes.json();
            const text = gJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (text) {
              res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ reply: text, source: "gemini+guardrail" }));
              return;
            }
          }
        } catch {
          // Fall back cleanly to deterministic rule engine
        }
      }
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ reply: baseReply, source: "rule-engine" }));
    } catch {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ reply: "질문을 다시 한 번 입력해 주세요.", source: "fallback" }));
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        kakaoKeyConfigured: Boolean(KAKAO_KEY),
      })
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`말하는 밤골목 목업: http://localhost:${PORT}`);
});
