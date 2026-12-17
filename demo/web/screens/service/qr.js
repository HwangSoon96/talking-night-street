import qrcode from "qrcode-generator";
import { S, SHOP, josa } from "./state";
import { pal } from "./color";

const isLocal = /^(localhost|127\.)/.test(location.hostname);

const lanHost = process.env.NEXT_PUBLIC_LAN_HOST;

const base = isLocal && lanHost ? `http://${lanHost}:${location.port}` : location.origin;

const qrs = {};

export const SHOP_CODE = { noodle: "N", snack: "S", cafe: "C", korean: "H" };

export const ORIGIN_CODE = { yajang: "Y01", korean: "H" };

export const keyOf = (codes, code) => Object.keys(codes).find((k) => codes[k] === code) || "";

export const url = {
  yajang: () => base + "/guest?from=" + ORIGIN_CODE.yajang,
  korean: () => base + "/guest?from=" + ORIGIN_CODE.korean + "&full=1",
  owner: () => base + "/owner",
  arrive: () => base + "/v/" + SHOP_CODE[S.shop],
};

export function code(u) {
  if (qrs[u]) return qrs[u];
  const q = qrcode(0, "M");
  q.addData(u);
  q.make();
  const n = q.getModuleCount(),
    eye = (r, c) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7);
  let d = "";
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (q.isDark(r, c) && !eye(r, c)) {
        const R = c + 1 < n && q.isDark(r, c + 1) && !eye(r, c + 1);
        d += `<rect x="${c}" y="${r}" width="${R ? 1.5 : 1}" height="1" rx=".34"/>`;
      }
  const E = (x, y) =>
    `<path fill-rule="evenodd" d="M${x + 2.2} ${y}h2.6a2.2 2.2 0 012.2 2.2v2.6a2.2 2.2 0 01-2.2 2.2h-2.6a2.2 2.2 0 01-2.2-2.2v-2.6a2.2 2.2 0 012.2-2.2zM${x + 2.2} ${y + 1}a1.2 1.2 0 00-1.2 1.2v2.6a1.2 1.2 0 001.2 1.2h2.6a1.2 1.2 0 001.2-1.2v-2.6a1.2 1.2 0 00-1.2-1.2z"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9"/>`;
  return (qrs[u] =
    `<svg viewBox="0 0 ${n} ${n}" fill="#10192B" aria-hidden="true">${d}${E(0, 0)}${E(n - 7, 0)}${E(0, n - 7)}</svg>`);
}

export const qr = (k, l) =>
  `<button type="button" class="qr" data-scan="${k}" aria-label="${l}">${code(url[k]())}</button>`;

export const arriving = () => S.at === "here" || (S.at === "way" && !(S.shop === "korean" && S.full));

export function stand() {
  const a = arriving(),
    s = SHOP[S.shop];
  return `<div class="stand" style="${pal("sky", "night", "sun", "print").css}"><h2 class="ttl">${a ? `${s.n}에<br>잘 오셨어요` : "2차 가실 곳,<br>찍으면 나와요"}</h2>${a ? qr("arrive", s.n + " 도착 QR 찍기") : qr("yajang", "야장 안내 QR 찍기")}<p>${a ? (s.perk ? `찍으시면<br>${josa(s.perk, "을", "를")} 드려요.` : "찍어 주시면 한 팀이<br>왔다고만 남아요.") : "지금 주문할 수 있는<br>옆 골목 집을 보여 드려요."}</p><p class="ft">${a ? "결제나 예약이 아니에요" : "앱을 깔지 않아도 돼요"}</p></div><div class="foot" aria-hidden="true"></div>`;
}
