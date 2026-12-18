import { http, HttpResponse } from "msw";
import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { driveShopState, drivePledge, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { BASE } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import GuestScreen from "./GuestScreen";

const EXAMPLE = "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야";

async function startNight() {
  await signInAs("guest");
  drivePledge("H", 3);
  driveStep("settle");
  driveStep("open");
  driveShopState("H", "open");
}

async function pollOnce() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
}

function countPosts(path: string) {
  let count = 0;
  server.events.on("request:start", ({ request }) => {
    if (request.method === "POST" && new URL(request.url).pathname.endsWith(path)) count += 1;
  });
  return () => count;
}

function shopButton(name: string) {
  return screen.getByRole("button", { name: new RegExp(name) });
}

afterEach(() => {
  server.events.removeAllListeners();
});

describe("손님 화면 목록", () => {
  it("열린 집을 목록으로 보인다", async () => {
    await startNight();
    renderApp(<GuestScreen />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
    expect(shopButton("밤골국수")).toBeInTheDocument();
    expect(shopButton("달밤한식당")).toBeInTheDocument();
  });

  it("업종 칩은 누를 때 한 번만 찾고 5초 조회마다 다시 찾지 않는다", async () => {
    await startNight();
    const searches = countPosts("/search");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "국수" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/국수집 한 곳/),
    );
    await pollOnce();
    await pollOnce();
    expect(searches()).toBe(1);
    expect(screen.getByRole("button", { name: "국수" })).toHaveAttribute("aria-pressed", "true");
  });

  it("지금 주문할 수 있는 업종이 없으면 없다고 말하고 다른 집을 보인다", async () => {
    await startNight();
    driveShopState("H", "closed");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "한식" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /주문할 수 있는\s*한식집이 없어요/,
      ),
    );
    expect(shopButton("밤골국수")).toBeInTheDocument();
  });
});

describe("혼잡 배너", () => {
  it("야장에서 오는 손님에게 혼잡해지면 알린다", async () => {
    await startNight();
    renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(/사람이 많아요/)).not.toBeInTheDocument();

    driveStep("crowd");
    await pollOnce();

    const banner = await screen.findByText(/야장 쪽에 사람이 많아요/);
    expect(banner.closest("[role=status]")).toHaveTextContent(
      "걸어서 8분, 화양사거리 4곳이 열려 있어요",
    );
  });

  it("출발지가 야장이 아니면 알리지 않는다", async () => {
    await startNight();
    driveStep("crowd");
    renderApp(<GuestScreen />, { url: "/guest?from=A01" });
    await screen.findByRole("heading", { level: 1 });

    expect(screen.queryByText(/사람이 많아요/)).not.toBeInTheDocument();
  });
});

describe("자연어 찾기", () => {
  it("말을 적으면 알아들은 말을 지울 수 있는 칩으로 보이고 분식을 뺀 목록을 보인다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));

    expect(await screen.findByText("분식 빼고")).toBeInTheDocument();
    expect(screen.getAllByText(EXAMPLE).length).toBeGreaterThan(0);
    expect(shopButton("밤골국수")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /골목분식점/ })).not.toBeInTheDocument();
  });

  it("칩을 지우면 남은 말로 다시 찾는다", async () => {
    await startNight();
    const chats = countPosts("/agent/chat");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("분식 빼고");

    await user.click(screen.getByRole("button", { name: "분식 빼고 지우기" }));

    await waitFor(() => expect(chats()).toBe(2));
    expect(screen.queryByText("분식 빼고")).not.toBeInTheDocument();
  });

  it("알아듣지 못하면 맞는 집이 없다고 알린다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.type(screen.getByLabelText("먹고 싶은 것을 말로 적기"), "흠흠");
    await user.click(screen.getByRole("button", { name: "찾기" }));

    expect(await screen.findByRole("heading", { level: 1, name: /맞는 집이/ })).toBeInTheDocument();
  });

  it("보내기가 실패하면 입력을 지우지 않고 다시 보내기를 보인다", async () => {
    await startNight();
    server.use(
      http.post(`${BASE}/agent/chat`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
      ),
    );
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.type(screen.getByLabelText("먹고 싶은 것을 말로 적기"), "국수 먹고 싶어요");

    await user.click(screen.getByRole("button", { name: "찾기" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("먹고 싶은 것을 말로 적기")).toHaveValue("국수 먹고 싶어요");
  });
});

describe("찾은 집으로 포커스 옮기기", () => {
  const wishInput = () => screen.getByLabelText("먹고 싶은 것을 말로 적기");

  async function openList() {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    return user;
  }

  it("엔터로 찾으면 맞는 집으로 포커스가 가고 입력을 비운다", async () => {
    const user = await openList();

    await user.type(wishInput(), "떡볶이 먹고 싶어요{Enter}");

    await waitFor(() => expect(shopButton("골목분식점")).toHaveFocus());
    expect(shopButton("골목분식점")).toHaveAttribute("data-found", "true");
    expect(screen.queryByRole("button", { name: /밤골국수/ })).toBeNull();
    expect(wishInput()).toHaveValue("");
    expect(screen.getByRole("status")).toHaveTextContent("말씀하신 곳은 한 집이에요");
  });

  it("가게 이름 일부만 적어도 그 집으로 포커스가 간다", async () => {
    const user = await openList();

    await user.type(wishInput(), "달밤{Enter}");

    await waitFor(() => expect(shopButton("달밤한식당")).toHaveFocus());
  });

  it("한 글자만 적어도 그 글자가 든 집만 남기고 나머지는 숨긴다", async () => {
    const user = await openList();

    await user.type(wishInput(), "골{Enter}");

    await waitFor(() => expect(shopButton("골목분식점")).toHaveFocus());
    expect(shopButton("밤골국수")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /늦은밤카페/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /달밤한식당/ })).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("두 집이에요");
  });

  it("맞는 집이 없으면 태그가 가장 많이 겹치는 집을 권하고 포커스한다", async () => {
    await startNight();
    driveShopState("H", "full");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.type(wishInput(), "한식 먹고 싶어요{Enter}");

    await waitFor(() => expect(shopButton("밤골국수")).toHaveFocus());
    expect(shopButton("밤골국수")).toHaveTextContent("대신 여기는 어떠세요?");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/맞는 집이/);
  });

  it("같은 말로 다시 찾아도 포커스가 돌아온다", async () => {
    const user = await openList();
    await user.type(wishInput(), "국수{Enter}");
    await waitFor(() => expect(shopButton("밤골국수")).toHaveFocus());

    await user.type(wishInput(), "국수{Enter}");

    await waitFor(() => expect(shopButton("밤골국수")).toHaveFocus());
  });

  it("목록을 새로 받아도 다시 적고 있는 입력의 포커스를 빼앗지 않는다", async () => {
    const user = await openList();
    await user.type(wishInput(), "국수{Enter}");
    await waitFor(() => expect(shopButton("밤골국수")).toHaveFocus());

    await user.type(wishInput(), "한식");
    driveShopState("H", "full");
    await pollOnce();

    await waitFor(() => expect(screen.queryByRole("button", { name: /달밤한식당/ })).toBeNull());
    expect(wishInput()).toHaveFocus();
    expect(wishInput()).toHaveValue("한식");
  });

  it("빈 채로 찾으면 보내지 않고 입력으로 포커스가 간다", async () => {
    const user = await openList();
    const chats = countPosts("/agent/chat");

    await user.click(screen.getByRole("button", { name: "찾기" }));

    expect(wishInput()).toHaveFocus();
    expect(chats()).toBe(0);
  });

  it("Esc를 누르면 적던 말을 지운다", async () => {
    const user = await openList();

    await user.type(wishInput(), "국수{Escape}");

    expect(wishInput()).toHaveValue("");
  });
});

describe("길 화면", () => {
  it("가게를 누르면 서버에 기록한 뒤 길 화면으로 가고 정보를 보인다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(shopButton("달밤한식당"));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "달밤한식당으로 안내할게요",
      ),
    );
    expect(window.location.search).toContain("shop=H");
    expect(mockState().links.map((link) => `${link.step}:${link.to_shop}`)).toEqual(["select:H"]);
    expect(screen.getByText("8분")).toBeInTheDocument();
    expect(screen.getByText("10:38")).toBeInTheDocument();
    expect(screen.getByText(/마지막 주문은 11시 30분/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /가는 길 지도/ })).toBeInTheDocument();
  });

  it("기록이 실패하면 길 화면으로 가지 않고 다시 보내기를 보인다", async () => {
    await startNight();
    server.use(
      http.post(`${BASE}/link`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
      ),
    );
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(shopButton("달밤한식당"));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/);
    expect(window.location.search).not.toContain("shop");
  });

  it("고른 집이 그사이 닫혀 409가 오면 다시 보내기 대신 주문이 어렵다고 알리고 목록에서 뺀다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    driveShopState("H", "closed");

    await user.click(shopButton("달밤한식당"));

    expect(await screen.findByText("고르신 가게는 지금 주문이 어려워요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다시 보내기" })).not.toBeInTheDocument();
    await waitFor(
      () => expect(screen.queryByRole("button", { name: /달밤한식당/ })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    expect(window.location.search).not.toContain("shop");
  });

  it("길 찾기를 눌렀는데 409가 오면 길 찾기를 끄고 다시 보내기를 보이지 않는다", async () => {
    await startNight();
    server.use(
      http.post(`${BASE}/link`, () =>
        HttpResponse.json({ code: "SHOP_UNAVAILABLE", message: "x" }, { status: 409 }),
      ),
    );
    const { user } = renderApp(<GuestScreen />, { url: "/guest?shop=N" });

    await user.click(await screen.findByRole("link", { name: "길 찾기" }));

    expect(await screen.findByRole("button", { name: "길 찾기" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "길 찾기" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("고르신 가게는 지금 주문이 어려워요");
    expect(screen.queryByRole("button", { name: "다시 보내기" })).not.toBeInTheDocument();
  });

  it("길 화면에서 가게가 닫힌 뒤 길 찾기를 누르면 목록을 새로 받아 못 받는다고 보인다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />, { url: "/guest?shop=N" });
    const link = await screen.findByRole("link", { name: "길 찾기" });
    driveShopState("N", "full");

    await user.click(link);

    expect(await screen.findByText(/지금 손님을 못 받아요/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "길 찾기" })).toBeDisabled();
  });

  it("뒤로 가기를 누르면 목록으로 돌아온다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(shopButton("밤골국수"));
    await screen.findByText(/으로 안내할게요|로 안내할게요/);

    act(() => window.history.back());

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
  });

  it("길 찾기를 누른 뒤 목록에 다녀와 같은 집을 다시 고르면 길 찾기를 아직 누르지 않은 것으로 본다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    const walkLink = () => screen.findByRole("link", { name: "길 찾기" });
    await user.click(shopButton("밤골국수"));
    await user.click(await walkLink());
    await waitFor(async () => expect(await walkLink()).toHaveAttribute("data-cue", "routed"));

    act(() => window.history.back());
    await waitFor(() => expect(shopButton("밤골국수")).toBeInTheDocument());
    await user.click(shopButton("밤골국수"));

    expect(await walkLink()).toHaveAttribute("data-cue", "route");
  });

  it("길 찾기는 새 탭 링크이고 누르면 경로를 기록한다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />, { url: "/guest?shop=N" });

    const link = await screen.findByRole("link", { name: "길 찾기" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    await user.click(link);

    await waitFor(() =>
      expect(mockState().links.map((row) => `${row.step}:${row.to_shop}`)).toContain("route:N"),
    );
  });

  it("다른 집을 누르면 목록으로 돌아온다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />, { url: "/guest?shop=N" });
    await screen.findByRole("link", { name: "길 찾기" });

    await user.click(screen.getByRole("button", { name: "다른 집" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/네 집이/),
    );
  });
});

describe("주민 중단과 안내 시간", () => {
  it("주민 중단은 길 화면보다 우선하고 길 찾기가 사라진다", async () => {
    await startNight();
    renderApp(<GuestScreen />, { url: "/guest?shop=N" });
    await screen.findByRole("link", { name: "길 찾기" });

    driveStep("stop");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /오늘 밤 안내를\s*멈췄어요/,
      ),
    );
    expect(screen.queryByRole("link", { name: "길 찾기" })).not.toBeInTheDocument();
  });

  it("수요일 밤에 정해지기 전에는 함께 열지 정하는 중이라고 알린다", async () => {
    await signInAs("guest");
    renderApp(<GuestScreen />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /함께 열지 정하고 있어요/,
      ),
    );
  });

  it("자정이 넘어 밤이 끝나면 오늘 안내는 끝났다고 알린다", async () => {
    await startNight();
    driveStep("finish");
    renderApp(<GuestScreen />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/오늘 안내는\s*끝났어요/),
    );
  });

  it("문을 연 집이 없으면 그렇게 알린다", async () => {
    await startNight();
    for (const id of ["N", "S", "C", "H"]) driveShopState(id, "closed");
    renderApp(<GuestScreen />);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /아직 문을 연\s*집이 없어요/,
      ),
    );
  });
});

describe("만석", () => {
  async function chooseKoreanThenFill(user: ReturnType<typeof renderApp>["user"]) {
    await screen.findByRole("heading", { level: 1 });
    await user.click(shopButton("달밤한식당"));
    await screen.findByText(/달밤한식당으로 안내할게요/);
    driveShopState("H", "full");
    await pollOnce();
  }

  it("A-03 만석이면 대안 카드의 보기로 재검색 없이 분식을 뺀 목록을 그린다", async () => {
    await startNight();
    const searches = countPosts("/search");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));
    await screen.findByText("분식 빼고");
    await user.click(shopButton("달밤한식당"));
    await screen.findByText(/달밤한식당으로 안내할게요/);
    driveShopState("H", "full");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("밤골국수도 볼까요?"),
    );
    expect(screen.queryByRole("link", { name: "길 찾기" })).not.toBeInTheDocument();
    expect(screen.getByText("추천한 이유").closest("p")).toHaveTextContent(
      "달밤한식당처럼 따뜻한 국물, 해장을 찾는 분께 맞는 집이에요",
    );
    await user.click(screen.getByRole("button", { name: "밤골국수 보기" }));

    await waitFor(() => expect(shopButton("밤골국수")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /골목분식점/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /달밤한식당/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /달밤한식당/ })).toHaveTextContent(
      "지금은 갈 수 없어요",
    );
    expect(searches()).toBe(0);
    await waitFor(() => expect(window.location.search).not.toContain("shop=H"));
  });

  it("대안 카드는 한 번만 보이고 5초 조회가 와도 다시 나타나지 않는다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await chooseKoreanThenFill(user);
    await screen.findByText("밤골국수도 볼까요?");

    await pollOnce();
    await pollOnce();

    expect(screen.getAllByText("밤골국수도 볼까요?")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "괜찮아요" })).toHaveLength(1);
  });

  it("괜찮아요를 누르면 자리가 나면 알려 드린다고 하고 길 찾기는 막힌 채 남는다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await chooseKoreanThenFill(user);
    await screen.findByText("밤골국수도 볼까요?");

    await user.click(screen.getByRole("button", { name: "괜찮아요" }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /자리가 나면\s*여기서 알려 드릴게요/,
      ),
    );
    expect(screen.queryByText("추천한 이유")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /달밤한식당 .*만석/ })).toBeDisabled();
  });

  it("다시 열리면 다시 손님을 받는다고 알리고 길 찾기가 돌아온다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await chooseKoreanThenFill(user);
    await screen.findByText("밤골국수도 볼까요?");
    await user.click(screen.getByRole("button", { name: "괜찮아요" }));
    await screen.findByText(/자리가 나면/);

    driveShopState("H", "open");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /달밤한식당이 다시\s*손님을 받아요/,
      ),
    );
    expect(screen.getByRole("link", { name: "길 찾기" })).toBeInTheDocument();
  });

  it("메시지가 아직 오지 않았으면 못 받는다는 글과 막힌 버튼만 보인다", async () => {
    await startNight();
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-25T22:40:00+09:00",
          data: { items: [], next_seq: 0 },
        }),
      ),
    );
    const { user } = renderApp(<GuestScreen />);
    await chooseKoreanThenFill(user);

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "달밤한식당이 지금 손님을 못 받아요",
      ),
    );
    expect(screen.getByRole("button", { name: /길 찾기/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /보기$/ })).not.toBeInTheDocument();
  });

  it("대안 메시지가 없는 동안에도 다른 집을 눌러 목록으로 돌아올 수 있다", async () => {
    await startNight();
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-25T22:40:00+09:00",
          data: { items: [], next_seq: 0 },
        }),
      ),
    );
    const { user } = renderApp(<GuestScreen />);
    await chooseKoreanThenFill(user);
    await screen.findByText("달밤한식당이 지금 손님을 못 받아요");

    await user.click(screen.getByRole("button", { name: "다른 집" }));

    await waitFor(() => expect(shopButton("밤골국수")).toBeInTheDocument());
    await waitFor(() => expect(window.location.search).not.toContain("shop=H"));
  });
});

describe("정해 둔 문장으로 답할 때", () => {
  function chatReturns(data: Record<string, unknown>) {
    server.use(
      http.post(`${BASE}/agent/chat`, () =>
        HttpResponse.json({
          epoch: mockState().epoch,
          version: 1,
          now: "2026-12-25T22:40:00+09:00",
          data: { text: "정해 둔 답", facts: [], actions: [], fallback: true, ...data },
        }),
      ),
    );
  }

  it("목록과 조건이 있으면 칩과 목록을 정상처럼 보이고 따로 표시하지 않는다", async () => {
    await startNight();
    chatReturns({
      extracted_intent: { preferred_tags: [], rejected_kinds: ["snack"] },
      guide_items: [{ id: "N" }],
    });
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));

    expect(await screen.findByText("분식 빼고")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/말씀하신 곳은/);
    expect(screen.queryByText(/정해 둔 문장/)).not.toBeInTheDocument();
  });

  it("목록도 조건도 비었으면 다시 들려 달라고 한다", async () => {
    await startNight();
    chatReturns({ extracted_intent: {}, guide_items: [] });
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: new RegExp(EXAMPLE) }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "말씀을 다시 들려 주세요",
      ),
    );
  });
});

describe("손님 알림 행동", () => {
  it("괜찮아요는 서버에 응답을 보내지 않는다", async () => {
    await startNight();
    const responds = countPosts("/agent/respond");
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(shopButton("달밤한식당"));
    await screen.findByText(/달밤한식당으로 안내할게요/);
    driveShopState("H", "full");
    await pollOnce();
    await screen.findByText("밤골국수도 볼까요?");

    await user.click(screen.getByRole("button", { name: "괜찮아요" }));

    expect(await screen.findByText(/자리가 나면/)).toBeInTheDocument();
    expect(responds()).toBe(0);
  });

  it("다시 열었어요 알림은 버튼 없이 알리고 그 가게로 길 찾기가 돌아온다", async () => {
    await startNight();
    const { user } = renderApp(<GuestScreen />);
    await screen.findByRole("heading", { level: 1 });
    await user.click(shopButton("달밤한식당"));
    await screen.findByText(/달밤한식당으로 안내할게요/);
    driveShopState("H", "full");
    await pollOnce();
    await screen.findByText("밤골국수도 볼까요?");

    driveShopState("H", "open");
    await pollOnce();

    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /달밤한식당이 다시\s*손님을 받아요/,
      ),
    );
    expect(screen.getByRole("link", { name: "길 찾기" })).toBeInTheDocument();
  });
});
