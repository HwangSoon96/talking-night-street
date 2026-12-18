import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { server } from "@/mocks/node";
import { BASE, envelope, marker, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { POLL_INTERVAL_MS } from "./queryClient";
import { useDemoState, useGuide, useMessages, useOwner } from "./queries";

function respondInOrder(path: string, responses: unknown[]) {
  let calls = 0;
  server.use(
    http.get(`${BASE}${path}`, () => {
      const body = responses[Math.min(calls, responses.length - 1)];
      calls += 1;
      return HttpResponse.json(body as Record<string, unknown>);
    }),
  );
  return () => calls;
}

function OwnerProbe() {
  const query = useOwner();
  return (
    <div>
      <p>{query.data ? `${marker(query.data.data)}` : "불러오는 중"}</p>
      <p>{query.data ? `epoch ${query.data.epoch} version ${query.data.version}` : ""}</p>
      <button onClick={() => void query.refetch()}>다시 조회</button>
    </div>
  );
}

const ownerBody = (marker: string, epoch: number, version: number) =>
  envelope({ marker }, epoch, version);

describe("낮은 응답 버리기 (C-01)", () => {
  it("C-01 낮은 epoch의 응답은 버리고 기존 화면을 지킨다", async () => {
    const calls = respondInOrder("/owner", [ownerBody("새 밤", 2, 1), ownerBody("지난 밤", 1, 9)]);
    const { user } = renderApp(<OwnerProbe />, { session: signedIn });
    await screen.findByText("새 밤");

    await user.click(screen.getByRole("button", { name: "다시 조회" }));

    await waitFor(() => expect(calls()).toBe(2));
    expect(screen.getByText("새 밤")).toBeInTheDocument();
    expect(screen.queryByText("지난 밤")).not.toBeInTheDocument();
  });

  it("C-01 같은 epoch에서 version이 낮은 응답은 버린다", async () => {
    const calls = respondInOrder("/owner", [ownerBody("최신", 1, 3), ownerBody("오래된", 1, 2)]);
    const { user } = renderApp(<OwnerProbe />, { session: signedIn });
    await screen.findByText("최신");

    await user.click(screen.getByRole("button", { name: "다시 조회" }));

    await waitFor(() => expect(calls()).toBe(2));
    expect(screen.getByText("최신")).toBeInTheDocument();
    expect(screen.getByText("epoch 1 version 3")).toBeInTheDocument();
  });

  it("C-01 같은 epoch에서 version이 같거나 높으면 받아들인다", async () => {
    respondInOrder("/owner", [ownerBody("처음", 1, 3), ownerBody("다음", 1, 4)]);
    const { user } = renderApp(<OwnerProbe />, { session: signedIn });
    await screen.findByText("처음");

    await user.click(screen.getByRole("button", { name: "다시 조회" }));

    expect(await screen.findByText("다음")).toBeInTheDocument();
  });

  it("C-01 더 높은 epoch를 보면 같은 공간의 다른 조회도 새로 받는다", async () => {
    respondInOrder("/owner", [
      ownerBody("옛 사장님 화면", 1, 1),
      ownerBody("새 사장님 화면", 2, 1),
    ]);
    respondInOrder("/demo/state", [
      envelope({ marker: "첫 상태" }, 1, 1),
      envelope({ marker: "새 상태" }, 2, 1),
    ]);

    function Both() {
      const state = useDemoState();
      const owner = useOwner();
      return (
        <div>
          <p>{owner.data ? `${marker(owner.data.data)}` : "사장님 불러오는 중"}</p>
          <p>{state.data ? `${marker(state.data.data)}` : "상태 불러오는 중"}</p>
          <button onClick={() => void state.refetch()}>상태 다시 조회</button>
        </div>
      );
    }
    const { user } = renderApp(<Both />, { session: signedIn });
    await screen.findByText("옛 사장님 화면");

    await user.click(screen.getByRole("button", { name: "상태 다시 조회" }));

    expect(await screen.findByText("새 사장님 화면")).toBeInTheDocument();
    expect(screen.getByText("새 상태")).toBeInTheDocument();
  });

  it("C-01 캐시가 없을 때 낮은 epoch를 받으면 버리고 다시 요청한다", async () => {
    respondInOrder("/owner", [ownerBody("사장님", 2, 1)]);
    const guestCalls = respondInOrder("/guide", [
      envelope({ marker: "낡은 안내" }, 1, 1),
      envelope({ marker: "맞는 안내" }, 2, 1),
    ]);

    function Both() {
      const owner = useOwner();
      const guide = useGuide({ from: "야장" });
      return (
        <div>
          <p>{owner.data ? "사장님 도착" : "사장님 대기"}</p>
          <p>{guide.data ? `${marker(guide.data.data)}` : "안내 대기"}</p>
        </div>
      );
    }
    renderApp(<Both />, { session: signedIn });

    expect(await screen.findByText("맞는 안내")).toBeInTheDocument();
    expect(screen.queryByText("낡은 안내")).not.toBeInTheDocument();
    expect(guestCalls()).toBe(2);
  });
});

describe("조회 기본 동작", () => {
  afterEach(() => vi.useRealTimers());

  it("활성 탭에서 정해진 간격마다 다시 조회한다", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const calls = respondInOrder("/owner", [ownerBody("조회", 1, 1)]);
    renderApp(<OwnerProbe />, { session: signedIn });
    await vi.waitFor(() => expect(calls()).toBe(1));

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

    await vi.waitFor(() => expect(calls()).toBe(2));
  });

  it("브라우저가 오프라인이라고 해도 조회를 멈추지 않는다", async () => {
    const calls = respondInOrder("/owner", [
      ownerBody("첫 조회", 1, 1),
      ownerBody("오프라인 조회", 1, 2),
    ]);
    const { user } = renderApp(<OwnerProbe />, { session: signedIn });
    await screen.findByText("첫 조회");
    const online = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event("offline")));
    try {
      await user.click(screen.getByRole("button", { name: "다시 조회" }));

      expect(await screen.findByText("오프라인 조회")).toBeInTheDocument();
      expect(calls()).toBe(2);
    } finally {
      online.mockRestore();
      act(() => void window.dispatchEvent(new Event("online")));
    }
  });

  it("세션이 없으면 요청하지 않는다", async () => {
    const calls = respondInOrder("/owner", [ownerBody("요청되면 안 됨", 1, 1)]);

    renderApp(<OwnerProbe />);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(calls()).toBe(0);
    expect(screen.getByText("불러오는 중")).toBeInTheDocument();
  });

  it("useGuide는 from과 kind(기본 any)를 질의로 보낸다", async () => {
    let seen: URL | undefined;
    server.use(
      http.get(`${BASE}/guide`, ({ request }) => {
        seen = new URL(request.url);
        return HttpResponse.json(envelope({ marker: "ok" }));
      }),
    );
    function Guide() {
      const guide = useGuide({ from: "야장" });
      return <p>{guide.data ? "받음" : "대기"}</p>;
    }
    renderApp(<Guide />, { session: signedIn });

    await screen.findByText("받음");
    expect(seen?.searchParams.get("from")).toBe("야장");
    expect(seen?.searchParams.get("kind")).toBe("any");
  });
});

describe("useMessages", () => {
  const message = (seq: number, text: string) => ({
    message_id: `m${seq}`,
    seq,
    text,
    facts: [],
    actions: [],
  });

  function Messages() {
    const { messages, latest, isPending } = useMessages("owner");
    return (
      <div>
        <p>{isPending ? "대기" : `${messages.length}개`}</p>
        <p>{latest ? `마지막 ${latest.text}` : "없음"}</p>
        <ul>
          {messages.map((m) => (
            <li key={m.message_id}>{m.text}</li>
          ))}
        </ul>
      </div>
    );
  }

  it("after 커서로 이어 받아 seq 순으로 쌓는다", async () => {
    const afters: (string | null)[] = [];
    server.use(
      http.get(`${BASE}/agent/messages`, ({ request }) => {
        const after = new URL(request.url).searchParams.get("after");
        afters.push(after);
        return HttpResponse.json(
          after === "0"
            ? envelope({ items: [message(2, "둘째"), message(1, "첫째")], next_seq: 2 })
            : envelope({ items: [message(3, "셋째")], next_seq: 3 }),
        );
      }),
    );
    const { queryClient } = renderApp(<Messages />, { session: signedIn });
    await screen.findByText("2개");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["첫째", "둘째"]);

    await queryClient.invalidateQueries();

    expect(await screen.findByText("3개")).toBeInTheDocument();
    expect(screen.getByText("마지막 셋째")).toBeInTheDocument();
    expect(afters).toEqual(["0", "2"]);
  });

  it("같은 메시지를 다시 받아도 한 번만 쌓는다", async () => {
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json(envelope({ items: [message(1, "첫째")], next_seq: 1 })),
      ),
    );
    const { queryClient } = renderApp(<Messages />, { session: signedIn });
    await screen.findByText("1개");

    await queryClient.invalidateQueries();

    expect(screen.getByText("1개")).toBeInTheDocument();
  });

  it("epoch가 바뀌면 커서와 쌓은 메시지를 버리고 처음부터 받는다", async () => {
    const afters: (string | null)[] = [];
    let reset = false;
    server.use(
      http.get(`${BASE}/agent/messages`, ({ request }) => {
        const after = new URL(request.url).searchParams.get("after");
        afters.push(after);
        if (!reset)
          return HttpResponse.json(
            envelope({ items: [message(1, "지난 밤 말")], next_seq: 1 }, 1, 1),
          );
        return HttpResponse.json(envelope({ items: [message(1, "새 밤 말")], next_seq: 1 }, 2, 1));
      }),
    );
    const { queryClient } = renderApp(<Messages />, { session: signedIn });
    await screen.findByText("마지막 지난 밤 말");
    reset = true;

    await queryClient.invalidateQueries();

    expect(await screen.findByText("마지막 새 밤 말")).toBeInTheDocument();
    expect(screen.getByText("1개")).toBeInTheDocument();
    expect(afters).toEqual(["0", "1", "0"]);
  });
});
