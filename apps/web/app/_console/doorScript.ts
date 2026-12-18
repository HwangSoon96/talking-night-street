import type { Phase } from "@/app/_shared/api/types";
import { GUEST_FROM } from "./JoinQr";

export type Visitor = "guest" | "owner" | "office";
export type Choice = Visitor | "who";

export type AlleyLine = { title: string; sub?: string; question?: string };

export const GREETING: AlleyLine = {
  title: "안녕하세요,\n저 화양사거리 골목이에요",
  sub: "지금 네 집이 불을 켜 두었어요.",
  question: "오늘은 어떻게 오셨어요?",
};

export const FIRST_CHOICES: readonly Choice[] = ["guest", "owner", "office", "who"];
export const AGAIN_CHOICES: readonly Choice[] = ["guest", "owner", "office"];

export const CHOICE_WORDS: Record<Choice, string> = {
  guest: "2차 갈 데 찾고 있어요",
  owner: "저 여기서 가게 해요",
  office: "상인회에서 왔어요",
  who: "골목이 말을 해요?",
};

export const THINKING_WORDS: Record<Choice, string> = {
  guest: "불 켜진 집을 보고 있어요",
  owner: "지난 기록을 보고 있어요",
  office: "골목 기록을 모으고 있어요",
  who: "뭐라고 할지 생각하고 있어요",
};

export const VISITOR_HREF: Record<Visitor, string> = {
  guest: `/guest?from=${GUEST_FROM}`,
  owner: "/owner",
  office: "/office",
};

const PHASE_OF_NEW_SPACE: Phase = "collecting";

const GUEST_REPLY: Record<Phase, AlleyLine> = {
  collecting: { title: "아직 안내 전이에요", sub: "문을 열었다고 확인된 집만 알려 드릴게요." },
  confirmed: { title: "아직 안내 전이에요", sub: "문을 열었다고 확인된 집만 알려 드릴게요." },
  operating: { title: "지금 주문할 수 있는\n집을 보여 드릴게요", sub: "같이 골라 봐요." },
  finished: { title: "오늘 밤 안내는\n끝났어요", sub: "다음 밤에 문 연 집을 알려 드릴게요." },
};

const OWNER_TOPIC: Record<Phase, string> = {
  collecting: "이번 금요일 이야기부터 할게요.",
  confirmed: "함께 열기로 한 밤 이야기부터 할게요.",
  operating: "오늘 밤 가게 이야기부터 할게요.",
  finished: "어젯밤 이야기부터 할게요.",
};

export function replyFor(choice: Choice, phase: Phase | undefined): AlleyLine {
  const now = phase ?? PHASE_OF_NEW_SPACE;
  if (choice === "guest") return GUEST_REPLY[now];
  if (choice === "owner") return { title: "사장님이셨군요,\n반가워요", sub: OWNER_TOPIC[now] };
  if (choice === "office") {
    return {
      title: "수고 많으세요,\n모아 둔 기록이 있어요",
      sub: "누가 열기로 했는지부터 보여 드릴게요.",
    };
  }
  return {
    title: "네, 네 집 사장님이\n알려 준 것만 말해요",
    sub: "문을 열면 사장님이 직접 눌러서 알려 주세요. 저는 그걸 모아 전해 드려요.",
    question: "그럼, 어떻게 오셨어요?",
  };
}

export const THINKING_MS = 1500;
const MS_PER_WORD = 70;
const SETTLE_MS = 1300;
const CALM_READ_MS = 1800;

export function wordsOf(text: string | undefined): string[] {
  return text ? text.split(/\s+/).filter(Boolean) : [];
}

export function readingMs(line: AlleyLine, calm: boolean): number {
  if (calm) return CALM_READ_MS;
  const count = wordsOf(line.title).length + wordsOf(line.sub).length;
  return count * MS_PER_WORD + SETTLE_MS;
}

export const DOOR_NOW = "2026-12-18T14:00:00Z";
