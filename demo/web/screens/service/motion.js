import { NOW, S, hm } from "./state";
import { live } from "./live";
import { owner } from "./owner";
import { $ } from "./dom";
import { TIME } from "./guest";
import { pic } from "./icons";

export let HOLD = 0;

export const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

const CLK = { ask: 850, fix: 1260, rain: 780, soon: 1060, off: 1060, none: 1265, end: 1421, sat: 660 };

export const clk = () =>
  S.at === "here" ? (S.from === "yajang" ? 1359 : 1353) : S.mid ? 1355 : S.late ? 1381 : CLK[S.at] || NOW;

const t0 = (t) =>
  live.PT === null || (live.PT > t && live.PT - t < 60) ? t : live.PT > t ? live.PT - 1440 : live.PT;

export const sb = () => {
  const t = clk();
  return `<div class="sb" aria-hidden="true" data-t="${t}" style="--t1:${t};--t0:${t0(t)}"></div>`;
};

export const num = (k, v, u) =>
  `<b class="n roll" data-k="${k}" data-v="${v}" style="--n1:${v};--n0:${live.PN.k === k ? live.PN.v : v}"><span class="vh">${v}</span><small>${u}</small></b>`;

export const run = () => {
  const f = (t) => ((Math.min(S.last, Math.max(1080, t)) - 1080) / (S.last - 1080)) * 100,
    t = clk();
  return `<div class="run" aria-hidden="true" style="--k:${(S.last - 1080) / 10};--p1:${f(t).toFixed(1)}%;--p0:${f(live.PT >= 1080 && live.PT <= t ? live.PT : t).toFixed(1)}%"></div><div class="ends" aria-hidden="true"><span>저녁 6시</span><span>밤 ${hm(S.last)}</span></div>`;
};

let airOff = 0;

let airHold = null;

export const airNow = () => Math.round((airHold ?? performance.now()) - airOff);

export const airStill = () =>
  document.body.classList.toggle("still")
    ? ((airHold = performance.now()), true)
    : ((airOff += performance.now() - airHold), (airHold = null), false);

export const AIR = '<div class="air" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';

export const gKey = () =>
  (S.stop ? "x" : "") +
  S.at +
  (S.dup ? "d" : "") +
  (S.alt ? "a" : "") +
  (S.at === "way" ? S.shop + (S.shop === "korean" && S.full) : S.at === "list" ? S.from : "");

export const oKey = () => owner().match(/class="ttl">(.*?)<\/h2>/)[1];

export const pure = (h) => h.replace(/--\w0:[^;"]*/g, "");

const zoomed = () => parseFloat($("stage").style.zoom) || 1;

const seen = (e) => e && e.offsetParent !== null;

export function beam(from, to, no) {
  const a = document.querySelector(from === "stand" ? "#stand .qr" : `#${from} .ph`),
    b = document.querySelector(`#${to} .ph`);
  if (!seen(a) || !seen(b)) return 0;
  const s = $("stage").getBoundingClientRect(),
    z = zoomed(),
    A = a.getBoundingClientRect(),
    B = b.getBoundingClientRect(),
    right = B.left > A.left,
    qr = from === "stand",
    X = (v) => ((v - s.left) / z).toFixed(1),
    x0 = X(qr ? (A.left + A.right) / 2 : right ? A.right : A.left),
    x1 = X(right ? B.left : B.right),
    y = qr ? ((A.top + A.bottom) / 2 - s.top) / z : (B.top - s.top) / z + 84,
    e = document.createElement("i");
  e.className = "beam" + (no ? " no" : "");
  e.style.offsetPath = `path("M${x0} ${y} Q${(+x0 + +x1) / 2} ${y - (qr ? 0 : 76)} ${x1} ${y}")`;
  $("stage").append(e);
  setTimeout(() => e.remove(), 520);
  return 320;
}

export function change(after, { h = {}, act = false, weather = false, still = false, me = null } = {}) {
  const gN = live.LAST.g0 !== gKey(),
    oN = live.LAST.o0 !== oKey(),
    was = live.LAST.s,
    night = (k) => (TIME[k] || ["night"])[0],
    types = [
      weather || night(was.at) !== night(S.at) ? "sky" : "step",
      ...(gN ? ["guest"] : []),
      ...(oN ? ["owner"] : []),
    ],
    q = (x) => document.querySelector("#guest " + x),
    rows = !gN && S.at === "list" && !weather;
  const gi =
    weather || still
      ? ""
      : gN
        ? S.at === "way"
          ? "way"
          : S.at === "list"
            ? was.at === "way"
              ? "back"
              : "list"
            : S.at === "here"
              ? "here"
              : "page"
        : (was.food !== S.food || was.heard !== S.heard) && S.at === "list"
          ? "told"
          : act
            ? "act"
            : "";
  const oi =
    weather || still || !oN
      ? ""
      : S.out || S.o || S.late
        ? "page"
        : S.full && ["list", "way", "here"].includes(S.at)
          ? S.qr
            ? "qr"
            : was.full
              ? ""
              : "off"
          : ["list", "way", "here"].includes(S.at)
            ? was.full && was.at === S.at
              ? "reopen"
              : "open"
            : "page";
  const name = (e, n, c) => {
      if (e) {
        e.style.viewTransitionName = n;
        if (c) e.style.viewTransitionClass = c;
      }
    },
    mark = () => {
      if (rows)
        document.querySelectorAll("#guest .sg").forEach((e) => name(e, "row-" + e.dataset.shop, "row"));
    };
  document.querySelectorAll("[style*=view-transition]").forEach((e) => {
    e.style.viewTransitionName = "";
    e.style.viewTransitionClass = "";
  });
  if (me && !calm()) name(me, "me");
  const go = was.at === "list" && gi === "way",
    home = gi === "back";
  mark();
  if (go) name(q(`[data-shop=${S.shop}] .win`), "pick");
  if (home) name(q(".hd .win"), "pick");
  const R = document.documentElement.style;
  R.setProperty("--hg", (h.guest || 0) + "ms");
  R.setProperty("--ho", (h.owner || 0) + "ms");
  const update = () => {
    $("guest").dataset.in = gi;
    $("owner").dataset.in = oi;
    HOLD = h.guest || 0;
    after();
    HOLD = 0;
    mark();
    if (me && !calm()) name(q(".mine"), "me");
    if (go) name(q(".hd .win:not(.no)"), "pick");
    if (home) name(q(`[data-shop=${was.shop}] .win`), "pick");
  };
  if (!document.startViewTransition) return update();
  let v;
  try {
    v = document.startViewTransition({ update, types });
  } catch {
    v = document.startViewTransition(update);
  }
  v.ready.catch(() => {});
  v.finished.catch((e) => console.error(e));
}

export const lamp = () =>
  `<button type="button" class="say lt0" data-light="1" aria-label="${S.light ? "어두운 화면으로" : "밝은 화면으로"} 바꾸기">${pic(S.light ? "달" : "해")}<span>${S.light ? "어둡게" : "밝게"}</span></button>`;
