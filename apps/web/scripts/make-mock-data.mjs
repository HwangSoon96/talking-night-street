// 서울 열린데이터 응답과 같은 구조의 목 데이터를 만듭니다. 실행: npm run mock
// 필드 이름, 자료형, 공백 채움은 2026-12-16에 sample 키로 받은 실제 응답을 따릅니다.
// 값의 출처(기획안 실측값 / 가상값)는 docs/mock-data.md에 정리했습니다.
import { readFileSync, writeFileSync } from "node:fs";
import proj4 from "proj4";

const EPSG5174 =
  "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +towgs84=-115.8,474.99,674.11,1.16,-2.31,-1.63,6.43";
const EPSG5181 = "+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m";

let seed = 20261216;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const write = (name, data) => {
  // 행마다 한 줄로 저장해 변경 내용을 알아보기 쉽게 합니다.
  const text = JSON.stringify(data).replace(/("row":\[)/g, "$1\n").replace(/\},\{/g, "},\n{");
  writeFileSync(new URL(`../src/data/mock/${name}.json`, import.meta.url), text + "\n");
};
const envelope = (service, row) => ({
  [service]: { list_total_count: row.length, RESULT: { CODE: "INFO-000", MESSAGE: "정상 처리되었습니다" }, row },
});

const CENTER = [127.0714, 37.546];
const offset = (meters, angle) => [
  CENTER[0] + (Math.cos(angle) * meters) / (111320 * Math.cos((37.546 * Math.PI) / 180)),
  CENTER[1] + (Math.sin(angle) * meters) / 110990,
];

// ---------- 일반음식점 인허가: 반경 200m 영업 106곳 + 걸러져야 하는 행 ----------
const licenses = [];
function addLicense({ name, uptae, at, closed = false, noPosition = false }) {
  const no = String(licenses.length + 1).padStart(5, "0");
  const [x, y] = proj4("WGS84", EPSG5174, at);
  const area = (25 + random() * 120).toFixed(2);
  const opened = `${2005 + Math.floor(random() * 21)}-0${1 + Math.floor(random() * 9)}-1${Math.floor(random() * 10)}`;
  licenses.push({
    OPNSFTEAMCODE: "3040000",
    MGTNO: `3040000-101-MOCK-${no}`,
    APVPERMYMD: opened.padEnd(24),
    TRDSTATEGBN: closed ? "03" : "01",
    TRDSTATENM: closed ? "폐업" : "영업/정상",
    DTLSTATEGBN: closed ? "02" : "01",
    DTLSTATENM: closed ? "폐업" : "영업",
    DCBYMD: (closed ? "2025-03-31" : "").padEnd(24),
    SITETEL: "",
    SITEAREA: area,
    SITEPOSTNO: "143-916   ",
    SITEWHLADDR: `서울특별시 광진구 화양동 예시 ${Number(no)}번지`,
    RDNWHLADDR: `서울특별시 광진구 능동로13길 예시 ${Number(no)} (화양동)`,
    RDNPOSTNO: "05010",
    BPLCNM: name,
    LASTMODTS: `${opened} 10:00:00`,
    UPDATEGBN: "I",
    UPDATEDT: "2026-12-07 22:18:00",
    UPTAENM: uptae,
    X: noPosition ? "" : x.toFixed(9).padEnd(20),
    Y: noPosition ? "" : y.toFixed(9).padEnd(20),
    SNTUPTAENM: uptae,
    MANEIPCNT: "", WMEIPCNT: "", TRDPJUBNSENM: "", LVSENM: "", WTRSPLYFACILSENM: "", HOFFEPCNT: "",
    FCTYOWKEPCNT: "", FCTYSILJOBEPCNT: "", FCTYPDTJOBEPCNT: "", BDNGOWNSENM: "", ISREAM: "", MONAM: "",
    MULTUSNUPSOYN: "N",
    FACILTOTSCP: String(Number(area)),
    JTUPSOASGNNO: "", JTUPSOMAINEDF: "", HOMEPAGE: "",
  });
  return licenses.at(-1).MGTNO;
}

const ids = {
  me: addLicense({ name: "화양 밤식당", uptae: "한식", at: [127.071, 37.5458] }),
  a: addLicense({ name: "화양 국밥집", uptae: "한식", at: [127.0725, 37.5465] }),
  b: addLicense({ name: "능동 호프", uptae: "호프/통닭", at: [127.0721, 37.5459] }),
  c: addLicense({ name: "골목 심야주점", uptae: "정종/대포집/소주방", at: [127.0715, 37.5451] }),
  d: addLicense({ name: "화양 포차", uptae: "한식", at: [127.0706, 37.5468] }),
  e: addLicense({ name: "연탄 고깃집", uptae: "식육(숯불구이)", at: [127.0722, 37.5472] }),
  late: addLicense({ name: "자정넘어 포차", uptae: "정종/대포집/소주방", at: [127.0709, 37.5463] }),
};

const FIRST = ["느린", "둥근", "푸른", "작은", "정든", "낮은", "고운", "새벽", "모퉁이", "언덕", "마당", "등불"];
const KINDS = [
  ["한식", ["밥상", "백반", "찌개집", "식당"], 46],
  ["식육(숯불구이)", ["화로", "숯불집"], 9],
  ["호프/통닭", ["호프", "맥줏집"], 8],
  ["정종/대포집/소주방", ["술상", "선술집"], 6],
  ["분식", ["분식", "김밥"], 9],
  ["일식", ["초밥", "덮밥"], 7],
  ["중국식", ["반점", "마라집"], 6],
  ["경양식", ["파스타", "양식당"], 5],
  ["통닭(치킨)", ["치킨", "통닭"], 3],
];
const used = new Set(licenses.map((r) => r.BPLCNM));
const spots = [];
const uniqueName = (nouns) => {
  for (;;) {
    const name = `${pick(FIRST)} ${pick(nouns)}`;
    if (!used.has(name)) return used.add(name), name;
    if (nouns.every((n) => FIRST.every((f) => used.has(`${f} ${n}`)))) throw new Error("이름이 모자랍니다");
  }
};
const freeSpot = () => {
  for (;;) {
    const r = 25 + Math.sqrt(random()) * 165;
    const t = random() * Math.PI * 2;
    const p = [Math.cos(t) * r, Math.sin(t) * r];
    if (spots.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 13)) return spots.push(p), offset(r, t);
  }
};
for (const [uptae, nouns, count] of KINDS) {
  for (let i = 0; i < count; i++) addLicense({ name: uniqueName(nouns), uptae, at: freeSpot() });
}
for (let i = 1; i <= 12; i++) addLicense({ name: `예시 폐업 ${i}`, uptae: "한식", at: offset(40 + i * 10, i), closed: true });
for (let i = 1; i <= 8; i++) addLicense({ name: `예시 먼 가게 ${i}`, uptae: "한식", at: offset(230 + i * 20, i) });
for (let i = 1; i <= 2; i++) addLicense({ name: `예시 좌표 없음 ${i}`, uptae: "한식", at: CENTER, noPosition: true });
write("LOCALDATA_072404_GJ", envelope("LOCALDATA_072404_GJ", licenses));

// ---------- 상권 영역, 점포, 추정매출 (2026년 2분기) ----------
const AREA = { TRDAR_SE_CD: "A", TRDAR_SE_CD_NM: "골목상권", TRDAR_CD: "MOCK001", TRDAR_CD_NM: "화양사거리" };
const [cx, cy] = proj4("WGS84", EPSG5181, CENTER);
const areaRow = (area, [x, y], gu = ["11215", "광진구"], dong = ["11215710", "화양동"]) => ({
  ...area, XCNTS_VALUE: String(Math.round(x)), YDNTS_VALUE: String(Math.round(y)),
  SIGNGU_CD: gu[0], SIGNGU_CD_NM: gu[1], ADSTRD_CD: dong[0], ADSTRD_CD_NM: dong[1], RELM_AR: "125000",
});
// 다른 상권은 모두 실제 값입니다. 원본에서 뽑는 방법: docs/data-analysis/seoul_areas.py
const [MINE, ...OTHERS] = JSON.parse(readFileSync(new URL("./seoul-areas.json", import.meta.url), "utf8"));
const cityAreas = OTHERS.map((area) => ({
  ...area,
  row: { TRDAR_SE_CD: area.se, TRDAR_SE_CD_NM: area.se === "D" ? "발달상권" : "골목상권", TRDAR_CD: area.code, TRDAR_CD_NM: area.name },
}));
write("TbgisTrdarRelm", envelope("TbgisTrdarRelm", [
  areaRow(AREA, [cx, cy]),
  ...cityAreas.map((a) => areaRow(a.row, [a.x, a.y], a.gu, a.dong)),
]));

// [코드, 이름, 점포 수, 밤 9시~자정 결제 건수, 건당 금액]
const INDUSTRIES = [
  ["CS100001", "한식음식점", 55, 2800, 67000],
  ["CS100002", "중식음식점", 8, 420, 41000],
  ["CS100003", "일식음식점", 10, 610, 52000],
  ["CS100004", "양식음식점", 8, 260, 46000],
  ["CS100005", "제과점", 4, 190, 12000],
  ["CS100006", "패스트푸드점", 5, 900, 13000],
  ["CS100007", "치킨전문점", 7, 1150, 31000],
  ["CS100008", "분식전문점", 9, 700, 14000],
  ["CS100009", "호프-간이주점", 10, 0, 49000],
  ["CS100010", "커피-음료", 14, 2100, 8000],
];
const NIGHT_TOTAL = 495_000_000; // 기획안: 화양사거리 외식 밤 9시~자정 4.95억 원
const others = INDUSTRIES.reduce((sum, [, , , co, price]) => sum + co * price, 0);
const split = (total, weights) => {
  const sum = weights.reduce((a, b) => a + b, 0);
  const parts = weights.map((w) => Math.floor((total * w) / sum));
  parts[parts.length - 1] += total - parts.reduce((a, b) => a + b, 0);
  return parts;
};
const DAYS = ["MON", "TUES", "WED", "THUR", "FRI", "SAT", "SUN"];
const TIMES = ["00_06", "06_11", "11_14", "14_17", "17_21"];
const AGES = ["10", "20", "30", "40", "50", "60_ABOVE"];
function salesRow(area, quarter, code, name, night) {
  const part = {};
  for (const unit of ["AMT", "CO"]) {
    const day = split(Math.round(night[unit] * 2.6), [4, 6, 30, 16, 44]);
    const times = [...day, night[unit]];
    const total = times.reduce((a, b) => a + b, 0);
    const week = split(total, [12, 12, 13, 14, 18, 18, 13]);
    const gender = split(Math.round(total * 0.94), [52, 48]);
    const ages = split(Math.round(total * 0.94), [1, 38, 25, 15, 13, 8]);
    part[unit] = { total, week, times, gender, ages };
  }
  const row = { STDR_YYQU_CD: quarter, ...area, SVC_INDUTY_CD: code, SVC_INDUTY_CD_NM: name };
  row.THSMON_SELNG_AMT = part.AMT.total;
  row.THSMON_SELNG_CO = part.CO.total;
  for (const unit of ["AMT", "CO"]) {
    const p = part[unit];
    row[`MDWK_SELNG_${unit}`] = p.week.slice(0, 5).reduce((a, b) => a + b, 0);
    row[`WKEND_SELNG_${unit}`] = p.week[5] + p.week[6];
    DAYS.forEach((d, i) => (row[`${d}_SELNG_${unit}`] = p.week[i]));
    [...TIMES, "21_24"].forEach((t, i) => (row[`TMZON_${t}_SELNG_${unit}`] = p.times[i]));
    row[`ML_SELNG_${unit}`] = p.gender[0];
    row[`FML_SELNG_${unit}`] = p.gender[1];
    AGES.forEach((a, i) => (row[`AGRDE_${a}_SELNG_${unit}`] = p.ages[i]));
  }
  return row;
}
const sales = INDUSTRIES.map(([code, name, , co, price]) => {
  if (code !== "CS100009") return salesRow(AREA, "20262", code, name, { AMT: price * co, CO: co });
  const amount = NIGHT_TOTAL - others;
  return salesRow(AREA, "20262", code, name, { AMT: amount, CO: Math.round(amount / price) });
});
// 다른 분기와 상권은 합계만 쓰므로 한식 한 행에 담습니다.
const totalRow = (area, quarter, amount) =>
  salesRow(area, quarter, "CS100001", "한식음식점", { AMT: Math.round(amount), CO: Math.round(amount / 60000) });
sales.push(totalRow(AREA, "20222", 780_000_000)); // 기획안: 2022년 2분기 7.80억 원
for (const area of cityAreas) sales.push(totalRow(area.row, "20262", area.now), totalRow(area.row, "20222", area.before));
write("VwsmTrdarSelngQq", envelope("VwsmTrdarSelngQq", sales));
const storeRow = (area, quarter, code, name, count) => ({
  STDR_YYQU_CD: quarter, ...area, SVC_INDUTY_CD: code, SVC_INDUTY_CD_NM: name,
  SIMILR_INDUTY_STOR_CO: count, STOR_CO: count, FRC_STOR_CO: 0,
  OPBIZ_RT: 0, OPBIZ_STOR_CO: 0, CLSBIZ_RT: 0, CLSBIZ_STOR_CO: 0,
});
const totalStores = (area, quarter, count) => storeRow(area, quarter, "CS100001", "한식음식점", count);
write("VwsmTrdarStorQq", envelope("VwsmTrdarStorQq", [
  ...INDUSTRIES.map(([code, name, count]) => storeRow(AREA, "20262", code, name, count)),
  totalStores(AREA, "20222", MINE.storesBefore),
  ...cityAreas.flatMap((a) => [totalStores(a.row, "20262", a.stores), totalStores(a.row, "20222", a.storesBefore)]),
]));

// ---------- 행정동별 지하철 승차: 2026-11-29까지 8주 ----------
const NIGHT_WEIGHT = [0.97, 0.82, 0.86, 0.88, 0.98, 1.25, 1.24]; // 일~토, 평균 1. 금·토는 기획안 실측 배수
const HOURS = [60, 5, 0, 0, 10, 160, 420, 900, 1150, 900, 820, 900, 1150, 1300, 1450, 1700, 2000, 2500, 2700, 2300, 2100];
const subway = [];
for (let i = 0; i < 56; i++) {
  const date = new Date(Date.UTC(2026, 9, 5 + i));
  const week = 1 + (Math.floor(i / 7) % 4) * 0.02;
  const night = [2300, 2100, 1200].map((v) => Math.round(v * week * NIGHT_WEIGHT[date.getUTCDay()]));
  const hours = [...HOURS.map((v) => Math.round(v * week)), ...night];
  const row = {
    CRTR_DD: date.toISOString().slice(0, 10).replaceAll("-", ""),
    DONG_ID: "MOCK_HWAYANG",
    SBWY_PSNG: hours.reduce((a, b) => a + b, 0),
  };
  hours.forEach((v, h) => (row[`SBWY_PSNG_${String(h).padStart(2, "0")}`] = v));
  subway.push(row);
}
write("tpssSubwayPassenger", envelope("tpssSubwayPassenger", subway.reverse()));

// ---------- 실시간 인구: 건대입구역 ----------
// 실제 API는 장소마다 따로 호출합니다. 여기서는 여러 장소의 응답을 한 배열에 모았습니다.
const FORECAST = Array.from({ length: 12 }, (_, i) => {
  const max = Math.max(4000, 34000 - i * 5000);
  const at = new Date(Date.UTC(2026, 11, 18, 23 + i)).toISOString();
  return {
    FCST_TIME: `${at.slice(0, 10)} ${at.slice(11, 16)}`,
    FCST_CONGEST_LVL: max > 28000 ? "보통" : "여유",
    FCST_PPLTN_MIN: String(max - 2000), FCST_PPLTN_MAX: String(max),
  };
});
const PLACES = [
  ["건대입구역", "POI015", "보통", [127.0683, 37.5416]],
  ["강남역", "MOCK_P2", "붐빔", [127.0276, 37.4981]],
  ["홍대입구", "MOCK_P3", "붐빔", [126.9236, 37.5563]],
  ["종로, 을지로", "MOCK_P4", "약간 붐빔", [126.991, 37.5675]],
  ["이태원", "MOCK_P5", "보통", [126.9946, 37.5345]],
  ["성수", "MOCK_P6", "보통", [127.0557, 37.5445]],
  ["잠실", "MOCK_P7", "약간 붐빔", [127.1058, 37.5133]],
  ["신림", "MOCK_P8", "보통", [126.9297, 37.4842]],
  ["수유", "MOCK_P9", "여유", [127.0257, 37.638]],
];
write("citydata_ppltn", {
  "SeoulRtd.citydata_ppltn": PLACES.map(([name, code, level]) => ({
    AREA_NM: name, AREA_CD: code, AREA_CONGEST_LVL: level,
    AREA_CONGEST_MSG: "예시 안내 문구",
    AREA_PPLTN_MIN: "34000", AREA_PPLTN_MAX: "36000", MALE_PPLTN_RATE: "48.6", FEMALE_PPLTN_RATE: "51.4",
    PPLTN_RATE_0: "0.2", PPLTN_RATE_10: "5.1", PPLTN_RATE_20: "45.0", PPLTN_RATE_30: "20.3",
    PPLTN_RATE_40: "11.6", PPLTN_RATE_50: "10.2", PPLTN_RATE_60: "5.2", PPLTN_RATE_70: "2.4",
    RESNT_PPLTN_RATE: "28.0", NON_RESNT_PPLTN_RATE: "72.0", REPLACE_YN: "N",
    PPLTN_TIME: "2026-12-18 22:00", FCST_YN: "Y", FCST_PPLTN: FORECAST,
  })),
  RESULT: { "RESULT.CODE": "INFO-000", "RESULT.MESSAGE": "정상 처리되었습니다." },
});
// 실시간 인구 응답에는 좌표가 없어 장소 코드별 위치를 따로 둡니다.
write("places", PLACES.map(([, code, , [lng, lat]]) => ({ code, lat, lng })));

// ---------- 서비스가 직접 모으는 값 (docs/implementation-plan.md 3절 모델) ----------
// last_order는 자정까지 열 때 그 가게가 받는 마지막 주문 시각입니다. 가게마다 다르게 둡니다.
const member = (key, usual_close, dalbit_voucher, menu, last_order) => ({
  mgtno: ids[key], usual_close, last_order, staff_size_5plus: false, dalbit_voucher, is_virtual: true, menu,
});
const PLEDGES = [
  ["a", 2, "2만 원 이상 주문하면 수육 맛보기"],
  ["b", 3, "밤 10시 이후 감자튀김 무료"],
  ["c", 3, "안주 주문하면 작은 안주 하나 더"],
  ["d", 4, "2만 원 이상 주문하면 음료 1잔"],
  ["e", 8, "된장술밥 서비스"],
  ["late", 2, ""], // 원래 자정 넘어 여는 가게라 셈에서 빠져야 합니다.
];
write("members", {
  stores: [
    member("a", "22:00", true, "소머리국밥, 수육", "23:10"),
    member("b", "22:00", true, "생맥주, 먹태", "23:20"),
    member("c", "23:00", false, "명란구이, 하이볼", "23:40"),
    member("d", "22:00", true, "어묵탕, 해물파전", "23:00"),
    member("e", "21:00", true, "삼겹살, 된장찌개", "23:30"),
    member("late", "26:00", true, "오뎅탕, 닭발", "23:15"),
  ],
  pledges: ["fri", "sat"].flatMap((night) =>
    PLEDGES.map(([key, min_count, benefit]) => ({ night, mgtno: ids[key], min_count, benefit, standing: true }))
  ),
});

// ---------- 야장에서 골목까지 걷는 길 ----------
// 목 데이터가 아니라 실제 경로입니다. OSRM 도보 경로, 2026-12-16 조회, © OpenStreetMap contributors (ODbL)
write("route", {
  type: "Feature",
  properties: { name: "건대 달빛야장에서 화양사거리 골목", distance_m: 629, source: "OSRM foot, © OpenStreetMap contributors" },
  geometry: {
    type: "LineString",
    coordinates: [[127.068386,37.541571], [127.068558,37.541892], [127.068596,37.541963], [127.068668,37.542093], [127.068709,37.542174], [127.068822,37.542385], [127.068929,37.542583], [127.069067,37.542839], [127.0692,37.543091], [127.069233,37.543153], [127.069385,37.543441], [127.069428,37.543522], [127.069541,37.543736], [127.069664,37.543969], [127.069733,37.544099], [127.069755,37.544121], [127.070093,37.544311], [127.071175,37.54496], [127.070944,37.545297], [127.070704,37.545602], [127.070662,37.545669], [127.071168,37.545783], [127.071459,37.54586]],
  },
});
