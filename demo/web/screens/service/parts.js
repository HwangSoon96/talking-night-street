import { pic, win } from "./icons";
import { FOOD, S, SHOP, WORD, fits, until } from "./state";

export const ear = pic("듣기");

export const chev =
  '<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M96 48l80 80-80 80"/></svg>';

export const bt = (a, t, m) => `<button type="button" data-a="${a}" class="bt ${m ? "m" : ""}">${t}</button>`;

export const foods = () =>
  `<div class="foods" role="group" aria-label="음식">${FOOD.map((f) => `<button type="button" data-f="${f}" aria-pressed="${S.food === f}">${pic(f)}${f}</button>`).join("")}</div>`;

export const gift = '<span class="gift">상품권</span>';

const CUT =
  '<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" aria-hidden="true"><path d="M64 64l128 128M192 64L64 192"/></svg>';

const sign = (k) => {
  const s = SHOP[k],
    d = S.dying && k === "korean",
    f = fits(k);
  return `<li><button type="button" class="sg ${d ? "dying" : ""}" data-shop="${k}">${win(k)}<span class="m"><b>${s.n}${s.gift ? gift : ""}</b>${s.perk || s.tags[0]}</span><span class="r"><b>${d ? "방금 " + { full: "만석", sold: "재료 소진", shut: "영업 끝" }[S.why] : until(s.last)}</b>${s.seen} 확인</span>${chev}${f.length ? `<span class="fits">${f.join(", ")}에 맞아요</span>` : ""}</button></li>`;
};

export const gone1 = () =>
  `<ul class="signs gl shutrow"><li><button type="button" class="sg" disabled>${win("korean", 1)}<span class="m"><b>한식집</b>지금은 갈 수 없어요</span><span class="r"><b>${WORD[S.why]}</b></span></button></li></ul>`;

export const knew = () => {
  const a = [
    ...(S.food === "아무거나" ? [] : [["food", S.food, S.food]]),
    ...S.like.map((g) => ["like", g, g]),
    ...S.no.map((g) => ["no", g, g + " 빼고"]),
  ];
  return a.length
    ? `<div class="knew" role="group" aria-label="알아들은 말. 누르면 지워요">${a.map(([k, v, l]) => `<button type="button" data-drop="${k}" data-v="${v}" aria-label="${l} 지우기">${l}${CUT}</button>`).join("")}</div>`
    : "";
};

export const signs = (a) => `<ul class="signs gl">${a.map(sign).join("")}</ul>`;

export const dock = (d) =>
  d ? `<div class="dock ${/<p|foods|say1/.test(d) ? "gl" : "bare"}">${d}</div>` : "";
