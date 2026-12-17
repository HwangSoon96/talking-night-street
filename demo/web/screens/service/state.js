export const FOOD = ["아무거나", "한식", "국수", "분식", "카페"];

export const NUM = ["", "한", "두", "세", "네"];

export const say = { sun: "맑아요", cloud: "흐려요", rain: "비가 와요", snow: "눈이 와요" };

export const PERKS = ["", "음료 1잔", "계란찜 1개"];

export const INTENT = false;

export const SHOP = {
  noodle: {
    off: 0,
    n: "국수집",
    f: "국수",
    tags: ["따뜻한 국물", "가벼운 식사", "해장"],
    gift: 1,
    perk: "음료 1잔",
    last: 1420,
    seen: "10시 27분",
  },
  korean: {
    off: 55,
    n: "한식집",
    f: "한식",
    tags: ["따뜻한 국물", "든든한 식사", "해장"],
    gift: 1,
    get perk() {
      return PERKS[S.perk];
    },
    get last() {
      return S.last;
    },
    seen: "10시 30분",
  },
  cafe: {
    off: 28,
    n: "카페",
    f: "카페",
    tags: ["디저트", "조용한 자리", "따뜻한 음료"],
    gift: 0,
    perk: "사이즈 업",
    last: 1410,
    seen: "10시 24분",
  },
  snack: {
    off: 14,
    n: "분식집",
    f: "분식",
    tags: ["간단한 야식", "매콤한 음식"],
    gift: 1,
    perk: "튀김 1개 추가",
    last: 1400,
    seen: "10시 28분",
  },
};

export const NOW = 1351;

export const ROUTE = [
  [127.068386, 37.541571],
  [127.068558, 37.541892],
  [127.068596, 37.541963],
  [127.068668, 37.542093],
  [127.068709, 37.542174],
  [127.068822, 37.542385],
  [127.068929, 37.542583],
  [127.069067, 37.542839],
  [127.0692, 37.543091],
  [127.069233, 37.543153],
  [127.069385, 37.543441],
  [127.069428, 37.543522],
  [127.069541, 37.543736],
  [127.069664, 37.543969],
  [127.069733, 37.544099],
  [127.069755, 37.544121],
  [127.070093, 37.544311],
  [127.071175, 37.54496],
  [127.070944, 37.545297],
  [127.070704, 37.545602],
  [127.070662, 37.545669],
  [127.071168, 37.545783],
  [127.071459, 37.54586],
];

export const S = {
  mat: "glass",
  w: "sun",
  at: "list",
  food: "아무거나",
  from: "yajang",
  shop: "noodle",
  full: false,
  dying: false,
  going: "",
  ans: "",
  said: false,
  party: 2,
  view: "",
  came: 0,
  mid: false,
  qr: false,
  cut: false,
  light: false,
  past: "invite",
  prev: 4,
  o: "",
  n: 3,
  last: 1410,
  staff: 1,
  close: 22,
  five: false,
  rest: false,
  out: false,
  why: "full",
  away: 0,
  late: false,
  shut: false,
  got: null,
  pend: "",
  tried: false,
  perk: 1,
  crowd: true,
  stop: false,
  like: [],
  no: [],
  heard: "",
  tell: "",
  alt: false,
  deny: false,
  back: false,
  miss: 0,
  missed: 2,
  took: "",
  dup: false,
  src: true,
  clash: false,
};

export const hm = (m) => `${((m / 60) | 0) - 12}시${m % 60 ? ` ${m % 60}분` : ""}`;

export const until = (m) => `주문 ${((m / 60) | 0) - 12}:${String(m % 60).padStart(2, "0")}까지`;

const dur = (m) =>
  `${m >= 60 ? `${(m / 60) | 0}시간` : ""}${m % 60 ? `${m >= 60 ? " " : ""}${m % 60}분` : ""}`;

export const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b);

export const now = () => NOW + (S.mid ? 4 : S.late ? 30 : 0);

export const walk = () => (S.from === "yajang" ? (S.mid ? 4 : 8) : 0);

export const open = (dy = S.dying) =>
  Object.keys(SHOP)
    .filter(
      (k) =>
        !(k === "korean" && (S.from === "korean" || S.out || (S.full && !dy))) &&
        now() + walk() + 5 <= SHOP[k].last,
    )
    .sort((a, b) => SHOP[b].last - SHOP[a].last);

const KIND = {
  한식: "한식|찌개|국밥|밥집|백반",
  국수: "국수|라면|우동|면 요리",
  분식: "분식|떡볶이|순대|튀김|김밥",
  카페: "카페|커피|케이크",
};

const TAG = [
  ["따뜻한 국물", /국물|뜨끈|뜨거운|따뜻한 (거|것|음식)/],
  ["해장", /해장|술 ?(을 |을)?(마시고(?! ?싶)|마셨|먹었|먹고(?! ?싶)|깨)|속 ?풀/],
  ["든든한 식사", /든든|배고|배가 고/],
  ["가벼운 식사", /가벼|가볍/],
  ["간단한 야식", /야식|간단/],
  ["매콤한 음식", /매콤|매운|맵/],
  ["디저트", /디저트|달달|달콤|케이크/],
  ["조용한 자리", /조용|이야기|얘기/],
  ["따뜻한 음료", /따뜻한 (차|음료|커피)|차 한/],
];

export const wish = (t) => {
  const no = [],
    yes = [];
  for (const [k, x] of Object.entries(KIND)) {
    if (new RegExp(`(?:${x})[^,.]{0,6}?(?:별로|말고|빼|싫|안 먹|안 땡|아니|그만)`).test(t)) no.push(k);
    else if (new RegExp(x).test(t)) yes.push(k);
  }
  const like = TAG.filter(([, x]) => x.test(t)).map(([g]) => g);
  return { no, yes, like, menu: /메뉴|가격|얼마|팔아|파나/.test(t), any: /아무거나|다 괜찮|상관없/.test(t) };
};

export const fits = (k) => SHOP[k].tags.filter((g) => S.like.includes(g));

export const able = (dy) =>
  open(dy)
    .filter((k) => !S.no.includes(SHOP[k].f))
    .sort((a, b) => fits(b).length - fits(a).length);

export const best = () => able(false)[0] || open(false)[0];

export const settle = () => {
  const a = [2, 2, 3, ...(S.rest ? [] : [S.n])].sort((p, q) => p - q);
  let k = 0;
  a.forEach((v, i) => {
    if (v <= i) k = i + 1;
  });
  return k;
};

export const won = (a) => {
  const v = Math.round(a / 1000) * 1000,
    m = (v / 1e4) | 0,
    c = Math.round((v % 1e4) / 1000);
  return v ? (m ? m + "만 " : "") + (c ? c + "천 " : "") + "원" : "0원";
};

export const cost = () => {
  const b = Math.max(0, 22 - S.close),
    h = 24 - S.close - b;
  return (10700 * S.staff * (b + h * (S.five ? 1.5 : 1))) / (1 - 0.407);
};

const TICKET = 67000;

export const bills = (c) => Math.ceil(c / TICKET);

export const RANGES = [
  ["없었어요", 0, 0],
  ["3만 원 미만", 1, 29999],
  ["3만~7만 원", 30000, 69999],
  ["7만~15만 원", 70000, 149999],
  ["15만 원 이상", 150000, 1e9],
];

export const team = () => Object.keys(SHOP).filter((k) => !(k === "korean" && S.out));

export const many = () => NUM[team().length];

export const WORD = { full: "만석", sold: "재료 떨어짐", shut: "영업 끝" };

export const gone0 = () =>
  ({ full: "한식집이 만석이 됐어요", sold: "한식집 재료가 떨어졌어요", shut: "한식집이 문을 닫았어요" })[
    S.why
  ];

export function startState() {
  try {
    S.light = localStorage.getItem("light") === "1";
  } catch {}
}
