/** 실시간 도시데이터 AREA_CONGEST_LVL의 값 */
export const CROWD_LEVELS = ["여유", "보통", "약간 붐빔", "붐빔"] as const;
export type CrowdLevel = (typeof CROWD_LEVELS)[number];
export type NightKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export type BenefitKey = "side" | "set" | "drink" | "none";

export interface LatLng {
  lat: number;
  lng: number;
}

/** 인허가 정보에서 온 가게 */
export interface AlleyStore extends LatLng {
  /** 관리번호(MGTNO) */
  id: string;
  name: string;
  cat: string;
  /** 상권분석서비스 업종 코드 */
  industry: string;
  isBar: boolean;
}

/** 조건을 건 가게 */
export interface PledgedStore extends AlleyStore {
  /** n곳 이상 함께 열면 연다 (자기 가게 포함) */
  n: number;
  menu: string;
  benefit: string;
  voucher: boolean;
  /** 자정 열 때 마지막 주문 시각 (0시부터 센 분, 23:30은 1410) */
  lastOrder: number;
}

/** 손님 화면 주소의 ?from= 값 */
export type FromKey = "yajang" | "link" | "direct";
export const FROM_KEYS: FromKey[] = ["yajang", "link", "direct"];
export const FROM_LABEL: Record<FromKey, string> = {
  yajang: "야장 안내 QR",
  link: "공유 링크",
  direct: "직접 들어옴",
};

/** 한 브라우저의 한 출발지 기록. 이름, 연락처, 위치는 담지 않습니다. */
export interface Visit {
  viewed: boolean;
  directions: boolean;
  arrived: boolean;
  answer: "yes" | "no" | "unsure" | null;
  /** 도착하기 전 마지막으로 안내를 본 때 (밀리초). 옛 기록에는 없습니다. */
  viewedAt?: number;
  /** 직원이 확인한 때 (밀리초) */
  arrivedAt?: number;
}

/** 출발지별 예시 집계 */
export interface PilotVisitRow {
  from: FromKey;
  seen: number;
  directions: number;
  arrived: number;
  answered: number;
  wouldNot: number;
  wouldYes: number;
  unsure: number;
}

/** 상권별 외식 밤 9시~자정 매출 */
export interface NightArea extends LatLng {
  id: string;
  name: string;
  kind: "mine" | "yajang" | "hub" | "other";
  /** 2026년 2분기 매출(원) */
  now: number;
  /** 2022년 2분기 매출(원) */
  before: number;
  /** 외식 점포 한 곳당 매출(원). 상권 크기가 달라 지도에서는 이 값으로 비교합니다 */
  perStore: number;
  perStoreBefore: number;
}

export interface CrowdPlace extends LatLng {
  name: string;
  level: CrowdLevel;
}

/** 끝난 약속 밤 하나의 기록. 가게별 매출은 담지 않습니다. */
export interface PilotNight {
  round: number;
  night: NightKey;
  /** 조건을 건 가게 */
  pledged: number;
  /** 함께 열기로 정해진 가게 (0이면 무산) */
  confirmed: number;
  /** 실제로 연 가게 */
  opened: number;
  /** 다음 날 결과를 적은 가게 */
  reported: number;
  /** 그중 더 연 인건비를 넘긴 가게 */
  covered: number;
}

export interface AlleyData {
  areas: NightArea[];
  crowdPlaces: CrowdPlace[];
  center: LatLng;
  yajang: LatLng;
  route: LatLng[];
  routeMeters: number;
  stores: AlleyStore[];
  /** 사장님이 "우리 가게"로 고를 수 있는 곳 */
  joinableIds: string[];
  pledges: Partial<Record<NightKey, PledgedStore[]>>;
  nights: Array<{ key: NightKey; label: string; ratio: number }>;
  /** 업종 코드별 밤 9시~자정 결제 1건 금액 */
  tickets: Record<string, number>;
  crowd: CrowdLevel;
}

/** 휴대폰에서 서울 지도를 볼 때의 범위 (종로에서 잠실) */
export const CITY_CORE: LatLng[] = [
  { lat: 37.5675, lng: 126.991 },
  { lat: 37.5133, lng: 127.1058 },
];

export const BENEFITS: Record<BenefitKey, string> = {
  side: "2만 원 이상 주문하면 계란찜 무료",
  set: "밤 10시 이후 세트 19,900원",
  drink: "음료 1잔 무료 (주류 제외)",
  none: "",
};

export const DEFAULT_WAGE_KRW = 10700;
export const DEFAULT_FOOD_COST_RATIO = 0.407;
