import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOwner } from "@/app/_shared/api/queries";
import { BASE, envelope } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import { server } from "@/mocks/node";
import { AskAlley } from "./AskAlley";
import { KILLER_QUESTION } from "./suggestions";

function Harness(props: {
  onApplyPledge?: (s: { need?: number; staff?: number }) => void;
  onMarkFull?: () => void;
}) {
  const owner = useOwner();
  if (!owner.data) return <p>불러오는 중</p>;
  return <AskAlley owner={owner.data.data} {...props} />;
}

async function openAsk(overrides: Parameters<typeof Harness>[0] = {}) {
  await signInAs("owner", "N");
  const view = renderApp(<Harness {...overrides} />);
  const trigger = await screen.findByRole("button", { name: "골목에게 묻기" });
  await view.user.click(trigger);
  return { ...view, trigger };
}

function chatReturns(reply: {
  text: string;
  actions: string[];
  extracted_intent?: object;
  suggestions?: string[];
  sections?: { title: string; lines: string[] }[];
}) {
  server.use(
    http.post(
      `${BASE}/agent/chat`,
      () =>
        HttpResponse.json(envelope({ facts: [], extracted_intent: {}, fallback: false, ...reply })),
      { once: true },
    ),
  );
}

describe("AskAlley", () => {
  beforeEach(() => vi.useRealTimers());

  it("열면 첫 물음과 추천 질문 세 개, 킬러 질문이 첫 번째", async () => {
    await openAsk();
    const dialog = await screen.findByRole("dialog");
    const chips = within(dialog)
      .getAllByRole("button", { name: /\?|요$/ })
      .filter((b) => b.dataset.suggestion);
    expect(chips).toHaveLength(3);
    expect(chips[0]).toHaveTextContent(KILLER_QUESTION);
  });

  it("처음 열면 도와주는 일과 답하지 못하는 일을 알려 준다", async () => {
    await openAsk();
    const guide = await screen.findByRole("region", { name: "이런 걸 도와드려요" });
    expect(guide).toHaveTextContent("우리 가게 분석");
    expect(guide).toHaveTextContent("조건 비교");
    expect(guide).toHaveTextContent("다른 가게의 조건과 매출");
  });

  it("답이 건넨 다음 질문을 먼저 보이고, 이미 물은 말은 뺀다", async () => {
    const { user } = await openAsk();
    chatReturns({
      text: "모르는이야기예요",
      actions: [],
      suggestions: ["비용은 어떻게 계산했어요?", "축구 결과 알려 줘"],
    });
    await user.type(await screen.findByRole("textbox"), "축구 결과 알려 줘");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    await screen.findByText("모르는이야기예요");
    const chips = screen.getAllByRole("button").filter((button) => button.dataset.suggestion);
    expect(chips[0]).toHaveTextContent("비용은 어떻게 계산했어요?");
    expect(chips).toHaveLength(3);
    expect(chips.map((chip) => chip.textContent)).not.toContain("축구 결과 알려 줘");
  });

  it("분석 답은 상황과 할 일을 나눠 보이고, 권한 조건을 눌러 계산해 볼 수 있다", async () => {
    const onApplyPledge = vi.fn<(s: { need?: number; staff?: number }) => void>();
    const { user } = await openAsk({ onApplyPledge });
    chatReturns({
      text: "권해요",
      actions: ["apply_pledge"],
      extracted_intent: { need: 3, staff: 1 },
      sections: [
        { title: "지금 상황", lines: ["4팀을 돌려보내셨어요."] },
        { title: "이렇게 해 보세요", lines: ["3곳으로 낮추세요."] },
      ],
    });
    await user.click(await screen.findByRole("button", { name: "우리 가게 상황을 분석해 주세요" }));
    expect(await screen.findByRole("heading", { name: "지금 상황" })).toBeInTheDocument();
    expect(screen.getByText("3곳으로 낮추세요.")).toBeInTheDocument();
    expect(screen.getByText("우리 가게 말고 3곳 이상")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "네, 계산해 볼게요" }));
    expect(onApplyPledge).toHaveBeenCalledExactlyOnceWith({ need: 3, staff: 1 });
  });

  it("복합 질문: 확인 전에는 onApplyPledge가 불리지 않고, 확인하면 {need:3, staff:1}로 불리고 닫힌다 (C-02)", async () => {
    const onApplyPledge = vi.fn<(s: { need?: number; staff?: number }) => void>();
    const { user, trigger } = await openAsk({ onApplyPledge });
    chatReturns({
      text: "후보일이에요",
      actions: ["apply_pledge"],
      extracted_intent: { need: 3, staff: 1 },
    });
    await user.click(await screen.findByRole("button", { name: KILLER_QUESTION }));
    expect(screen.getByText(KILLER_QUESTION, { selector: "p" })).toBeInTheDocument();
    const confirm = await screen.findByRole("button", { name: "맞아요, 계산해 볼게요" });
    expect(onApplyPledge).not.toHaveBeenCalled();
    expect(screen.getByText("함께 열 곳")).toBeInTheDocument();
    await user.click(confirm);
    expect(onApplyPledge).toHaveBeenCalledExactlyOnceWith({ need: 3, staff: 1 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("아니에요를 누르면 확인 버튼이 사라지고 onApplyPledge는 불리지 않는다", async () => {
    const onApplyPledge = vi.fn<(s: { need?: number; staff?: number }) => void>();
    const { user } = await openAsk({ onApplyPledge });
    chatReturns({
      text: "후보일이에요",
      actions: ["apply_pledge"],
      extracted_intent: { need: 3, staff: 1 },
    });
    await user.click(await screen.findByRole("button", { name: KILLER_QUESTION }));
    await user.click(await screen.findByRole("button", { name: "아니에요" }));
    expect(screen.getByText("그대로 두었어요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "맞아요, 계산해 볼게요" })).not.toBeInTheDocument();
    expect(onApplyPledge).not.toHaveBeenCalled();
  });

  it("근거 펼치기에 사람 말로 된 fact만 보인다", async () => {
    const { user } = await openAsk();
    await user.click(await screen.findByRole("button", { name: KILLER_QUESTION }));
    await user.click(await screen.findByText("근거 보기"));
    expect(await screen.findByText("손익 기준은 약 3만 6천 원이에요")).toBeInTheDocument();
    expect(screen.queryByText(/break_even/)).not.toBeInTheDocument();
  });

  it("대신 눌러 주지 않는다: 만석이에요 버튼을 건네고 누르면 onMarkFull", async () => {
    const onMarkFull = vi.fn<() => void>();
    const { user } = await openAsk({ onMarkFull });
    chatReturns({ text: "만석으로 바꿀까요?", actions: ["mark_full"] });
    await user.type(await screen.findByRole("textbox"), "자리가 다 찼어요");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    const full = await screen.findByRole("button", { name: "만석이에요" });
    expect(onMarkFull).not.toHaveBeenCalled();
    await user.click(full);
    expect(onMarkFull).toHaveBeenCalledOnce();
  });

  it("실패하면 입력을 지우지 않고 다시 묻기로 같은 말을 보낸다", async () => {
    const { user } = await openAsk();
    server.use(
      http.post(
        `${BASE}/agent/chat`,
        () => HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
        { once: true },
      ),
    );
    await user.type(await screen.findByRole("textbox"), "왜 금요일이에요?");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    const retry = await screen.findByRole("button", { name: "다시 묻기" });
    expect(screen.getAllByText("왜 금요일이에요?").length).toBeGreaterThan(0);
    await user.click(retry);
    expect(await screen.findByText(/후보일이에요/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다시 묻기" })).not.toBeInTheDocument();
  });

  it("빈 말은 보내지 못하고 300자까지만 받는다", async () => {
    const { user } = await openAsk();
    const box = await screen.findByRole("textbox");
    expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
    expect(box).toHaveAttribute("maxlength", "300");
    await user.type(box, "   ");
    expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
  });

  it("한글 조합 중 Enter는 보내지 않고, 조합이 끝난 Enter는 보낸다", async () => {
    const { user } = await openAsk();
    const box = await screen.findByRole("textbox");
    await user.type(box, "왜 금요일이에요?");
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText(/후보일이에요/)).not.toBeInTheDocument();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByText(/후보일이에요/)).toBeInTheDocument();
  });

  it("기다리는 동안 분석 중이에요가 role=status로 보인다", async () => {
    const { user } = await openAsk();
    server.use(
      http.post(
        `${BASE}/agent/chat`,
        async () => {
          await new Promise((r) => setTimeout(r, 50));
          return HttpResponse.json(
            envelope({ text: "답", facts: [], actions: [], extracted_intent: {}, fallback: true }),
          );
        },
        { once: true },
      ),
    );
    await user.type(await screen.findByRole("textbox"), "안녕");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    expect(await screen.findByRole("status")).toHaveTextContent("분석 중이에요");
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.getByText("답")).toBeInTheDocument();
    expect(screen.queryByText(/정해 둔 문장/)).not.toBeInTheDocument();
  });

  it("닫았다 열어도 대화 기록이 남는다", async () => {
    const { user } = await openAsk();
    await user.click(await screen.findByRole("button", { name: "왜 금요일이에요?" }));
    await screen.findByText(/후보일이에요/);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "골목에게 묻기" }));
    const log = await screen.findByRole("log");
    expect(within(log).getByText(/후보일이에요/)).toBeInTheDocument();
  });

  it("알아듣지 못한 조건 범위는 카드를 보이지 않는다", async () => {
    const { user } = await openAsk();
    server.use(
      http.post(
        `${BASE}/agent/chat`,
        () =>
          HttpResponse.json(
            envelope({
              text: "조건이에요",
              facts: [],
              actions: ["apply_pledge"],
              extracted_intent: { need: 9, staff: 8 },
              fallback: false,
            }),
          ),
        { once: true },
      ),
    );
    await user.type(await screen.findByRole("textbox"), "아무 말");
    await user.click(screen.getByRole("button", { name: "보내기" }));
    await screen.findByText("조건이에요");
    expect(screen.queryByRole("button", { name: "맞아요, 계산해 볼게요" })).not.toBeInTheDocument();
  });

  it("서버가 사장님 말 응답의 행동을 비워 주면 계산이나 만석 버튼을 보이지 않는다", async () => {
    const { user } = await openAsk({
      onApplyPledge: vi.fn<(s: { need?: number; staff?: number }) => void>(),
      onMarkFull: vi.fn<() => void>(),
    });
    chatReturns({ text: "조건이에요", actions: [], extracted_intent: { need: 3, staff: 1 } });
    await user.click(await screen.findByRole("button", { name: KILLER_QUESTION }));
    await screen.findByText("조건이에요");
    expect(screen.queryByRole("button", { name: "맞아요, 계산해 볼게요" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "만석이에요" })).not.toBeInTheDocument();
  });
});
