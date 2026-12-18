import { http, HttpResponse } from "msw";
import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { request } from "@/app/_shared/api/client";
import type { Reset } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { driveShopState, drivePledge, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { BASE } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import GuestScreen from "./GuestScreen";

const EXAMPLE = "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야";

function openNight() {
  drivePledge("H", 3);
  driveStep("settle");
  driveStep("open");
  driveShopState("H", "open");
}

async function startNight() {
  await signInAs("guest");
  openNight();
}

async function pollOnce() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
}

function recordPosts(path: string) {
  const bodies: Record<string, unknown>[] = [];
  server.events.on("request:start", ({ request: sent }) => {
    if (sent.method === "POST" && new URL(sent.url).pathname.endsWith(path)) {
      void sent
        .clone()
        .json()
        .then((body: Record<string, unknown>) => bodies.push(body));
    }
  });
  return bodies;
}

function shopButton(name: string) {
  return screen.getByRole("button", { name: new RegExp(name) });
}

async function resetNight() {
  const { space, hostToken, epoch } = mockState();
  const reset = await request<Reset>("POST", "/demo/reset", {
    credentials: { spaceId: space ?? "", deviceId: "host-device", token: hostToken },
    body: { request_id: `reset-${epoch}`, epoch },
  });
  const before = useSession.getState().sessions;
  act(() => useSession.getState().resetSpace(reset.data));
  for (const role of ["owner", "guest", "office"] as const) {
    const old = before[role];
    if (old) await signInAs(role, old.shopId ?? undefined);
  }
}

type Rendered = ReturnType<typeof renderApp>;

async function koreanFull(user: Rendered["user"]) {
  await screen.findByRole("heading", { level: 1 });
  await user.click(shopButton("달밤한식당"));
  await screen.findByText(/달밤한식당으로 안내할게요/);
  driveShopState("H", "full");
  await pollOnce();
}

function failOnce(path: string) {
  let calls = 0;
  server.use(
    http.post(`${BASE}${path}`, () => {
      calls += 1;
      return calls === 1
        ? HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 })
        : undefined;
    }),
  );
}

function failGuide() {
  server.use(
    http.get(`${BASE}/guide`, () =>
      HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
    ),
  );
}

afterEach(() => {
  server.events.removeAllListeners();
});

describe("초기화", () => {
  it("1회차의 괜찮아요가 2회차 만석 제안에 이어지지 않는다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await koreanFull(user);
    await user.click(await screen.findByRole("button", { name: "괜찮아요" }));
    await screen.findByText(/자리가 나면/);

    await resetNight();
    await pollOnce();
    await waitFor(() => expect(window.location.search).not.toContain("shop"));
    await openNight();
    await pollOnce();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
    await koreanFull(user);

    expect(await screen.findByText("밤골국수도 볼까요?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "괜찮아요" })).toBeInTheDocument();
    expect(screen.queryByText(/자리가 나면/)).not.toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toContain("shop=H"));
  });

  it("초기화 전에 한 말과 칩은 2회차 목록에 남지 않는다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("분식 빼고");

    await resetNight();
    await pollOnce();
    await openNight();
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
    expect(screen.queryByText("분식 빼고")).not.toBeInTheDocument();
  });
});

describe("권한 대안 집이 닫힌 뒤", () => {
  it("대안 집이 닫혔어도 열린 다른 집이 있으면 다른 집도 볼까요로 바꿔 묻는다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await koreanFull(user);
    await screen.findByText("밤골국수도 볼까요?");

    driveShopState("N", "closed");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("다른 집도 볼까요?"),
    );
    expect(screen.queryByRole("button", { name: /밤골국수/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "괜찮아요" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다른 집 보기" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /대신 갈 수 있는\s*두 집이에요/,
      ),
    );
    expect(shopButton("골목분식점")).toBeInTheDocument();
    expect(shopButton("카페.+확인")).toBeInTheDocument();
  });

  it("열린 다른 집이 하나도 없으면 없다고 말하고 괜찮아요만 둔다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await koreanFull(user);
    await screen.findByText("밤골국수도 볼까요?");

    for (const id of ["N", "S", "C"]) driveShopState(id, "closed");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "지금 갈 수 있는 다른 집이 없어요",
      ),
    );
    expect(screen.getByRole("button", { name: "괜찮아요" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /보기$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /밤골국수/ })).not.toBeInTheDocument();
  });
});

describe("만석 카드 전송 실패", () => {
  it("대안 보기가 실패하면 카드 안에서 같은 요청으로 다시 보낼 수 있다", async () => {
    await startNight();
    failOnce("/agent/respond");
    const bodies = recordPosts("/agent/respond");
    const { user } = renderApp(<GuestScreen />);
    await koreanFull(user);
    await user.click(await screen.findByRole("button", { name: "밤골국수 보기" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));

    await waitFor(() => expect(shopButton("밤골국수")).toBeInTheDocument());
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].message_id).toBe(bodies[0].message_id);
    expect(bodies[1].action).toBe("show_alternative");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("괜찮아요는 서버에 응답을 보내지 않고 화면에서만 닫는다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/respond");
    const { user } = renderApp(<GuestScreen />);
    await koreanFull(user);
    await user.click(await screen.findByRole("button", { name: "괜찮아요" }));

    expect(await screen.findByText(/자리가 나면/)).toBeInTheDocument();
    await pollOnce();
    expect(screen.getByText(/자리가 나면/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });
});

describe("칩 지우기와 아무거나", () => {
  it("분식 칩을 지우면 분식도 괜찮아요라고 말로 보내고 그 말이 손님 말풍선이 된다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("분식 빼고");

    await user.click(screen.getByRole("button", { name: "분식 빼고 지우기" }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].text).toBe("분식도 괜찮아요");
    expect(await screen.findByText("분식도 괜찮아요")).toBeInTheDocument();
    expect(screen.queryByText("분식 빼고")).not.toBeInTheDocument();
    expect(screen.getByText("따뜻한 국물")).toBeInTheDocument();
  });

  it("태그 칩을 지우면 그 태그는 상관없어요라고 말로 보낸다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("따뜻한 국물");

    await user.click(screen.getByRole("button", { name: "따뜻한 국물 지우기" }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].text).toBe("따뜻한 국물은 상관없어요");
    await waitFor(() => expect(screen.queryByText("따뜻한 국물")).not.toBeInTheDocument());
    expect(screen.getByText("분식 빼고")).toBeInTheDocument();
  });

  it("마지막 칩을 지우면 전체 목록으로 돌아온다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.type(screen.getByLabelText("먹고 싶은 것을 말로 적기"), "분식은 별로야");
    await user.click(screen.getByRole("button", { name: "찾기" }));
    await screen.findByText("분식 빼고");

    await user.click(screen.getByRole("button", { name: "분식 빼고 지우기" }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].text).toBe("분식도 괜찮아요");
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
    expect(screen.queryByText("분식 빼고")).not.toBeInTheDocument();
    expect(shopButton("골목분식점")).toBeInTheDocument();
  });

  it("조건이 쌓인 뒤 아무거나를 누르면 다시 처음부터 찾을게요를 보내고 전체 목록을 보인다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("분식 빼고");

    await user.click(screen.getByRole("button", { name: "아무거나" }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1].text).toBe("다시 처음부터 찾을게요");
    await waitFor(() => expect(shopButton("골목분식점")).toBeInTheDocument());
    expect(screen.queryByText("분식 빼고")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/);
  });

  it("쌓인 조건이 없으면 아무거나가 말을 보내지 않는다", async () => {
    await startNight();
    const bodies = recordPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: "국수" }));
    await screen.findByText(/국수집 한 곳/);

    await user.click(screen.getByRole("button", { name: "아무거나" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
    expect(bodies).toHaveLength(0);
  });
});

describe("조회가 끊긴 동안", () => {
  it("목록에 인터넷이 끊겨 마지막으로 확인한 내용이라고 알린다", async () => {
    await startNight();
    renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(/인터넷이 끊겨/)).not.toBeInTheDocument();

    failGuide();
    await pollOnce();

    expect(await screen.findByText(/인터넷이 끊겨 .* 확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/);

    server.resetHandlers();
    await pollOnce();
    await waitFor(() => expect(screen.queryByText(/인터넷이 끊겨/)).not.toBeInTheDocument());
  });

  it("길 화면에도 알린다", async () => {
    await startNight();
    renderApp(<GuestScreen />, { url: "/guest?shop=N" });
    await screen.findByRole("link", { name: "길 찾기" });

    failGuide();
    await pollOnce();

    expect(await screen.findByText(/인터넷이 끊겨 .* 확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "길 찾기" })).toBeInTheDocument();
  });
});
