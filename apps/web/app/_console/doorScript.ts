import type { Phase, Snapshot } from "@/app/_shared/api/types";
import { GUEST_FROM } from "./JoinQr";
import { CROWD_BUSY } from "./phase";

export type Visitor = "guest" | "owner" | "office" | "together" | "records";
export type Choice = Visitor | "who";

export type AlleyLine = { title: string; sub?: string; question?: string };

export type Night = Pick<
  Snapshot,
  "phase" | "confirmed_ids" | "stopped" | "rainy" | "crowd_level" | "shops"
>;

const COUNT_WORDS: Record<number, string> = { 1: "한", 2: "두", 3: "세", 4: "네" };

const countWord = (count: number) => COUNT_WORDS[count] ?? String(count);

export function litShopIds(night: Night | undefined): string[] {
  return (night?.shops ?? []).filter((shop) => shop.state === "open").map((shop) => shop.id);
}

function operatingNews(night: Night): string {
  const lit = litShopIds(night).length;
  const signs =
    lit === 0 ? "지금 불을 켠 집이 없어요." : `지금 ${countWord(lit)} 집이 불을 켜 두었어요.`;
  return night.crowd_level === CROWD_BUSY ? `야장 쪽에 사람이 많아요. ${signs}` : signs;
}

function newsOf(night: Night | undefined): string {
  if (night?.stopped) return "이웃 주민의 요청으로 안내를 멈췄어요.";
  if (!night || night.phase === "collecting") return "이번 금요일에 함께 열 집을 모으고 있어요.";
  if (night.phase === "finished") return "오늘 밤 안내는 끝났어요.";
  if (night.phase === "operating") return operatingNews(night);
  const together = night.confirmed_ids.length;
  return together === 0
    ? "이번 금요일에는 함께 열 집이 모이지 않았어요."
    : `${countWord(together)} 집이 함께 열기로 했어요.`;
}

export function greetingFor(night: Night | undefined): AlleyLine {
  return {
    title: "안녕하세요,\n저 화양사거리 골목이에요",
    sub: newsOf(night),
    question: "오늘은 어떻게 오셨어요?",
  };
}

const ONE_SCREEN_VISITORS: readonly Visitor[] = ["guest", "owner", "office"];
const SIDE_BY_SIDE_VISITORS: readonly Visitor[] = ["together", "records"];
const QUIET_CHOICES: ReadonlySet<Choice> = new Set(["records", "who"]);

export function choicesFor(sideBySide: boolean, askedWho: boolean): readonly Choice[] {
  const visitors = sideBySide ? SIDE_BY_SIDE_VISITORS : ONE_SCREEN_VISITORS;
  return askedWho ? visitors : [...visitors, "who"];
}

export function isQuietChoice(choice: Choice): boolean {
  return QUIET_CHOICES.has(choice);
}

export const CHOICE_WORDS: Record<Choice, string> = {
  guest: "2차 갈 데 찾고 있어요",
  owner: "저 여기서 가게 해요",
  office: "상인회에서 왔어요",
  together: "오늘 밤 골목을 보여 주세요",
  records: "상인회 기록만 볼게요",
  who: "골목이 말을 해요?",
};

export const THINKING_WORDS: Record<Choice, string> = {
  guest: "불 켜진 집을 보고 있어요",
  owner: "지난 기록을 보고 있어요",
  office: "골목 기록을 모으고 있어요",
  together: "사장님과 손님 화면을 켜고 있어요",
  records: "골목 기록을 모으고 있어요",
  who: "뭐라고 할지 생각하고 있어요",
};

export const VISITOR_HREF: Record<Visitor, string> = {
  guest: `/guest?from=${GUEST_FROM}`,
  owner: "/owner",
  office: "/office",
  together: "/?view=together",
  records: "/office",
};

const PHASE_OF_NEW_SPACE: Phase = "collecting";

const GUEST_REPLY: Record<Phase, AlleyLine> = {
  collecting: { title: "아직 안내 전이에요", sub: "문을 열었다고 확인된 집만 알려 드릴게요." },
  confirmed: { title: "아직 안내 전이에요", sub: "문을 열었다고 확인된 집만 알려 드릴게요." },
  operating: { title: "지금 주문할 수 있는\n집을 보여 드릴게요", sub: "같이 골라 봐요." },
  finished: { title: "오늘 밤 안내는\n끝났어요", sub: "다음 밤에 문 연 집을 알려 드릴게요." },
};

const GUEST_REPLY_STOPPED: AlleyLine = {
  title: "오늘 밤 안내를 멈췄어요",
  sub: "이웃 주민의 요청이 있었어요.",
};

const OWNER_TOPIC: Record<Phase, string> = {
  collecting: "이번 금요일 이야기부터 할게요.",
  confirmed: "함께 열기로 한 밤 이야기부터 할게요.",
  operating: "오늘 밤 가게 이야기부터 할게요.",
  finished: "어젯밤 이야기부터 할게요.",
};

export function replyFor(choice: Choice, phase: Phase | undefined, stopped = false): AlleyLine {
  const now = phase ?? PHASE_OF_NEW_SPACE;
  if (choice === "guest") return stopped ? GUEST_REPLY_STOPPED : GUEST_REPLY[now];
  if (choice === "owner") return { title: "사장님이셨군요,\n반가워요", sub: OWNER_TOPIC[now] };
  if (choice === "together") {
    return {
      title: "네, 오늘 밤을\n같이 봐요",
      sub: "사장님과 손님 화면을 나란히 보여 드릴게요.",
    };
  }
  if (choice === "office" || choice === "records") {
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

export const THINKING_MS = 700;
const MS_PER_WORD = 70;
const SETTLE_MS = 600;
const WORDS_OF_PAUSE = 6;
const CALM_READ_MS = 1200;

export function wordsOf(text: string | undefined): string[] {
  return text ? text.split(/\s+/).filter(Boolean) : [];
}

export function readingMs(line: AlleyLine, calm: boolean): number {
  if (calm) return CALM_READ_MS;
  const count = wordsOf(line.title).length + wordsOf(line.sub).length + WORDS_OF_PAUSE;
  return count * MS_PER_WORD + SETTLE_MS;
}

export const NEW_SPACE_NOW = "2026-12-22T22:31:00+09:00";
