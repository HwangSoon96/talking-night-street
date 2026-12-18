import type { CSSProperties } from "react";

export type SkyTime = "day" | "dusk" | "night";
export type Weather = "sun" | "cloud" | "rain" | "snow";

type Triple = readonly [string, string, string];
type Lab = [number, number, number];

const WEATHERS: readonly Weather[] = ["sun", "cloud", "rain", "snow"];

const SKY_STOPS: Record<SkyTime | "moon", readonly string[]> = {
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
};

const DARK_INK = "#10192B";
const WHITE = "#FFFFFF";
const LIT = "#FFD23F";
const GLOW: readonly [string, string] = ["#4F7BFF", "#9A6BFF"];
const LIGHT_GLOW: readonly [string, string] = ["#8E7BFF", "#E58FC0"];
const GLOW_AMOUNT: Record<Weather, number> = { sun: 0.6, cloud: 0.16, rain: 0.24, snow: 0.3 };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

const toHex = (channels: number[]) =>
  "#" +
  channels
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const toOklab = (hex: string): Lab => {
  const [r, g, b] = rgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const fromOklab = ([L, a, b]: Lab) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

const intoGamut = (lab: Lab) => {
  for (let k = 1; k > 0; k -= 0.04) {
    const linear = fromOklab([lab[0], lab[1] * k, lab[2] * k]);
    if (linear.every((v) => v > -0.002 && v < 1.002)) return toHex(linear.map(toGamma));
  }
  return toHex(fromOklab([lab[0], 0, 0]).map(toGamma));
};

export function mix(a: string, b: string, t: number): string {
  const x = toOklab(a);
  const y = toOklab(b);
  return intoGamut(x.map((v, i) => v + (y[i] - v) * t) as Lab);
}

function pushContrast(color: string, ink: string, min: number): string {
  const lighten = luminance(ink) < 0.2;
  const lab = toOklab(color);
  let out = color;
  for (let i = 0; i < 60 && contrast(out, ink) < min; i++) {
    lab[0] = Math.min(1, Math.max(0, lab[0] + (lighten ? 0.01 : -0.01)));
    out = intoGamut(lab);
  }
  return out;
}

function over(base: string, top: string, alpha: number): string {
  const x = rgb(base);
  const y = rgb(top);
  return toHex(x.map((v, i) => v * (1 - alpha) + y[i] * alpha));
}

function withAlpha(hex: string, alpha: number): string {
  const channels = rgb(hex).map((v) => Math.round(v * 255));
  return `rgb(${channels.join(" ")}/${alpha.toFixed(2)})`;
}

export type SkyColors = {
  stops: Triple;
  ink: string;
  cardInk: string;
  solid: string;
  glassAlpha: number;
  tint: string;
  deep: string;
  glow: [string, string];
  buttonFill: string;
  buttonInk: string;
  dim: string;
  rim: string;
  rimTop: string;
  spec: string;
  cardIsDark: boolean;
};

export function skyColors(time: SkyTime, weather: Weather, light = false): SkyColors {
  const moon = light && time === "night";
  const row = SKY_STOPS[moon ? "moon" : time][WEATHERS.indexOf(weather)];
  const raw = row.split(" ");
  const worst = (ink: string) => Math.min(...raw.map((c) => contrast(c, ink)));
  const ink = worst(DARK_INK) >= worst(WHITE) ? DARK_INK : WHITE;
  const inkIsLight = ink === WHITE;
  const stops = raw.map((c) => pushContrast(c, ink, 7)) as unknown as Triple;
  const amount = GLOW_AMOUNT[weather] * (moon ? 0.5 : 1);
  const deep = inkIsLight ? mix(stops[2], "#07070F", 0.5) : mix(WHITE, stops[2], 0.4);
  const cardInk = inkIsLight ? WHITE : DARK_INK;
  const base = moon ? LIGHT_GLOW : GLOW;
  const glow = base.map((c, i) => pushContrast(mix(stops[i + 1], c, amount), cardInk, 7)) as [
    string,
    string,
  ];
  const tint = inkIsLight ? mix(deep, "#05050C", 0.35) : WHITE;
  const behind = [...stops, deep, ...glow];
  let glassAlpha = inkIsLight ? 0.3 : 0.4;
  const worstBehind = () =>
    Math.min(
      ...behind.map((c) => contrast(over(over(c, tint, glassAlpha), cardInk, 0.12), cardInk)),
    );
  while (glassAlpha < 0.96 && worstBehind() < 7) glassAlpha += 0.02;
  return {
    stops,
    ink,
    cardInk,
    solid: over(deep, tint, glassAlpha),
    glassAlpha,
    tint,
    deep,
    glow,
    buttonFill: inkIsLight ? WHITE : DARK_INK,
    buttonInk: inkIsLight ? DARK_INK : WHITE,
    dim: cardInk === WHITE ? "rgb(0 0 0/.26)" : "rgb(255 255 255/.7)",
    rim: `rgb(255 255 255/${inkIsLight ? 0.22 : 0.75})`,
    rimTop: `rgb(255 255 255/${inkIsLight ? 0.5 : 1})`,
    spec: `rgb(255 255 255/${inkIsLight ? 0.12 : 0.6})`,
    cardIsDark: inkIsLight,
  };
}

export function skyVars(time: SkyTime, weather: Weather, light = false): CSSProperties {
  const c = skyColors(time, weather, light);
  const [a0, a1, a2] = c.stops;
  const [g1, g2] = c.glow;
  const base = `radial-gradient(130% 78% at 50% 0,${a0} 0,${a1} 46%,${a2} 72%,transparent),${c.deep}`;
  const bloom = `radial-gradient(95% 34% at 104% 52%,${g1},transparent),radial-gradient(120% 40% at -8% 82%,${g2},transparent),radial-gradient(90% 26% at 92% 104%,${g1},transparent),${base}`;
  const vars: Record<string, string> = {
    "--bloom": bloom,
    "--base": base,
    "--g1": g1,
    "--g2": g2,
    "--g3": a1,
    "--glass": withAlpha(c.tint, c.glassAlpha),
    "--solid": c.solid,
    "--spec": c.spec,
    "--rim": c.rim,
    "--rimTop": c.rimTop,
    "--sky": `linear-gradient(170deg in oklab,${a0},${a1} 48%,${a2})`,
    "--ink": c.ink,
    "--card": c.solid,
    "--cardInk": c.cardInk,
    "--btn": c.buttonFill,
    "--btnInk": c.buttonInk,
    "--lit": LIT,
    "--litInk": DARK_INK,
    "--dim": c.dim,
  };
  return vars as CSSProperties;
}

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

export function seoulHour(iso: string): number {
  return new Date(Date.parse(iso) + SEOUL_OFFSET_MS).getUTCHours();
}

export function seoulWeekday(iso: string): number {
  return new Date(Date.parse(iso) + SEOUL_OFFSET_MS).getUTCDay();
}

export function skyTimeOf(isoNow: string): SkyTime {
  const hour = seoulHour(isoNow);
  if (hour >= 6 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}
