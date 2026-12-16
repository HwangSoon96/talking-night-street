export type MoodKey = "soup" | "beer" | "quiet";
export type DropKey = "side20k" | "set199" | "drink";
export type MenuKey = "kimchi" | "jeyuk" | "dak";
export type CrowdLevel = "calm" | "normal" | "busy";

export interface StoreItem {
  id: string;
  name: string;
  cat: string;
  n: number;
  mood: MoodKey;
  menu: string;
  drop: string;
  left: number;
  voucher: boolean;
  lat: number;
  lng: number;
  address: string;
  kakaoPlaceQuery: string;
}

export interface SeoulSpikeHub {
  id: string;
  name: string;
  lat: number;
  lng: number;
  heightPx: number;
  salesLabel: string;
  type: "hot" | "yajang" | "alley";
  note: string;
}

export const MENUS: Record<MenuKey, string> = {
  kimchi: "얼큰 김치전골 · 왕계란말이 (2만 원대)",
  jeyuk: "불향 제육볶음 · 두부김치 (2만 원대)",
  dak: "국물 닭볶음탕 · 감자전 (2~3만 원대)",
};

export const MOODS: Record<MoodKey, string> = {
  soup: "🍲 국물·2차",
  beer: "🍺 호프·안주",
  quiet: "🤫 조용한 한잔",
};

export const DROPS: Record<
  DropKey,
  { label: string; short: string; guard: string }
> = {
  side20k: {
    label: "2만 원↑ 계란찜 무료 (선착순 10팀)",
    short: "2만 원↑ 계란찜 무료",
    guard: "최소 주문 2만 원으로 객단가 방어",
  },
  set199: {
    label: "22시 이후 2차 세트 19,900원",
    short: "야간 2차 세트 19,900원",
    guard: "마진율 60% 야간 전용 세트",
  },
  drink: {
    label: "음료 1잔 무료 (주류 제외)",
    short: "음료 1잔 무료",
    guard: "가벼운 첫 방문 유도",
  },
};

export const SEOUL_CENTER = { lat: 37.548, lng: 127.01 };
export const LOCAL_CENTER = { lat: 37.5441, lng: 127.0702 };
export const YAJANG_POS = { lat: 37.5416, lng: 127.0683 };
export const HWAYANG_CENTER = { lat: 37.5462, lng: 127.0714 };

/** 능동로13길 실제 도로 흐름을 따르는 도보 7분(약 580m) 경로 좌표 */
export const WALKING_ROUTE_PATH: Array<{ lat: number; lng: number }> = [
  { lat: 37.5416, lng: 127.0683 }, // 건대 달빛야장 (아차산로31길 일대)
  { lat: 37.5421, lng: 127.0694 }, // 동일로24길 방면 진입
  { lat: 37.5429, lng: 127.0702 }, // 능동로13길 초입 (건리단길)
  { lat: 37.5441, lng: 127.0707 }, // 능동로13길 54 일대
  { lat: 37.5452, lng: 127.0711 }, // 화양사거리 남측 진입
  { lat: 37.5460, lng: 127.0714 }, // 화양사거리 골목 중심
];

export const SEOUL_SPIKES: SeoulSpikeHub[] = [
  {
    id: "gangnam",
    name: "강남역·논현",
    lat: 37.4981,
    lng: 127.0276,
    heightPx: 112,
    salesLabel: "야간 매출 최상 (18.4억)",
    type: "hot",
    note: "이미 밤 12시까지 활발한 발달상권",
  },
  {
    id: "hongdae",
    name: "홍대·연남",
    lat: 37.5563,
    lng: 126.9236,
    heightPx: 100,
    salesLabel: "야간 유동 최상 (14.2억)",
    type: "hot",
    note: "청년 야간 유동이 밀집한 상권",
  },
  {
    id: "euljiro",
    name: "을지로·명동",
    lat: 37.566,
    lng: 126.991,
    heightPx: 78,
    salesLabel: "저녁~심야 강세 (9.8억)",
    type: "hot",
    note: "직장인 2차·노포 야간 수요",
  },
  {
    id: "itaewon",
    name: "이태원·해방촌",
    lat: 37.5345,
    lng: 126.9946,
    heightPx: 66,
    salesLabel: "주말 심야 특화 (7.6억)",
    type: "hot",
    note: "금·토 밤 11시 이후 피크",
  },
  {
    id: "seongsu",
    name: "성수·서울숲",
    lat: 37.5445,
    lng: 127.0557,
    heightPx: 84,
    salesLabel: "저녁 급성장 (11.1억)",
    type: "hot",
    note: "야간 체류 전환 확대 중",
  },
  {
    id: "jamsil",
    name: "잠실·방이",
    lat: 37.5133,
    lng: 127.1058,
    heightPx: 80,
    salesLabel: "먹자골목 강세 (10.5억)",
    type: "hot",
    note: "야간 외식 밀집 구역",
  },
  {
    id: "konkuk",
    name: "건대 달빛야장",
    lat: YAJANG_POS.lat,
    lng: YAJANG_POS.lng,
    heightPx: 98,
    salesLabel: "야장 혼잡 · 밤 유동 1.25배",
    type: "yajang",
    note: "밤 8~10시 혼잡·대기 발생! 바로 옆 골목으로 넘길 수요 집중",
  },
  {
    id: "hwayang",
    name: "화양사거리 골목",
    lat: HWAYANG_CENTER.lat,
    lng: HWAYANG_CENTER.lng,
    heightPx: 22,
    salesLabel: "밤 21~24시 4.95억 (−37%)",
    type: "alley",
    note: "건대 야장에서 능동로13길 따라 도보 7분(580m). 밤 10시면 꺼지는 골목",
  },
];

export const NEIGHBOR_STORES: StoreItem[] = [
  {
    id: "a",
    name: "화양 국밥집 ①",
    cat: "한식",
    n: 2,
    mood: "soup",
    menu: "소머리국밥 · 수육 소 (1~2만 원대)",
    drop: "2만 원↑ 수육 맛보기 (선착순 8팀)",
    left: 6,
    voucher: true,
    lat: 37.5466,
    lng: 127.0718,
    address: "서울 광진구 화양동 능동로13길 인근",
    kakaoPlaceQuery: "광진구 화양사거리 국밥",
  },
  {
    id: "b",
    name: "능동 생맥주 호프 ①",
    cat: "호프",
    n: 3,
    mood: "beer",
    menu: "살얼음 생맥주 · 먹태 (1~2만 원대)",
    drop: "22시 이후 감자튀김 1접시 무료",
    left: 7,
    voucher: true,
    lat: 37.5459,
    lng: 127.0721,
    address: "서울 광진구 화양동 능동로13길 인근",
    kakaoPlaceQuery: "광진구 화양사거리 호프",
  },
  {
    id: "c",
    name: "골목 심야주점 ①",
    cat: "주점",
    n: 3,
    mood: "quiet",
    menu: "하이볼 · 명란구이 (2만 원대)",
    drop: "하이볼 2잔 주문 시 웰컴 안주",
    left: 5,
    voucher: false,
    lat: 37.5451,
    lng: 127.0715,
    address: "서울 광진구 화양동 능동로13길 54 인근",
    kakaoPlaceQuery: "광진구 화양동 심야주점",
  },
  {
    id: "d",
    name: "화양 포차 한식 ②",
    cat: "한식",
    n: 4,
    mood: "soup",
    menu: "어묵탕 · 해물파전 (2만 원대)",
    drop: "2만 원↑ 음료 1잔 무료",
    left: 9,
    voucher: true,
    lat: 37.5468,
    lng: 127.0706,
    address: "서울 광진구 화양동 화양사거리 인근",
    kakaoPlaceQuery: "광진구 화양사거리 포차",
  },
  {
    id: "e",
    name: "연탄 고깃집 ①",
    cat: "고기",
    n: 8,
    mood: "soup",
    menu: "삼겹살 · 된장찌개 (3만 원대)",
    drop: "된장술밥 서비스",
    left: 10,
    voucher: true,
    lat: 37.5472,
    lng: 127.0722,
    address: "서울 광진구 화양동 화양사거리 북측",
    kakaoPlaceQuery: "광진구 화양사거리 고깃집",
  },
];

export const AVG_TICKET_KRW = 67000;
export const DEFAULT_WAGE_KRW = 10700;
export const DEFAULT_FOOD_COST_RATIO = 0.407;
