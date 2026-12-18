import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { driveShopState, drivePledge, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { renderApp, signInAs } from "@/tests/render";
import { Landing } from "./Landing";

const realMatchMedia = window.matchMedia;

function setWideScreen() {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("min-width: 821px"),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList;
}

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

async function openConsole() {
  setWideScreen();
  await signInAs("host");
  const view = renderApp(<Landing />);
  await view.user.click(await screen.findByRole("button", { name: "시연 조작판 열기" }));
  await screen.findByRole("list", { name: "밤의 단계" });
  return view;
}

const phone = () => screen.getByRole("main", { name: "말하는 밤골목 첫 화면" });
const signOf = (name: string) => within(phone()).getByText(name).closest("li");
const press = async (user: { click: (element: Element) => Promise<void> }, name: RegExp) =>
  user.click(await screen.findByRole("button", { name }));

describe("첫 화면은 조작판의 밤을 그대로 보인다", () => {
  it("공간이 없으면 아직 연 집이 없으니 간판을 켜지 않는다", async () => {
    renderApp(<Landing />);
    await screen.findByRole("heading", { name: /화양사거리 골목이에요/ });
    for (const name of ["국수집", "분식집", "카페", "한식집"])
      expect(signOf(name)).toHaveTextContent("꺼짐");
    expect(phone()).toHaveTextContent("함께 열 집을 모으고 있어요");
  });

  it("단계를 넘기면 간판, 시각, 골목의 말이 함께 바뀐다", async () => {
    const { user } = await openConsole();
    drivePledge("H", 3);
    expect(signOf("국수집")).toHaveTextContent("꺼짐");

    await press(user, /함께 열기 확정하기/);
    await waitFor(() => expect(phone()).toHaveTextContent("네 집이 함께 열기로 했어요"));
    expect(signOf("국수집")).toHaveTextContent("꺼짐");

    await press(user, /영업 시작하기/);
    await waitFor(() => expect(signOf("국수집")).toHaveTextContent("켜짐"));
    expect(signOf("한식집")).toHaveTextContent("꺼짐");
    expect(phone()).toHaveTextContent("지금 세 집이 불을 켜 두었어요");
    expect(
      within(screen.getByRole("banner")).getByRole("button", { name: "밝게" }),
    ).toBeInTheDocument();

    await press(user, /밤 끝내기/);
    await waitFor(() => expect(signOf("국수집")).toHaveTextContent("꺼짐"));
    expect(phone()).toHaveTextContent("오늘 밤 안내는 끝났어요");
  });

  it("야장 붐빔과 안내 멈춤을 골목이 말한다", async () => {
    const { user } = await openConsole();
    drivePledge("H", 3);
    await press(user, /함께 열기 확정하기/);
    await press(user, /영업 시작하기/);
    await press(user, /야장 붐빔/);
    await waitFor(() => expect(phone()).toHaveTextContent("야장 쪽에 사람이 많아요"));

    await press(user, /안내 멈춤/);
    await waitFor(() => expect(phone()).toHaveTextContent("안내를 멈췄어요"));
    expect(phone()).not.toHaveTextContent("불을 켜 두었어요");
  });

  it("비 예보를 켜면 첫 화면의 날씨도 비가 된다", async () => {
    const { user } = await openConsole();
    drivePledge("H", 3);
    await press(user, /함께 열기 확정하기/);
    await press(user, /비 예보/);
    await waitFor(() => expect(screen.getByRole("banner")).toHaveTextContent("비"));
  });

  it("연 집이 모두 만석이면 켜진 집이 없다고 말한다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    for (const id of ["N", "S", "C"]) driveShopState(id, "full");
    renderApp(<Landing />);
    await waitFor(() => expect(phone()).toHaveTextContent("지금 불을 켠 집이 없어요"));
  });
});

describe("확정하기 전 안내", () => {
  it("지금 확정하면 0곳일 때 사장님 약속을 먼저 저장하라고 알린다", async () => {
    await openConsole();
    expect(await screen.findByText(/지금 확정하면 함께 열 집이 없어요/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "사장님 화면에서 약속하기" })).toHaveAttribute(
      "href",
      "/owner",
    );
    expect(screen.getByRole("button", { name: "함께 열기 확정하기" })).toBeEnabled();
  });

  it("약속이 모이면 안내가 사라진다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    setWideScreen();
    const { user } = renderApp(<Landing />);
    await press(user, /시연 조작판 열기/);
    await screen.findByRole("button", { name: "함께 열기 확정하기" });
    expect(screen.queryByText(/함께 열 집이 없어요/)).not.toBeInTheDocument();
    expect(mockState().phase).toBe("collecting");
  });

  it("서버가 예상 집 수를 주지 않으면 안내하지 않는다", async () => {
    server.use(
      http.get("http://localhost:8000/api/demo/state", () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-22T18:00:00+09:00",
          data: {
            phase: "collecting",
            confirmed_ids: [],
            stopped: false,
            rainy: false,
            crowd_level: "여유",
            night: "2026-12-25",
            shops: [],
            guide_codes: [],
            arrival_codes: {},
          },
        }),
      ),
    );
    await openConsole();
    expect(await screen.findByRole("button", { name: "함께 열기 확정하기" })).toBeInTheDocument();
    expect(screen.queryByText(/함께 열 집이 없어요/)).not.toBeInTheDocument();
  });
});
