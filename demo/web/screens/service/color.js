import { S } from "./state";
import { pic } from "./icons";

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

const gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

const hex = (a) =>
  "#" +
  a
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const lum = (h) => {
  const [r, g, b] = rgb(h).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const con = (a, b) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const lab = (h) => {
  const [r, g, b] = rgb(h).map(lin),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const unl = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

const back = (c) => {
  let k = 1;
  for (; k > 0; k -= 0.04) {
    const u = unl([c[0], c[1] * k, c[2] * k]);
    if (u.every((v) => v > -0.002 && v < 1.002)) return hex(u.map(gam));
  }
  return hex(unl([c[0], 0, 0]).map(gam));
};

export const mix = (a, b, t) => {
  const x = lab(a),
    y = lab(b);
  return back(x.map((v, i) => v + (y[i] - v) * t));
};

const push = (c, ink, min) => {
  const up = lum(ink) < 0.2,
    o = lab(c);
  let h = c;
  for (let i = 0; i < 60 && con(h, ink) < min; i++) {
    o[0] = Math.min(1, Math.max(0, o[0] + (up ? 0.01 : -0.01)));
    h = back(o);
  }
  return h;
};

export const W = { sun: "맑음", cloud: "흐림", rain: "비", snow: "눈" };

const SYS = {
  sky: {
    kind: "grad",
    lit: "#FFD23F",
    di: "#10192B",
    sky: {
      dusk: [
        "#F39C86 #FFC08E #FFE3B8",
        "#C9A9B5 #DDBFBE #EFDCD0",
        "#2F4262 #46527A #5D5474",
        "#B9BEDD #D6CFE3 #F3E3E6",
      ],
      night: [
        "#0B1A4A #1C2F73 #3A3F86",
        "#1E2636 #2E3749 #3F4859",
        "#0C2433 #153B4D #22525F",
        "#2B3A66 #46558A #5A6592",
      ],
      moon: [
        "#BFC6F5 #D9D5F7 #F4E9F3",
        "#C3C8D6 #D7DAE4 #ECEDF3",
        "#B4CBD8 #CBDCE5 #E6EFF4",
        "#D3D8F2 #E5E6F8 #F9F8FE",
      ],
      day: [
        "#6FB4F2 #A9D3F7 #E6F2FB",
        "#A9B8C9 #C5D0DB #E6EBF0",
        "#8FA6BC #AEBFCE #D5DEE6",
        "#D3E2F0 #E6EEF6 #FAFCFE",
      ],
    },
  },
};

const GL = { sky: ["#4F7BFF", "#9A6BFF"] };

const over = (c, t, a) => {
  const x = rgb(c),
    y = rgb(t);
  return hex(x.map((v, i) => v * (1 - a) + y[i] * a));
};

const rgba = (h, a) =>
  `rgb(${rgb(h)
    .map((v) => Math.round(v * 255))
    .join(" ")}/${a.toFixed(2)})`;

const WK = Object.keys(W);

const memo = {};

export function pal(id, t, w, off) {
  const lt = S.light && t === "night" && off !== "print",
    key = id + t + w + !!off + S.mat + lt;
  if (memo[key]) return memo[key];
  const s = SYS[id];
  let a = (
    id === "base" && off ? "#17182A #10111E #0D0E1A" : s.sky[lt ? "moon" : t][WK.indexOf(w)] || s.sky[t][0]
  ).split(" ");
  const di = s.di,
    li = "#FFFFFF",
    worst = (i) => Math.min(...a.map((c) => con(c, i))),
    ink = worst(di) >= worst(li) ? di : li,
    dark = ink === li;
  a = a.map((c) => push(c, ink, 7));
  const card = push(dark ? mix(a[2], "#05060C", 0.55) : mix("#FFFFFF", a[1], 0.12), ink, 9),
    btn = dark ? "#FFFFFF" : di,
    btnInk = dark ? di : "#FFFFFF";
  const sky =
    s.kind === "flat"
      ? `linear-gradient(${a[0]} 0 74%,${a[2]} 74%)`
      : s.kind === "mesh"
        ? `radial-gradient(90% 46% at 8% 6%,${a[0]},transparent),radial-gradient(90% 50% at 100% 38%,${a[1]},transparent),radial-gradient(120% 60% at 30% 100%,${a[2]},transparent),${mix(a[0], a[2], 0.5)}`
        : `linear-gradient(170deg in oklab,${a[0]},${a[1]} 48%,${a[2]})`;
  const low = Math.min(...a.map((c) => con(c, ink)), con(mix(a[0], a[2], 0.5), ink));
  const amber = id === "base" && t !== "dusk" && !off,
    cd = dark || amber,
    cInk = cd ? li : di,
    amt = { sun: 0.6, cloud: 0.16, rain: 0.24, snow: 0.3 }[id === "base" ? "sun" : w] * (lt ? 0.5 : 1);
  let deep = cd ? mix(a[2], "#07070F", 0.5) : mix("#FFFFFF", a[2], 0.4),
    g = (lt ? ["#8E7BFF", "#E58FC0"] : GL[id]).map((c, i) => push(mix(a[i + 1], c, amt), cInk, 7));
  if (amber) {
    deep = "#0D0E1A";
    g = ["#8A3A52", "#4A2468"];
  }

  const tint = cd ? mix(deep, "#05050C", 0.35) : "#FFFFFF",
    behind = (amber ? ["#E97A3A", "#6B2C58"] : a).concat(deep, g);
  let al = cd ? 0.3 : 0.4;
  const worstG = () => Math.min(...behind.map((c) => con(over(over(c, tint, al), cInk, 0.12), cInk)));
  while (al < 0.96 && worstG() < 7) al += 0.02;
  const orb =
    s.kind === "flat"
      ? `radial-gradient(circle at 88% 47%,${g[0]} 0 118px,transparent 119px),radial-gradient(circle at 6% 74%,${g[1]} 0 96px,transparent 97px),`
      : `radial-gradient(95% 34% at 104% 52%,${g[0]},transparent),radial-gradient(120% 40% at -8% 82%,${g[1]},transparent),radial-gradient(90% 26% at 92% 104%,${g[0]},transparent),`;
  const base = `radial-gradient(130% 78% at 50% 0,${a[0]} 0,${a[1]} 46%,${a[2]} 72%,transparent),${deep}`;
  const bloom = amber
    ? `radial-gradient(130% 68% at 50% 0,#FFC93D 0,#FFB42B 50%,#E97A3A 69%,#6B2C58 86%,transparent),radial-gradient(120% 42% at 104% 84%,#4A2468,transparent),radial-gradient(90% 30% at -8% 102%,#5E2440,transparent),#0D0E1A`
    : s.kind === "flat"
      ? orb + a[0]
      : orb + base;
  const gl = S.mat === "glass";
  return (memo[key] = {
    lt,
    a,
    ink,
    dark,
    card: gl ? over(deep, tint, al) : card,
    cInk: gl ? cInk : ink,
    cardLow: gl ? worstG() : con(card, ink),
    al,
    btn: gl ? (cd ? "#FFFFFF" : di) : btn,
    btnInk: gl ? (cd ? di : "#FFFFFF") : btnInk,
    sky,
    lit: s.lit,
    litInk: di,
    low,
    css:
      (gl
        ? `--bloom:${bloom};--base:${base};--g1:${g[0]};--g2:${g[1]};--g3:${a[1]};--glass:${rgba(tint, al)};--solid:${over(deep, tint, al)};--spec:rgb(255 255 255/${cd ? 0.12 : 0.6});--rim:rgb(255 255 255/${cd ? 0.22 : 0.75});--rimTop:rgb(255 255 255/${cd ? 0.5 : 1});`
        : "") +
      `--sky:${sky};--ink:${ink};--card:${card};--cardInk:${gl ? cInk : ink};--btn:${gl ? (cd ? "#FFFFFF" : di) : btn};--btnInk:${gl ? (cd ? di : "#FFFFFF") : btnInk};--lit:${s.lit};--litInk:${di};--dim:${(gl ? cInk : ink) === li ? "rgb(0 0 0/.26)" : "rgb(255 255 255/.7)"}`,
  });
}

export const art = (t, w) =>
  pic(
    w === "sun"
      ? t === "night"
        ? "달"
        : "해"
      : w === "cloud"
        ? t === "night"
          ? "밤구름"
          : "구름"
        : w === "rain"
          ? "비"
          : "눈",
  );
