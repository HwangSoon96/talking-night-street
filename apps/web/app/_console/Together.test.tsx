import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDemoState } from "@/app/_shared/api/queries";
import { useSession } from "@/app/_shared/session/store";
import { drivePledge, mockState } from "@/mocks/drive";
import { renderApp, signInAs } from "@/tests/render";
import { Landing } from "./Landing";
import { SCENES } from "./scenes";
import { Together } from "./Together";

const realMatchMedia = window.matchMedia;

beforeEach(() => {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("min-width"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList;
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
  window.history.replaceState(null, "", "/");
});

async function openTogether() {
  await signInAs("host");
  const view = renderApp(<Landing />, { url: "/?view=together" });
  await screen.findByRole("navigation", { name: "때 고르기" });
  return view;
}

const leave = vi.fn<() => void>();

function TogetherWithTools() {
  const state = useDemoState();
  return state.data ? (
    <Together snapshot={state.data.data} now={state.data.now} onDoor={leave} showTools />
  ) : null;
}

async function openWithTools() {
  await signInAs("host");
  const view = renderApp(<TogetherWithTools />);
  await screen.findByRole("navigation", { name: "때 고르기" });
  return view;
}

const times = () => within(screen.getByRole("navigation", { name: "때 고르기" }));
const time = (name: string) => times().getByRole("button", { name });

describe("사장님과 손님, 한 번에 보기", () => {
  it("첫 화면에서 열면 공간을 만들고, 조작 버튼은 보이지 않는다", async () => {
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "오늘 밤 골목을 보여 주세요" }));
    expect(
      await screen.findByRole(
        "heading",
        { name: "사장님과 손님, 한 번에 보기" },
        { timeout: 6000 },
      ),
    ).toBeInTheDocument();
    expect(useSession.getState().spaceId).not.toBeNull();
    expect(screen.queryByRole("group", { name: "시연 조작" })).not.toBeInTheDocument();
  }, 15_000);

  it("두 휴대폰에 실제 화면을 띄우고 때를 순서대로 늘어놓는다", async () => {
    await openTogether();
    expect(screen.getByTitle("사장님 화면")).toHaveAttribute("src", "/owner?first=1");
    expect(screen.getByTitle("손님 화면")).toHaveAttribute("src", "/guest?from=Y01");
    expect(
      times()
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(SCENES.map((scene) => scene.label));
    expect(time("첫마디")).toHaveAttribute("aria-pressed", "true");
  });

  it("때를 누르면 실제 밤이 그 장면까지 가고 손님 화면도 옮겨 간다", async () => {
    const { user } = await openTogether();
    await user.click(time("가는 길에 만석"));
    await waitFor(() => expect(time("가는 길에 만석")).toHaveAttribute("aria-pressed", "true"));
    expect(mockState().shops.H.state).toBe("full");
    expect(screen.getByTitle("사장님 화면")).toHaveAttribute("src", "/owner");
    expect(screen.getByTitle("손님 화면")).toHaveAttribute("src", "/guest?from=Y01&shop=H");

    await user.click(time("도착"));
    await waitFor(() =>
      expect(screen.getByTitle("손님 화면")).toHaveAttribute("src", "/v/N?from=Y01"),
    );
    expect(screen.getByRole("heading", { name: "밤골국수 계산대 QR" })).toBeInTheDocument();
  });

  it("상인회의 아침에는 두 휴대폰 대신 상인회 화면을 띄우고, 매출로 돌아갈 수 있다", async () => {
    const { user } = await openTogether();
    await user.click(time("상인회의 아침"));
    expect(await screen.findByTitle("상인회 화면")).toHaveAttribute("src", "/office?tab=morning");
    expect(screen.queryByTitle("사장님 화면")).not.toBeInTheDocument();
    expect(screen.queryByTitle("손님 화면")).not.toBeInTheDocument();

    await user.click(time("밤 끝, 매출"));
    expect(await screen.findByTitle("사장님 화면")).toHaveAttribute("src", "/owner");
    expect(mockState().epoch).toBe(1);
  });

  it("4집으로 저장한 약속은 묻지 않고 바꾸는 일 없이 함께 열지 않는 결과로 간다", async () => {
    const { user } = await openTogether();
    drivePledge("H", 4);
    await user.click(time("함께 열지 결정"));
    expect(await screen.findByText(/달밤한식당은 함께 열지 않아요/)).toBeInTheDocument();
    expect(mockState().shops.H.need).toBe(4);
    expect(mockState().confirmed_ids).toEqual([]);
  });

  it("뒤로 가는 때는 기록이 사라진다고 먼저 묻고, 그만두면 그대로 둔다", async () => {
    const { user } = await openTogether();
    await user.click(time("손님 받는 중"));
    await waitFor(() => expect(time("손님 받는 중")).toHaveAttribute("aria-pressed", "true"));

    await user.click(time("조건 저장"));
    const sheet = await screen.findByRole("dialog");
    expect(sheet).toHaveTextContent("지금 밤의 기록이 사라지고");
    await user.click(within(sheet).getByRole("button", { name: "그만두기" }));
    expect(mockState().phase).toBe("operating");

    await user.click(time("조건 저장"));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "다시 만들기" }),
    );
    await waitFor(() => expect(time("조건 저장")).toHaveAttribute("aria-pressed", "true"));
    expect(mockState().phase).toBe("collecting");
    expect(mockState().epoch).toBe(2);
  });

  it("야장 붐빔과 안내 멈춤은 실제 밤의 상태를 바꾼다", async () => {
    const { user } = await openWithTools();
    const tools = within(screen.getByRole("group", { name: "시연 조작" }));
    const crowd = tools.getByRole("button", { name: "야장 붐빔" });
    expect(crowd).toHaveAttribute("aria-pressed", "false");
    await user.click(crowd);
    await waitFor(() => expect(crowd).toHaveAttribute("aria-pressed", "true"));
    expect(mockState().crowd_level).toBe("보통");

    const stop = tools.getByRole("button", { name: "안내 멈춤" });
    await user.click(stop);
    await waitFor(() => expect(stop).toBeDisabled());
    expect(stop).toHaveAttribute("aria-pressed", "true");
    expect(mockState().stopped).toBe(true);
  });

  it("흑백, 침침한 눈은 하나만 켜지고 태블릿을 고르면 세로로가 나타난다", async () => {
    const { user } = await openWithTools();
    const tools = within(screen.getByRole("group", { name: "시연 조작" }));
    await user.click(tools.getByRole("button", { name: "흑백" }));
    expect(tools.getByRole("button", { name: "흑백" })).toHaveAttribute("aria-pressed", "true");
    await user.click(tools.getByRole("button", { name: "침침한 눈" }));
    expect(tools.getByRole("button", { name: "흑백" })).toHaveAttribute("aria-pressed", "false");
    expect(tools.getByRole("button", { name: "침침한 눈" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    expect(tools.queryByRole("button", { name: "세로로" })).not.toBeInTheDocument();
    await user.click(tools.getByRole("button", { name: "사장님 태블릿" }));
    expect(tools.getByRole("button", { name: "휴대폰" })).toHaveAttribute("aria-pressed", "false");
    await user.click(tools.getByRole("button", { name: "세로로" }));
    expect(tools.getByRole("button", { name: "세로로" })).toHaveAttribute("aria-pressed", "true");
  });

  it("밤 화면 밝게는 이 기기의 밝기를 바꾸고 첫 화면은 조작판에서 나간다", async () => {
    const { user } = await openWithTools();
    const light = screen.getByRole("button", { name: "밤 화면 밝게" });
    await user.click(light);
    expect(light).toHaveAttribute("aria-pressed", "true");
    expect(useSession.getState().light).toBe(true);
    useSession.setState({ light: false });
    await user.click(screen.getByRole("button", { name: "첫 화면" }));
    expect(leave).toHaveBeenCalledOnce();
  });

  it("안내를 멈춘 밤도 첫마디를 누르면 물어본 뒤 새로 시작한다", async () => {
    const { user } = await openWithTools();
    await user.click(time("손님 받는 중"));
    await waitFor(() => expect(time("손님 받는 중")).toHaveAttribute("aria-pressed", "true"));
    await user.click(screen.getByRole("button", { name: "안내 멈춤" }));
    expect(await screen.findByText(/위쪽의 “첫마디”를 누르면 다시 안내해요/)).toBeInTheDocument();

    await user.click(time("첫마디"));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "다시 만들기" }),
    );
    await waitFor(() => expect(time("첫마디")).toHaveAttribute("aria-pressed", "true"));
    expect(mockState().phase).toBe("collecting");
    expect(mockState().stopped).toBe(false);
    expect(screen.getByTitle("사장님 화면")).toHaveAttribute("src", "/owner?first=1");
  });
});
