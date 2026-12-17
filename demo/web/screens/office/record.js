import { live } from "./live";

export const FROM = 1320;

export const TO = 1440;

export const SHOPS = [
  {
    id: "H",
    n: "한식집",
    f: "한식",
    perk: "음료 1잔",
    card: 1,
    last: 1410,
    open: 1350,
    stop: 1370,
    why: "만석",
  },
  { id: "N", n: "국수집", f: "국수", perk: "음료 1잔", card: 1, last: 1420, open: 1320 },
  { id: "S", n: "분식집", f: "분식", perk: "튀김 1개 추가", card: 1, last: 1400, open: 1325 },
  { id: "C", n: "카페", f: "카페", perk: "사이즈 업", last: 1410, open: 1330 },
];

const SAMPLE = [
  { t: 1368, k: "pick", shop: "H" },
  { t: 1370, k: "unmet", food: "한식", why: "만석" },
  { t: 1372, k: "route", shop: "N" },
  { t: 1380, k: "arrive", shop: "N" },
];

const CODE = { korean: "H", noodle: "N", snack: "S", cafe: "C" };

export const KIND = {
  demo: "방금 시연에서 누른 밤",
  ok: "이어받은 밤",
  stop: "주민 요청으로 멈춘 밤",
  fail: "함께 열지 못한 밤",
};

export let LOG = SAMPLE;

export let SALES = { shops: 3, low: 210000, high: 240000 };

export let STOP = null;

export let kind = "ok";

export const SHOW_AT = 3;

export const saved = () => {
  try {
    const d = JSON.parse(localStorage.getItem("alley.night"));
    const log = (d?.log || [])
      .filter(
        (e) => CODE[e.shop] && Number.isFinite(e.t) && ["pick", "route", "unmet", "arrive"].includes(e.k),
      )
      .map((e) => ({
        t: e.t,
        k: e.k,
        shop: CODE[e.shop],
        ...(e.k === "unmet" ? { food: "한식", why: WHY.includes(e.why) ? e.why : "만석" } : {}),
      }));
    return log.length
      ? {
          log,
          stop: !!d.stop,
          perk: typeof d.perk === "string" ? d.perk.slice(0, 20).replace(/[<>&"]/g, "") : "",
          last: [1380, 1410, 1420].includes(d.last) ? d.last : 1410,
        }
      : null;
  } catch {
    return null;
  }
};

export function load(k) {
  const d = saved();
  if (k === "demo" && !d) k = "ok";
  kind = k;
  const H = SHOPS[0];
  STOP = null;
  SALES = { shops: 3, low: 210000, high: 240000 };
  H.last = 1410;
  H.perk = "음료 1잔";
  if (k === "demo") {
    LOG = d.log;
    H.last = d.last;
    H.perk = d.perk || "혜택 없음";
    if (d.stop) STOP = LOG[LOG.length - 1].t + 1;
  } else if (k === "stop") {
    LOG = [
      { t: 1362, k: "pick", shop: "N" },
      { t: 1363, k: "route", shop: "N" },
      { t: 1371, k: "arrive", shop: "N" },
    ];
    STOP = 1375;
    SALES = { shops: 2, low: 0, high: 0 };
  } else if (k === "fail") {
    LOG = [];
    SALES = null;
  } else LOG = SAMPLE;
  const u = LOG.find((e) => e.k === "unmet");
  H.stop = u ? u.t : undefined;
  H.why = u ? u.why : undefined;
}

export const HALF = [1320, 1350, 1380, 1410, 1440];

export const FOOD = ["한식", "국수", "분식", "카페"];

export const WHY = ["만석", "재료 떨어짐", "마감"];

export const end = (s) => s.stop || s.last;

const isOn = (s, t) => t >= s.open && (s.stop ? t < s.stop : t <= s.last);

export const onAt = (t) => SHOPS.filter((s) => isOn(s, t)).length;

export const tally = (t, k, f = () => true) => LOG.filter((e) => e.k === k && e.t <= t && f(e)).length;

export const salesText = (v) =>
  !v || v.shops < SHOW_AT ? null : (({ low, high }) => `${low / 1e4}만~${high / 1e4}만 원`)(v);

export const evs = () => {
  const u = LOG.find((e) => e.k === "unmet"),
    r = LOG.find((e) => e.k === "route" && (!u || e.t > u.t)),
    a = LOG.find((e) => e.k === "arrive" && (!u || e.t > u.t));
  return { u, r, a };
};

export const nameOf = (id) => SHOPS.find((x) => x.id === id).n;

export const PAST = [
  { d: "12월 4일", miss: { 한식: 3, 분식: 1 }, route: 6, arrive: 3, said: 3, kept: 3, on: [1, 3, 3, 2, 0] },
  { d: "12월 11일", miss: { 한식: 4, 카페: 1 }, route: 8, arrive: 5, said: 4, kept: 3, on: [2, 3, 2, 1, 0] },
  { d: "12월 18일", miss: { 한식: 2, 국수: 1 }, route: 5, arrive: 3, said: 4, kept: 4, on: [1, 4, 4, 2, 0] },
];

export const tonight = () => ({
  d: "12월 25일",
  miss: Object.fromEntries(FOOD.map((f) => [f, tally(TO, "unmet", (e) => e.food === f)])),
  route: tally(TO, "route"),
  arrive: tally(TO, "arrive"),
  said: SHOPS.length,
  kept: SHOPS.length,
  on: HALF.map(onAt),
});

export const sum = (f) => live.MONTH.reduce((a, m) => a + f(m), 0);
