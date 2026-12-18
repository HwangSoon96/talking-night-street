import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MotionGlobalConfig } from "motion/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import { request } from "@/app/_shared/api/client";
import type { Linked } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { drivePledge, driveShopState, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { writeMock } from "@/mocks/store";
import { renderApp, signInAs } from "@/tests/render";
import { BASE, envelope } from "@/tests/fixtures";
import OfficeScreen from "./OfficeScreen";
import { reportOf } from "./report.fixture";

function show() {
  return renderApp(
    <Suspense fallback={null}>
      <OfficeScreen />
    </Suspense>,
    { url: "/office" },
  );
}

async function guestWrite<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const { spaceId, deviceId, sessions } = useSession.getState();
  const reply = await request<T>("POST", path, {
    credentials: { spaceId: spaceId ?? "", deviceId, token: sessions.guest?.token ?? "" },
    body: { request_id: crypto.randomUUID(), epoch: mockState().epoch, ...body },
  });
  return reply.data;
}

async function playNightToFinish() {
  await signInAs("host");
  drivePledge("H", 3);
  driveStep("settle");
  driveStep("open");
  driveStep("crowd");
  await signInAs("guest");
  driveShopState("H", "open");
  await guestWrite<Linked>("/link", { step: "select", from: "Y01", to_shop: "H" });
  driveShopState("H", "full");
  await guestWrite<Linked>("/link", { step: "route", from: "Y01", to_shop: "N" });
  await guestWrite<Linked>("/link", { step: "arrive", from: "Y01", to_shop: "N" });
  driveStep("finish");
  await signInAs("office");
}

function metricRow(name: string): HTMLElement {
  const header = screen.getByRole("rowheader", { name });
  const row = header.closest("tr");
  if (!row) throw new Error(`${name} 행이 없어요`);
  return row;
}

function keyNumber(key: string): HTMLElement {
  return screen.getByTestId(`key-${key}`);
}

describe("OfficeScreen: 상인회 보고서", () => {
  it("T7: 한 밤을 끝내면 길 찾기, 도착, 한식 미충족, 1팀 중 1팀을 보여 준다", async () => {
    await playNightToFinish();
    show();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "달밤한식당이 놓친 손님을 밤골국수가 이어받았어요",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "토요일 아침, 하룻밤" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(metricRow("길 찾기")).getByText("1건")).toBeInTheDocument();
    expect(within(metricRow("도착")).getByText("1건")).toBeInTheDocument();
    const unmet = keyNumber("unmet");
    expect(within(unmet).getByText("1건")).toBeInTheDocument();
    expect(within(unmet).getByText("한식 1건")).toBeInTheDocument();
    expect(within(keyNumber("alternative")).getByText("1팀 중 1팀")).toBeInTheDocument();
    expect(within(keyNumber("fulfillment")).getByText("4곳 중 4곳")).toBeInTheDocument();
  });

  it("T7: 골목 매출 합계와 그 밤의 혼잡을 보여 주고 가게별 매출은 어디에도 없다", async () => {
    await playNightToFinish();
    show();

    await screen.findByRole("heading", { name: "골목 매출 합계" });
    expect(within(keyNumber("sales")).getByText(/약 18만 원/)).toBeInTheDocument();
    expect(screen.getByText("야장 보통")).toBeInTheDocument();
    expect(screen.getByText("1.25배")).toBeInTheDocument();
    expect(screen.queryByText(/가게별 매출은 보여 드리지 않아요/)).toBeInTheDocument();
  });

  it("성사되지 않은 밤에는 함께 열지 않는다고 알리고 손님 링크를 권하지 않는다", async () => {
    await signInAs("host");
    drivePledge("H", 4);
    driveStep("settle");
    await signInAs("office");
    show();

    expect(
      await screen.findByRole("heading", { level: 1, name: "이번 금요일은 함께 열지 않아요" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/함께 여는 가게가 없어요/)).toBeInTheDocument();
    expect(screen.queryByText(/손님에게 이 링크를 알려 주세요/)).not.toBeInTheDocument();
    expect(screen.queryByText(/조건이 맞으면 수요일/)).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("0곳");
  });

  it("0건과 자료 없음을 구분한다", async () => {
    server.use(
      http.get(`${BASE}/night-summary`, () =>
        HttpResponse.json(
          envelope(
            reportOf({
              phase: "operating",
              arrivals: 0,
              routes: 0,
              unmet: {},
              lost_sessions: 0,
              alternative_arrivals: 0,
              alternative_rate: null,
              fulfillment_rate: null,
              alley_sales_total: null,
              night_crowd_summary: null,
              by_shop: { N: 0, S: 0, C: 0, H: 0 },
            }),
          ),
        ),
      ),
    );
    await signInAs("host");
    await signInAs("office");
    show();

    await screen.findByRole("rowheader", { name: "도착" });
    expect(within(metricRow("도착")).getByText("0건")).toBeInTheDocument();
    expect(within(metricRow("골목 매출 합계")).getByText("3곳부터 보여요")).toBeInTheDocument();
    expect(within(metricRow("약속을 지킨 가게")).getByText("자료 없음")).toBeInTheDocument();
    expect(within(metricRow("그 밤의 혼잡")).getByText("자료 없음")).toBeInTheDocument();
  });

  it("확정 가게가 3곳보다 적으면 가게별 도착을 숨기고 까닭을 적는다", async () => {
    await signInAs("host");
    drivePledge("H", 1);
    const state = mockState();
    state.shops.N.need = 1;
    state.shops.S.need = 9;
    state.shops.C.need = 9;
    writeMock(state);
    driveStep("settle");
    driveStep("open");
    await signInAs("office");
    show();

    const section = (await screen.findByRole("heading", { name: "가게별 도착" })).closest("li");
    if (!section) throw new Error("가게별 도착 구역이 없어요");
    expect(within(section).getAllByText("숨김").length).toBeGreaterThan(0);
    expect(within(section).getByText(/3곳보다 적어서/)).toBeInTheDocument();
  });

  it("확정 명단과 당일 공유 링크를 보여 주고 복사하면 복사했다고 알린다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    await signInAs("office");
    const { user } = show();

    await screen.findByRole("heading", { name: "손님에게 이 링크를 알려 주세요" });
    const { spaceId, guestInvite } = useSession.getState();
    const link = screen.getByTestId("share-url");
    expect(link.textContent).toContain("/guest?");
    expect(link.textContent).toContain(`space=${spaceId}`);
    expect(link.textContent).toContain(`invite=${guestInvite}`);
    expect(screen.getByRole("img", { name: "손님 화면 QR" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "확정 명단" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);

    await user.click(screen.getByRole("button", { name: "링크 복사하기" }));
    expect(await screen.findByText("복사했어요")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(link.textContent);
  });

  it("복사가 막히면 주소를 길게 눌러 복사하라고 알린다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    await signInAs("office");
    const { user } = show();
    await screen.findByRole("heading", { name: "손님에게 이 링크를 알려 주세요" });
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));

    await user.click(screen.getByRole("button", { name: "링크 복사하기" }));
    expect(await screen.findByText("주소를 길게 눌러 복사하세요")).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe(screen.getByTestId("share-url").textContent);
  });

  it("탭을 누르면 주소의 tab이 바뀌고 눌린 탭이 표시된다", async () => {
    await playNightToFinish();
    const { user } = show();
    await screen.findByRole("heading", { level: 1 });

    await user.click(screen.getByRole("button", { name: "금요일 밤, 영업 중" }));
    expect(window.location.search).toContain("tab=live");
    expect(screen.getByRole("button", { name: "금요일 밤, 영업 중" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("시간표 자료가 없으면 그래프 대신 자료 없음이라고 적는다", async () => {
    server.use(
      http.get(`${BASE}/night-summary`, () =>
        HttpResponse.json(envelope(reportOf({ timeline: null }))),
      ),
    );
    await signInAs("host");
    await signInAs("office");
    show();

    const section = (
      await screen.findByRole("heading", { name: "몇 시까지 먹을 수 있었나요" })
    ).closest("li");
    if (!section) throw new Error("구역이 없어요");
    expect(within(section).getByText("자료 없음")).toBeInTheDocument();
  });

  it("가게별 주문 시간표를 표로도 읽을 수 있다", async () => {
    await playNightToFinish();
    const { user } = show();
    await screen.findByRole("heading", { level: 1 });

    await user.click(await screen.findByText("시간표를 표로 보기"));
    const table = screen.getByRole("table", { name: "가게별 주문 시간표" });
    expect(within(table).getByRole("rowheader", { name: "밤골국수" })).toBeInTheDocument();
  });

  it("어젯밤 기록에서 읽을 것에 못 찾은 음식, 놓친 손님의 길을 보여 준다", async () => {
    await playNightToFinish();
    show();
    await screen.findByRole("heading", { level: 2, name: "어젯밤 기록에서 읽을 것" });

    const unmet = screen.getByRole("table", { name: "찾다 못 찾은 음식" });
    const korean = within(unmet).getByRole("rowheader", { name: "한식" }).closest("tr");
    if (!korean) throw new Error("한식 행이 없어요");
    expect(within(korean).getByText("1건")).toBeInTheDocument();
    expect(within(korean).getByText("만석")).toBeInTheDocument();
    expect(screen.getByText("국수, 분식, 카페는 0건이에요")).toBeInTheDocument();

    const chain = (
      await screen.findByRole("heading", { name: "놓친 손님은 어디로 갔나요" })
    ).closest("li");
    if (!chain) throw new Error("놓친 손님 줄이 없어요");
    expect(within(chain).getByText(/1팀 중 1팀이 다른 가게에 도착했어요/)).toBeInTheDocument();
    expect(within(chain).getByText("만석이 됐어요")).toBeInTheDocument();
    expect(within(chain).getByText("밤골국수 길 찾기")).toBeInTheDocument();
    expect(within(chain).getByText("도착했어요")).toBeInTheDocument();
  });

  it("세는 법, 공공데이터 꼬리표, 가상 자료라는 안내를 적는다", async () => {
    await playNightToFinish();
    show();
    await screen.findByRole("heading", { level: 1 });

    expect(screen.getByText("이렇게 세었어요")).toBeInTheDocument();
    expect(screen.getAllByText("공공데이터").length).toBeGreaterThan(0);
    expect(screen.getByText(/시연용 가상 자료예요/)).toBeInTheDocument();
  });

  it("불러오지 못하면 다시 보내기 버튼을 보여 준다", async () => {
    server.use(http.get(`${BASE}/night-summary`, () => HttpResponse.error()));
    await signInAs("host");
    await signInAs("office");
    show();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "다시 보내기" })).toBeInTheDocument(),
    );
  });

  it("끝난 밤은 먼저 볼 숫자마다 다음에 할 일을 시간표보다 앞에 적는다", async () => {
    await playNightToFinish();
    show();
    const title = await screen.findByRole("heading", { name: "먼저 볼 숫자와 다음에 할 일" });
    const schedule = screen.getByRole("heading", { level: 2, name: "12월 25일 금요일 밤" });

    expect(title.compareDocumentPosition(schedule)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    for (const key of ["alternative", "unmet", "fulfillment", "sales"])
      expect(within(keyNumber(key)).getByText("다음에 할 일")).toBeInTheDocument();
    expect(keyNumber("unmet")).toHaveTextContent("다음 밤에는 한식 가게를 한 곳 더 모아요");
  });

  it("끝난 밤은 보고서에 담긴 것, 나온 곳, 중요한 까닭을 숫자보다 먼저 설명한다", async () => {
    await playNightToFinish();
    show();
    const guide = await screen.findByRole("region", { name: "이 보고서는 왜 보나요" });
    const numbers = screen.getByRole("heading", { name: "먼저 볼 숫자와 다음에 할 일" });

    for (const term of ["무엇이 담겼나요", "어디서 나왔나요", "왜 중요한가요"])
      expect(within(guide).getByText(term)).toBeInTheDocument();
    expect(guide).toHaveTextContent("가상 기록");
    expect(guide.compareDocumentPosition(numbers)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("먼저 볼 숫자마다 나온 곳과 중요한 까닭을 적는다", async () => {
    await playNightToFinish();
    show();
    await screen.findByRole("heading", { name: "먼저 볼 숫자와 다음에 할 일" });

    for (const key of ["alternative", "unmet", "fulfillment", "sales"]) {
      expect(within(keyNumber(key)).getByText("어디서 나왔나요")).toBeInTheDocument();
      expect(within(keyNumber(key)).getByText("왜 중요한가요")).toBeInTheDocument();
    }
    expect(keyNumber("unmet")).toHaveTextContent("다른 음식을 먹으러 간 손님도 들어 있어요");
  });

  it("함께 열지 않은 밤에는 함께 연 밤의 보고서 설명을 보이지 않는다", async () => {
    await signInAs("host");
    drivePledge("H", 4);
    driveStep("settle");
    await signInAs("office");
    show();
    await screen.findByRole("heading", { level: 1, name: "이번 금요일은 함께 열지 않아요" });

    expect(screen.queryByText("이 보고서는 왜 보나요")).not.toBeInTheDocument();
  });

  it("확정된 밤은 손님에게 알릴 링크를 명단과 시간표보다 먼저 보여 준다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    await signInAs("office");
    show();
    const share = await screen.findByRole("heading", { name: "손님에게 이 링크를 알려 주세요" });
    const roster = screen.getByRole("heading", { name: "함께 열기로 한 가게" });

    expect(share.compareDocumentPosition(roster)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("조회가 끊기면 마지막으로 본 보고서 위에 끊겼다는 알림을 보인다", async () => {
    await playNightToFinish();
    const { queryClient } = show();
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(/인터넷이 끊겨 .*확인한 내용이에요/)).not.toBeInTheDocument();

    server.use(http.get(`${BASE}/night-summary`, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText(/인터넷이 끊겨 .*확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});

describe("OfficeScreen: 탭 전환", () => {
  it("탭을 바꾸면 새 내용이 바로 나오고 이전 내용은 누를 수 없는 채로 겹쳐 사라진다", async () => {
    await playNightToFinish();
    const { user } = show();
    const before = await screen.findByRole("rowheader", { name: "도착" });
    MotionGlobalConfig.skipAnimations = false;

    await user.click(screen.getByRole("button", { name: "수요일, 약속 확정" }));

    expect(before).toBeInTheDocument();
    expect(before.closest("[inert]")).not.toBeNull();
    await waitFor(() => expect(before).not.toBeInTheDocument());
  });
});
