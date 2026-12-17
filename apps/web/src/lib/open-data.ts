import "server-only";
import proj4 from "proj4";
import type { AlleyData, AlleyStore, CrowdLevel, LatLng, NightArea, NightKey, PilotNight, PilotVisitRow, PledgedStore } from "@/data/hwayang";
import licenses from "@/data/mock/LOCALDATA_072404_GJ.json";
import areas from "@/data/mock/TbgisTrdarRelm.json";
import sales from "@/data/mock/VwsmTrdarSelngQq.json";
import storeCounts from "@/data/mock/VwsmTrdarStorQq.json";
import crowd from "@/data/mock/citydata_ppltn.json";
import members from "@/data/mock/members.json";
import pilot from "@/data/mock/pilot.json";
import places from "@/data/mock/places.json";
import route from "@/data/mock/route.json";
import subway from "@/data/mock/tpssSubwayPassenger.json";
import { metersBetween } from "@/lib/engine";

// 인허가 좌표는 옛 베셀 타원체(5174), 상권 영역 좌표는 GRS80(5181)이라 변환식이 다릅니다.
const EPSG5174 =
  "+proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel +units=m +towgs84=-115.8,474.99,674.11,1.16,-2.31,-1.63,6.43";
const EPSG5181 = "+proj=tmerc +lat_0=38 +lon_0=127 +k=1 +x_0=200000 +y_0=500000 +ellps=GRS80 +units=m";

const RADIUS_M = 200;
const QUARTER = "20262";
const BASE_QUARTER = "20222";
const YAJANG_AREA = "3120053"; // 건대입구역 발달상권
const NAMED_FROM = 1.2e10; // 지도에 이름을 적는 상권의 밤 매출(원). 더 낮추면 종로와 강남의 이름표가 겹칩니다
const CALENDAR_THRESHOLD = 1.1;
const HANSIK = "CS100001";
const BAR = "CS100009";

/** 인허가 업태명 → 화면 이름, 상권분석서비스 업종 코드 */
const UPTAE: Record<string, [string, string]> = {
  한식: ["한식", HANSIK],
  "식육(숯불구이)": ["고기", HANSIK],
  "호프/통닭": ["호프", BAR],
  "정종/대포집/소주방": ["주점", BAR],
  분식: ["분식", "CS100008"],
  일식: ["일식", "CS100003"],
  중국식: ["중식", "CS100002"],
  경양식: ["양식", "CS100004"],
  "통닭(치킨)": ["치킨", "CS100007"],
};

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const satisfies readonly NightKey[];
const DAY_LABELS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

function toLatLng(from: string, x: string, y: string): LatLng | null {
  const px = parseFloat(x);
  const py = parseFloat(y);
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  const [lng, lat] = proj4(from, "WGS84", [px, py]);
  return { lat, lng };
}

function unwrap<Row>(body: { RESULT: { CODE: string; MESSAGE: string }; row: Row[] }): Row[] {
  if (body.RESULT.CODE !== "INFO-000") throw new Error(`열린데이터 오류: ${body.RESULT.MESSAGE}`);
  return body.row;
}

function readStores(center: LatLng): AlleyStore[] {
  const stores = new Map<string, AlleyStore>(); // 나눠 받으면 같은 행이 겹쳐 와 관리번호로 합칩니다.
  for (const row of unwrap(licenses.LOCALDATA_072404_GJ)) {
    if (row.TRDSTATEGBN !== "01") continue;
    const at = toLatLng(EPSG5174, row.X, row.Y);
    if (!at || metersBetween(center, at) > RADIUS_M) continue;
    const uptae = row.UPTAENM.trim();
    const [cat, industry] = UPTAE[uptae] ?? [uptae || "음식점", HANSIK];
    stores.set(row.MGTNO, { id: row.MGTNO, name: row.BPLCNM.trim(), cat, industry, isBar: industry === BAR, ...at });
  }
  return [...stores.values()];
}

/** 상권마다 외식 업종의 밤 9시~자정 매출과 점포 수를 더합니다. 첫 행이 우리 골목입니다. */
function readAreas(): NightArea[] {
  const amounts = new Map<string, number>();
  const counts = new Map<string, number>();
  const add = (totals: Map<string, number>, row: { TRDAR_CD: string; STDR_YYQU_CD: string }, value: number) => {
    const key = `${row.TRDAR_CD}/${row.STDR_YYQU_CD}`;
    totals.set(key, (totals.get(key) ?? 0) + value);
  };
  for (const row of unwrap(sales.VwsmTrdarSelngQq)) add(amounts, row, row.TMZON_21_24_SELNG_AMT);
  for (const row of unwrap(storeCounts.VwsmTrdarStorQq)) add(counts, row, row.SIMILR_INDUTY_STOR_CO);
  return unwrap(areas.TbgisTrdarRelm).flatMap((row, i): NightArea[] => {
    const at = toLatLng(EPSG5181, row.XCNTS_VALUE, row.YDNTS_VALUE);
    const [now, before] = [QUARTER, BASE_QUARTER].map((q) => amounts.get(`${row.TRDAR_CD}/${q}`));
    const [stores, storesBefore] = [QUARTER, BASE_QUARTER].map((q) => counts.get(`${row.TRDAR_CD}/${q}`));
    if (!at || !now || !before || !stores || !storesBefore) return [];
    const kind =
      i === 0 ? "mine" : row.TRDAR_CD === YAJANG_AREA ? "yajang" : row.TRDAR_SE_CD === "D" && now >= NAMED_FROM ? "hub" : "other";
    return [{ id: row.TRDAR_CD, name: row.TRDAR_CD_NM, kind, now, before, perStore: now / stores, perStoreBefore: before / storesBefore, ...at }];
  });
}

/** 직전 8주 같은 요일의 밤 9시~자정 승차 ÷ 전체 평균이 1.10 이상인 요일 */
function readNights(): AlleyData["nights"] {
  const byDay: number[][] = DAYS.map(() => []);
  for (const row of unwrap(subway.tpssSubwayPassenger)) {
    const d = row.CRTR_DD;
    const day = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T00:00:00Z`).getUTCDay();
    byDay[day].push(row.SBWY_PSNG_21 + row.SBWY_PSNG_22 + row.SBWY_PSNG_23);
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const all = mean(byDay.flat());
  return DAYS.map((key, i) => ({ key, label: DAY_LABELS[i], ratio: mean(byDay[i]) / all })).filter(
    (night) => night.ratio >= CALENDAR_THRESHOLD
  );
}

/** "23:30" 형식을 0시부터 센 분으로 */
function clockToMinutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

function readPledges(stores: AlleyStore[]): AlleyData["pledges"] {
  const result: AlleyData["pledges"] = {};
  for (const pledge of members.pledges) {
    const store = stores.find((s) => s.id === pledge.mgtno);
    const member = members.stores.find((m) => m.mgtno === pledge.mgtno);
    // 평소 자정 전에 닫는 가게만 셉니다.
    if (!store || !member || parseInt(member.usual_close, 10) >= 24) continue;
    const item: PledgedStore = {
      ...store,
      n: pledge.min_count,
      benefit: pledge.benefit,
      menu: member.menu,
      voucher: member.dalbit_voucher,
      lastOrder: clockToMinutes(member.last_order),
    };
    (result[pledge.night as NightKey] ??= []).push(item);
  }
  return result;
}

/** 시범이 끝난 밤들의 기록 (예시) */
export function loadPilot(): { planned: number; nights: PilotNight[]; visits: PilotVisitRow[]; visitsNights: number } {
  return { planned: pilot.planned, nights: pilot.nights as PilotNight[], visits: pilot.visits as PilotVisitRow[], visitsNights: pilot.visitsNights };
}

/** 목 응답을 화면이 쓰는 모양으로 바꿉니다. 실제 API로 바꿀 때는 위의 import만 호출로 바꾸면 됩니다. */
export function loadAlley(): AlleyData {
  const area = unwrap(areas.TbgisTrdarRelm)[0];
  const center = toLatLng(EPSG5181, area.XCNTS_VALUE, area.YDNTS_VALUE);
  if (!center) throw new Error("상권 중심 좌표가 없습니다");
  const stores = readStores(center);
  const memberIds = new Set(members.stores.map((m) => m.mgtno));
  const path = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const tickets: AlleyData["tickets"] = {};
  for (const row of unwrap(sales.VwsmTrdarSelngQq)) {
    if (row.TRDAR_CD === area.TRDAR_CD && row.STDR_YYQU_CD === QUARTER && row.TMZON_21_24_SELNG_CO > 0) {
      tickets[row.SVC_INDUTY_CD] = row.TMZON_21_24_SELNG_AMT / row.TMZON_21_24_SELNG_CO;
    }
  }
  const crowdRows = crowd["SeoulRtd.citydata_ppltn"];
  return {
    areas: readAreas(),
    crowdPlaces: crowdRows.flatMap((row) => {
      const place = places.find((p) => p.code === row.AREA_CD);
      return place ? [{ name: row.AREA_NM, level: row.AREA_CONGEST_LVL as CrowdLevel, lat: place.lat, lng: place.lng }] : [];
    }),
    center,
    yajang: path[0],
    route: path,
    routeMeters: route.properties.distance_m,
    stores,
    joinableIds: stores.filter((s) => !memberIds.has(s.id)).map((s) => s.id),
    pledges: readPledges(stores),
    nights: readNights(),
    tickets,
    crowd: crowdRows[0].AREA_CONGEST_LVL as CrowdLevel,
  };
}
