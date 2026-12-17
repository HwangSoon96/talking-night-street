import { FAKE, MARK, hm, pic, x } from "./parts";
import { live } from "./live";
import { FROM, HALF, SHOPS, TO, end, evs, onAt } from "./record";
import { $ } from "./view-state";

export const say = (h, p) =>
  `<div class="say">${MARK}<div><h1 id="h1">${h}</h1><p id="lead">${p}</p></div></div>`;

export function night(title, note) {
  const plan = live.when === "plan",
    rows = SHOPS.map(
      (
        s,
      ) => `<div class="nm">${pic(s.f)}<div>${s.n}<small>${plan ? s.perk + (s.card ? ", 상품권" : "") : `${hm(s.last)} 마감`}</small></div></div>
 <div class="tr" data-tr="${s.id}"><i class="pl" style="--a:${x(plan ? FROM : s.open)};--b:${x(s.last)}"></i>${plan ? `<span class="tx" style="left:14px">${hm(s.last)}까지 주문</span>` : `<i class="on" data-on="${s.id}" style="--a:${x(s.open)};--b:${x(end(s))}"></i>`}</div>`,
    ).join("");
  return `<section class="night" aria-labelledby="nt"><div class="hd"><h2 id="nt">${title}</h2><p>${note} ${FAKE}</p></div>
 <div class="tl" id="tl"><div class="ax" aria-hidden="true">${HALF.map((t) => `<span style="left:${x(t)}">${hm(t).replace(" 30분", " 반")}</span>`).join("")}</div>${rows}
 ${
   plan
     ? ""
     : `<p class="cl">주문할 수 있는 가게</p><div class="ax cnt num">${HALF.map((t) => `<span style="left:${x(t)}" data-c="${t}"><span class="sr">${hm(t)} </span>${onAt(t)}곳</span>`).join("")}</div>
 <svg class="ln" aria-hidden="true"><path pathLength="1"/></svg><span class="pt" data-p="miss"></span><span class="pt go" data-p="come"></span><span class="tx bg" data-x="miss">${SHOPS[0].why || ""}, 1팀 놓침</span><span class="tx bg" data-x="come">${evs().u ? "이어받음" : "도착"}</span>${live.when === "live" ? '<span class="nowl" aria-hidden="true"><b></b></span>' : ""}`
 }</div>
 ${live.when === "live" ? `<div class="ctl noprint"><button class="bt p" id="play">밤 돌려 보기</button><label><span class="sr">시각 옮기기</span><input type="range" id="t" min="${FROM}" max="${TO}" value="${live.now}"></label></div>` : ""}
 <div class="key">${plan ? '<span><i class="d"></i>주문받기로 약속한 시간. 창 하나가 10분이에요</span>' : '<span><i></i>주문할 수 있던 시간. 창 하나가 10분이에요</span><span><i class="d"></i>' + (live.when === "live" ? "약속했지만 아직이거나 만석" : "약속했지만 만석") + '</span><span><i class="m"></i>놓친 손님</span><span><i class="g"></i>이어받은 손님</span>'}</div></section>`;
}

export function place() {
  const tl = $("tl");
  if (!tl || live.when === "plan") return;
  const t = live.when === "live" ? live.now : TO,
    B = tl.getBoundingClientRect(),
    at = (id, m) => {
      const r = tl.querySelector(`[data-tr=${id}]`).getBoundingClientRect();
      return [r.left - B.left + (r.width * (m - FROM)) / (TO - FROM), r.top - B.top + r.height / 2, r];
    };
  const { u, r, a } = evs(),
    P = u && at("H", u.t),
    Q = a && at(a.shop, a.t),
    put = (e, [l, y], dx = 0) => {
      e.style.left = l + dx + "px";
      e.style.top = y + "px";
    };
  for (const s of SHOPS) {
    const e = tl.querySelector(`[data-on=${s.id}]`),
      w = Math.max(0, Math.min(1, (t - s.open) / (end(s) - s.open)));
    e.style.setProperty("--cut", (1 - w) * 100 + "%");
  }
  const q = (s) => tl.querySelector(s);
  if (P) {
    put(q("[data-p=miss]"), P);
    put(q("[data-x=miss]"), P, 18);
  }
  if (Q) {
    put(q("[data-p=come]"), Q);
    put(q("[data-x=come]"), Q, 18);
  }
  q("[data-p=miss]").hidden = q("[data-x=miss]").hidden = !u || t < u.t;
  q("[data-p=come]").hidden = q("[data-x=come]").hidden = !a || t < a.t;
  const ln = q(".ln"),
    joined = u && r && a && t > r.t;
  ln.style.display = joined ? "" : "none";
  if (joined) {
    ln.style.setProperty("--p", Math.min(1, (t - r.t) / (a.t - r.t || 1)));
    ln.firstElementChild.setAttribute(
      "d",
      `M${P[0]} ${P[1] + 9}C${P[0]} ${Q[1] - 4} ${P[0]} ${Q[1]} ${Math.max(P[0], Q[0] - 9)} ${Q[1]}`,
    );
  }
  tl.querySelectorAll("[data-c]").forEach((e) => (e.style.opacity = +e.dataset.c <= t ? 1 : 0));
  const nl = q(".nowl");
  if (nl) {
    const [l, , tr] = at("H", t),
      z = at("C", t)[2],
      ax = tl.querySelector(".ax").getBoundingClientRect().bottom;
    nl.style.left = l - 1 + "px";
    nl.style.top = ax - B.top + "px";
    nl.style.height = z.bottom - ax + 6 + "px";
    nl.firstElementChild.textContent = hm(t);
    const w = (tr.width * (t - FROM)) / (TO - FROM);
    nl.firstElementChild.style.transform = `translateX(-${w < 40 ? 10 : w > tr.width - 50 ? 90 : 50}%)`;
    tl.querySelector(".ax").style.opacity = 0;
  }
}
