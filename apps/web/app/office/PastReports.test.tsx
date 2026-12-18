import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import { useSession } from "@/app/_shared/session/store";
import { drivePledge, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { resetSpace } from "@/mocks/space";
import { writeMock } from "@/mocks/store";
import { BASE } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import OfficeScreen from "./OfficeScreen";

const PAST_URL = "/office?past=2026-12-25.1";

function show(url = "/office") {
  return renderApp(
    <Suspense fallback={null}>
      <OfficeScreen />
    </Suspense>,
    { url },
  );
}

async function finishThenReset() {
  await signInAs("host");
  drivePledge("H", 3);
  driveStep("settle");
  driveStep("open");
  driveStep("finish");
  const state = resetSpace(mockState());
  writeMock(state);
  useSession.setState({ officeInvite: state.officeInvite });
  await signInAs("office");
}

const picker = () => screen.findByRole("combobox", { name: "보고서 고르기" });

describe("OfficeScreen: 지난 보고서", () => {
  it("초기화한 뒤 지난 회차를 고르면 그 날짜와 수치를 보이고 주소에 남긴다", async () => {
    await finishThenReset();
    const { user } = show();
    await screen.findByRole("heading", { level: 1, name: "아직 함께 열 가게를 모으고 있어요" });
    expect(screen.getByTestId("report-period")).toHaveTextContent("12월 25일 금요일 밤, 2회차");

    await screen.findByRole("option", { name: "12월 25일 금요일 밤, 1회차" });
    await user.selectOptions(await picker(), "12월 25일 금요일 밤, 1회차");

    const row = (await screen.findByRole("rowheader", { name: "이행률" })).closest("tr");
    if (!row) throw new Error("이행률 행이 없어요");
    expect(within(row).getByText("4곳 중 3곳")).toBeInTheDocument();
    expect(screen.getByTestId("report-period")).toHaveTextContent("12월 25일 금요일 밤, 1회차");
    expect(window.location.search).toContain("past=2026-12-25.1");
    expect(await picker()).toHaveFocus();
  });

  it("지난 보고서에는 단계 탭과 공유 링크가 없다", async () => {
    await finishThenReset();
    show(`${PAST_URL}&tab=live`);
    await screen.findByRole("rowheader", { name: "이행률" });
    expect(screen.queryByRole("group", { name: "볼 화면 고르기" })).not.toBeInTheDocument();
    expect(screen.queryByText("손님에게 이 링크를 알려 주세요")).not.toBeInTheDocument();
  });

  it("지금 회차로 돌아오면 주소에서 지난 회차를 지운다", async () => {
    await finishThenReset();
    const { user } = show(PAST_URL);
    await screen.findByRole("rowheader", { name: "이행률" });
    await user.selectOptions(await picker(), "지금 회차");
    await screen.findByRole("heading", { level: 1, name: "아직 함께 열 가게를 모으고 있어요" });
    expect(window.location.search).not.toContain("past=");
  });

  it("막 끝난 지금 회차는 지난 보고서에 한 번 더 넣지 않는다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    driveStep("finish");
    await signInAs("office");
    show();
    expect(await screen.findByText(/아직 지난 보고서가 없어요/)).toBeInTheDocument();
    expect(within(await picker()).getAllByRole("option")).toHaveLength(1);
  });

  it("목록을 못 불러와도 지금 보고서는 보인다", async () => {
    server.use(http.get(`${BASE}/night-reports`, () => HttpResponse.error()));
    await finishThenReset();
    show();
    expect(await screen.findByText("지난 보고서 목록을 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("없는 회차의 주소로 들어오면 알리고 지금 회차로 돌아갈 수 있다", async () => {
    await finishThenReset();
    const { user } = show("/office?past=2026-12-25.9");
    expect(await screen.findByText("지난 보고서를 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PDF로 저장" })).toBeDisabled();
    await user.selectOptions(await picker(), "지금 회차");
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});

describe("OfficeScreen: PDF로 저장", () => {
  it("보고서가 보인 뒤 누르면 브라우저의 인쇄 창을 연다", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    await finishThenReset();
    const { user } = show(PAST_URL);
    await screen.findByRole("rowheader", { name: "이행률" });
    await user.click(screen.getByRole("button", { name: "PDF로 저장" }));
    expect(print).toHaveBeenCalledOnce();
  });

  it("인쇄하는 동안만 접어 둔 표를 펼친다", async () => {
    await finishThenReset();
    show(PAST_URL);
    const fold = (await screen.findByText("이렇게 세었어요")).closest("details");
    expect(fold).not.toHaveAttribute("open");
    window.dispatchEvent(new Event("beforeprint"));
    expect(fold).toHaveAttribute("open");
    fireEvent(window, new Event("afterprint"));
    await waitFor(() => expect(fold).not.toHaveAttribute("open"));
  });
});
