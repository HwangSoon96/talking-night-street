import type { IconName } from "@/app/_shared/ui";
import { josa, kindLabel, SHOP_NAMES } from "@/app/_shared/ui";
import type { IdleReason } from "./resolveGuestView";

export const DEFAULT_FROM = "Y01";
export const CROWDED_LEVELS: readonly string[] = ["보통", "혼잡"];
export const EXAMPLE_WISH = "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야";
export const ALTERNATIVE_ACTION = "show_alternative";

export const KIND_CHIPS: readonly { kind: string; label: string; icon: IconName }[] = [
  { kind: "any", label: "아무거나", icon: "아무거나" },
  { kind: "korean", label: "한식", icon: "한식" },
  { kind: "noodle", label: "국수", icon: "국수" },
  { kind: "snack", label: "분식", icon: "분식" },
  { kind: "cafe", label: "카페", icon: "카페" },
];

const COUNT_WORDS = ["영", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

export function countWord(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

export function kindWord(kind: string): string {
  const label = kindLabel(kind);
  return label === "카페" ? label : label === "국수" ? "국수집" : `${label}집`;
}

export function shopNameOf(shopId: string): string {
  return SHOP_NAMES[shopId]?.name ?? "이 가게";
}

export function wantedText(kind: string): string {
  const label = kindLabel(kind);
  return label === "카페" ? "카페 가고 싶어요" : `${label} 먹고 싶어요`;
}

export function isNearAlley(from: string): boolean {
  return from.toUpperCase().startsWith("Y");
}

export const RESTART_WISH = "다시 처음부터 찾을게요";

export function acceptKindWish(kind: string): string {
  return `${kindLabel(kind)}도 괜찮아요`;
}

export function ignoreTagWish(tag: string): string {
  return `${josa(tag, "은", "는")} 상관없어요`;
}

export const OTHER_HOUSES_TITLE = "다른 집도 볼까요?";
export const NO_OTHER_HOUSE_TITLE = "지금 갈 수 있는 다른 집이 없어요";
export const OTHER_HOUSES_LABEL = "다른 집 보기";
export const OTHER_HOUSES_NAME = "다른 집";

export const SHOP_UNAVAILABLE_COPY = {
  title: "고르신 가게는 지금 주문이 어려워요",
  body: "다른 가게를 골라 주세요.",
};

export const REASON_SHORT: Record<string, string> = {
  full: "만석",
  soldout: "재료 소진",
  closed: "영업 끝",
};

export const REASON_WORDS: Record<string, string> = {
  full: "만석이에요",
  soldout: "재료가 떨어졌어요",
  closed: "영업을 마쳤어요",
};

export type InfoCopy = { title: string; sub?: string; cardTitle: string; cardBody: string };

export const STOPPED_COPY: InfoCopy = {
  title: "오늘 밤 안내를\n멈췄어요",
  sub: "이웃 주민의 요청이 있었어요.",
  cardTitle: "새로 출발하지 말아 주세요",
  cardBody: "이미 가게에 계신 분은 그대로 계셔도 돼요. 돌아가시는 길은 조용히 부탁드려요.",
};

export const NONE_COPY: InfoCopy = {
  title: "아직 문을 연\n집이 없어요",
  sub: "간판이 켜지면 출발해 주세요.",
  cardTitle: "사장님들이 준비하고 있어요",
  cardBody: "문을 열면 이 화면에 간판이 바로 켜져요. 다시 열지 않으셔도 돼요.",
};

export const IDLE_COPY: Record<IdleReason, InfoCopy> = {
  deciding: {
    title: "이번 금요일 밤,\n함께 열지 정하고 있어요",
    cardTitle: "수요일 밤 9시에 정해져요",
    cardBody: "정해지면 여기서 어느 집이 여는지 볼 수 있어요. 지금은 하실 일이 없어요.",
  },
  before: {
    title: "아직 안내 전이에요",
    sub: "문을 연 집이 확인되면 여기서 안내해요.",
    cardTitle: "저녁 6시부터 안내해요",
    cardBody: "그때 주문할 수 있다고 확인된 집만 보여 드릴게요.",
  },
  ended: {
    title: "오늘 안내는\n끝났어요",
    cardTitle: "와 주셔서 고맙습니다",
    cardBody: "골목 안내는 밤 11시 30분까지예요. 돌아가시는 길은 조용히 부탁드려요.",
  },
  outside: {
    title: "지금은 안내\n시간이 아니에요",
    cardTitle: "안내는 저녁 6시부터 11시 30분 전까지예요",
    cardBody: "그 시간에 주문할 수 있는 집만 보여 드려요.",
  },
};
