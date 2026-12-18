import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { useOwner } from "@/app/_shared/api/queries";
import { drivePledge } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { renderApp, signInAs } from "@/tests/render";
import type { PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { PledgeFlow } from "./PledgeFlow";

const API = "http://localhost:8000/api";

function Host({ onAsk }: { onAsk?: (question: string) => void }) {
  const [suggestion, setSuggestion] = useState<PledgeSuggestion | undefined>();
  const owner = useOwner();
  if (!owner.data) return <p>불러오는 중</p>;
  return (
    <>
      <button type="button" onClick={() => setSuggestion({ need: 2, staff: 2 })}>
        제안 넣기
      </button>
      <PledgeFlow
        owner={owner.data.data}
        now={owner.data.now}
        suggestion={suggestion}
        failing={owner.isError}
        onAsk={onAsk}
      />
    </>
  );
}

type Written = { path: string; body: unknown };

function watchWrites(): Written[] {
  const writes: Written[] = [];
  server.events.on("request:start", ({ request }) => {
    if (request.method !== "POST") return;
    const path = new URL(request.url).pathname.replace("/api", "");
    void request
      .clone()
      .json()
      .then((body) => writes.push({ path, body }))
      .catch(() => writes.push({ path, body: null }));
  });
  return writes;
}

async function openCalculation(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "네, 계산해 주세요" }));
  await waitForConditions();
}

async function waitForConditions() {
  await screen.findByRole("heading", { name: /지난번 조건으로\s*계산했어요/ });
}

async function confirmSave(user: ReturnType<typeof renderApp>["user"]) {
  await user.click(await screen.findByRole("button", { name: "저장할게요" }));
}

async function setup() {
  await signInAs("owner", "H");
  return renderApp(<Host />);
}

describe("첫마디", () => {
  it("지난 금요일 결과로 말을 걸고 근거를 펼쳐 볼 수 있다", async () => {
    await setup();
    expect(
      await screen.findByRole("heading", { name: /지난 금요일 밤에\s*4팀을 돌려보내셨어요/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "네, 계산해 주세요" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "쉴게요" })).toBeInTheDocument();
    const details = screen.getByText("왜 이번 금요일이에요?").closest("details");
    expect(details).not.toBeNull();
    const inside = within(details as HTMLElement);
    expect(inside.getByText("평소의 1.25배")).toBeInTheDocument();
    expect(inside.getByText("골목에서 한식을 못 찾은 손님")).toBeInTheDocument();
    expect(inside.getByText("2팀")).toBeInTheDocument();
    expect(inside.getByText(/저장된 자료/)).toBeInTheDocument();
    expect(inside.getByText(/서울 열린데이터/)).toBeInTheDocument();
    expect(inside.getByText(/11월 29일/)).toBeInTheDocument();
  });

  it("무엇을 물을 수 있는지 알려 주고, 누르면 그 말을 바로 묻는다", async () => {
    const asked = vi.fn<(question: string) => void>();
    await signInAs("owner", "H");
    const { user } = renderApp(<Host onAsk={asked} />);
    const card = await screen.findByRole("region", { name: "골목에게 물어보세요" });
    expect(within(card).getAllByRole("button")).toHaveLength(3);
    expect(card).toHaveTextContent("세금, 배달은 답하지 못해요");
    await user.click(within(card).getByRole("button", { name: /직원 수별로 비용을 비교/ }));
    expect(asked).toHaveBeenCalledExactlyOnceWith("직원 수별로 비용을 비교해 주세요");
  });

  it("골목의 추천을 누르면 그 조건으로 계산만 하고 저장하지 않는다", async () => {
    const writes = watchWrites();
    const { user } = await setup();
    const card = await screen.findByRole("region", { name: "골목의 추천" });
    expect(card).toHaveTextContent("여는 조건을 3집으로 낮춰 보세요");
    expect(card).toHaveTextContent("아직 확정은 아니에요");
    await user.click(within(card).getByRole("button", { name: "3집으로 계산해 보기" }));
    expect(await screen.findByRole("button", { name: "3집 이상이면 열게요" })).toBeEnabled();
    await waitForConditions();
    expect(writes.some((write) => write.path === "/pledge")).toBe(false);
  });

  it("쉴게요를 누르면 쉬는 것으로 두고 다시 생각해 볼 수 있다", async () => {
    const { user } = await setup();
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    expect(await screen.findByRole("heading", { name: /쉬어 가요/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 생각해 볼게요" }));
    expect(await screen.findByRole("button", { name: "네, 계산해 주세요" })).toBeInTheDocument();
  });

  it("쉴게요를 서버에 전하고 다시 열어도 쉬는 화면을 보인다", async () => {
    const writes = watchWrites();
    const { user, unmount } = await setup();
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    await screen.findByRole("heading", { name: /쉬어 가요/ });
    await waitFor(() => expect(writes.some((write) => write.path === "/pledge/rest")).toBe(true));
    unmount();
    renderApp(<Host />);
    expect(await screen.findByRole("heading", { name: /쉬어 가요/ })).toBeInTheDocument();
  });

  it("쉰다고 전하지 못하면 쉬는 화면으로 넘어가지 않고 다시 보낼 수 있다", async () => {
    server.use(http.post(`${API}/pledge/rest`, () => HttpResponse.error(), { once: true }));
    const { user } = await setup();
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    expect(await screen.findByText(/쉰다고 아직 전하지 못했어요/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /쉬어 가요/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByRole("heading", { name: /쉬어 가요/ })).toBeInTheDocument();
  });
});

describe("미리 보기", () => {
  it("36,088원과 한식 결제 1건을 점선 카드에 보인다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    expect(screen.getByText("약 3만 6천 원")).toBeInTheDocument();
    expect(screen.getByText(/36,088원/)).toBeInTheDocument();
    expect(screen.getByText(/한식 결제 1건/)).toBeInTheDocument();
    expect(screen.getByText("저장 전 미리 보기")).toBeInTheDocument();
    expect(screen.getByText(/수수료/)).toBeInTheDocument();
    expect(screen.getByText(/사장님 노동/)).toBeInTheDocument();
  });

  it("집 수 단추와 안내는 아래 고정 칸에서 저장 단추 바로 위에 있다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const save = screen.getByRole("button", { name: /집 이상이면 열게요/ });
    const dock = save.parentElement?.parentElement as HTMLElement;
    expect(within(dock).getByRole("group", { name: "함께 열 집" })).toBeInTheDocument();
    expect(within(dock).getByText(/집이 모이면 정해져요/)).toBeInTheDocument();
  });

  it("집 수를 4에서 3으로 줄이면 0곳이 4곳으로 바뀐다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    expect(screen.getByText(/지금 0곳/)).toBeInTheDocument();
    expect(screen.getByText(/아직 확정이 아니에요/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    expect(await screen.findByText(/지금 4곳이 함께 열 것으로 보여요/)).toBeInTheDocument();
  });

  it("고치는 동안에는 저장을 누를 수 없다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);
    expect(screen.getByRole("button", { name: "3집 이상이면 열게요" })).toBeEnabled();
  });
});

describe("저장", () => {
  it("저장하면 실선 카드와 조건 바꾸기가 나온다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "4집 이상이면 열게요" }));
    expect(await screen.findByText("아직 저장하지 않았어요.")).toBeInTheDocument();
    expect(screen.getByText("손님에게 보일 모습")).toBeInTheDocument();
    await confirmSave(user);
    expect(
      await screen.findByRole("heading", { name: /저장했어요\.\s*수요일 밤 9시에 정해져요/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "조건 바꾸기" })).toBeInTheDocument();
    expect(screen.queryByText("아직 저장하지 않았어요.")).not.toBeInTheDocument();
  });

  it("저장하는 중에 두 번 눌러도 한 번만 보낸다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    await user.click(screen.getByRole("button", { name: "4집 이상이면 열게요" }));
    await user.dblClick(await screen.findByRole("button", { name: "저장할게요" }));
    await screen.findByRole("button", { name: "조건 바꾸기" });
    expect(writes.filter((write) => write.path === "/pledge")).toHaveLength(1);
  });

  it("A-02 그사이 바뀌어 409가 와도 입력을 지키고 다시 계산해 보인다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);
    act(() => drivePledge("S", 2));
    await user.click(screen.getByRole("button", { name: "3집 이상이면 열게요" }));
    await confirmSave(user);
    expect(await screen.findByText("그사이 바뀐 것이 있어 다시 계산했어요")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("3집 이상");
    const again = await screen.findByRole("button", { name: "3집 이상이면 열게요" });
    await waitFor(() => expect(again).toBeEnabled());
    await user.click(again);
    await confirmSave(user);
    expect(await screen.findByRole("button", { name: "조건 바꾸기" })).toBeInTheDocument();
  });

  it("약속을 받는 때가 끝났다는 400 PLEDGE_CLOSED가 오면 최신 상태를 다시 불러와 끝났다고 알린다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);
    let ownerReads = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "GET" && new URL(request.url).pathname.endsWith("/owner")) {
        ownerReads += 1;
      }
    });
    server.use(
      http.post(`${API}/pledge`, () =>
        HttpResponse.json({ code: "PLEDGE_CLOSED", message: "PLEDGE_CLOSED" }, { status: 400 }),
      ),
    );
    const before = ownerReads;

    await user.click(screen.getByRole("button", { name: "3집 이상이면 열게요" }));
    await confirmSave(user);

    expect(await screen.findByText("약속을 받는 때가 끝났어요")).toBeInTheDocument();
    await waitFor(() => expect(ownerReads).toBeGreaterThan(before));
    expect(screen.queryByRole("button", { name: "다시 보내기" })).not.toBeInTheDocument();
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  });

  it("인터넷이 끊기면 입력을 지우지 않고 다시 보내기를 보인다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);
    server.use(http.post(`${API}/pledge`, () => HttpResponse.error()));
    await user.click(screen.getByRole("button", { name: "3집 이상이면 열게요" }));
    await confirmSave(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("다시 보내기");
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("3집 이상");
    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByRole("button", { name: "조건 바꾸기" })).toBeInTheDocument();
  });

  it("새로고침해도 저장한 조건이 있으면 저장 화면부터 시작한다", async () => {
    await signInAs("owner", "H");
    act(() => drivePledge("H", 3));
    renderApp(<Host />);
    expect(
      await screen.findByRole("heading", { name: /저장했어요\.\s*수요일 밤 9시에 정해져요/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "조건 바꾸기" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "네, 계산해 주세요" })).not.toBeInTheDocument();
  });

  it("조건 바꾸기를 누르면 다시 고칠 수 있다", async () => {
    await signInAs("owner", "H");
    act(() => drivePledge("H", 3));
    const { user } = renderApp(<Host />);
    await user.click(await screen.findByRole("button", { name: "조건 바꾸기" }));
    await waitForConditions();
    expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("3집 이상");
  });
});

describe("우리 가게 조건", () => {
  async function openTerms(user: ReturnType<typeof renderApp>["user"]) {
    await user.click(screen.getByRole("button", { name: /마지막 주문/ }));
    return await screen.findByRole("dialog");
  }

  it("재료비 45.5 는 food_bp 4550 으로, 혜택은 글로 저장한다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    const dialog = within(await openTerms(user));
    await user.clear(dialog.getByLabelText("재료비(%)"));
    await user.type(dialog.getByLabelText("재료비(%)"), "45.5");
    await user.click(dialog.getByRole("radio", { name: "직접 적기" }));
    await user.type(dialog.getByLabelText("혜택 적기"), "<b>김치전</b>");
    await user.click(dialog.getByRole("button", { name: "이대로 할게요" }));
    await waitForConditions();
    await user.click(await screen.findByRole("button", { name: "4집 이상이면 열게요" }));
    await confirmSave(user);
    await screen.findByRole("button", { name: "조건 바꾸기" });
    const saved = writes.find((write) => write.path === "/pledge");
    expect(saved?.body).toMatchObject({
      need: 4,
      perk: "<b>김치전</b>",
      cost: { food_bp: 4550, staff: 1, wage: 10700 },
    });
    expect(screen.getByText(/<b>김치전<\/b>/)).toBeInTheDocument();
  });

  it("빈 시급은 막고 서버에 미리 보기를 보내지 않는다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    const dialog = within(await openTerms(user));
    await user.clear(dialog.getByLabelText("시급(원)"));
    await user.click(dialog.getByRole("button", { name: "이대로 할게요" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("시급을 적어 주세요");
    expect(writes.filter((write) => write.path === "/pledge/preview")).toHaveLength(0);
  });

  it("값을 바꾸고 Esc로 닫으면 미리 보기를 다시 불러 저장 단추가 살아난다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    const dialog = within(await openTerms(user));
    const staff = within(dialog.getByRole("radiogroup", { name: "더 일할 직원" }));
    await user.click(staff.getByRole("radio", { name: "없음" }));
    expect(
      screen.getByRole("button", { name: "4집 이상이면 열게요", hidden: true }),
    ).toBeDisabled();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "4집 이상이면 열게요" })).toBeEnabled(),
    );
    expect(writes.filter((write) => write.path === "/pledge/preview")).toHaveLength(1);
    expect(screen.getByText(/직원 없음/)).toBeInTheDocument();
  });

  it("틀린 값을 두고 Esc로 닫으면 열기 전 값으로 되돌리고 미리 보기를 다시 부른다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    const dialog = within(await openTerms(user));
    await user.clear(dialog.getByLabelText("시급(원)"));
    await user.type(dialog.getByLabelText("시급(원)"), "abc");
    expect(
      screen.getByRole("button", { name: "4집 이상이면 열게요", hidden: true }),
    ).toBeDisabled();

    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "4집 이상이면 열게요" })).toBeEnabled(),
    );
    expect(writes.filter((write) => write.path === "/pledge/preview")).toHaveLength(1);
    const reopened = within(await openTerms(user));
    expect(reopened.getByLabelText("시급(원)")).toHaveValue("10700");
    expect(reopened.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("틀린 값을 두고 바깥을 눌러 닫아도 저장 단추가 영원히 꺼져 있지 않다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const dialog = within(await openTerms(user));
    await user.clear(dialog.getByLabelText("시급(원)"));

    const overlay = document.querySelector(".overlay");
    if (!overlay) throw new Error("바깥 막이 없어요");
    await user.click(overlay);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "4집 이상이면 열게요" })).toBeEnabled(),
    );
  });

  it("20자가 넘는 혜택은 막는다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const dialog = within(await openTerms(user));
    await user.click(dialog.getByRole("radio", { name: "직접 적기" }));
    await user.type(dialog.getByLabelText("혜택 적기"), "가".repeat(21));
    await user.click(dialog.getByRole("button", { name: "이대로 할게요" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("20자");
  });
});

describe("바깥에서 오는 값", () => {
  it("제안이 오면 폼에 넣고 미리 보기를 다시 부르되 저장은 하지 않는다", async () => {
    const { user } = await setup();
    await openCalculation(user);
    const writes = watchWrites();
    await user.click(screen.getByRole("button", { name: "제안 넣기" }));
    await waitFor(() =>
      expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("2집 이상"),
    );
    await screen.findByText("약 7만 2천 원");
    expect(writes.some((write) => write.path === "/pledge/preview")).toBe(true);
    expect(writes.some((write) => write.path === "/pledge")).toBe(false);
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  });

  it("5초 조회가 와도 고치던 값을 덮어쓰지 않는다", async () => {
    const { user, queryClient } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);
    act(() => drivePledge("H", 2));
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("3집 이상");
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  });

  it("조회가 끊겨도 입력은 그대로이고 끊겼다는 알림을 보인다", async () => {
    const { user, queryClient } = await setup();
    await openCalculation(user);
    await user.click(screen.getByRole("button", { name: "함께 열 집 줄이기" }));
    await screen.findByText(/지금 4곳/);

    server.use(http.get(`${API}/owner`, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText(/인터넷이 끊겨 .*확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "함께 열 집" })).toHaveTextContent("3집 이상");
  });
});
