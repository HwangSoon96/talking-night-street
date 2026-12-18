import { http, HttpResponse } from "msw";
import { StrictMode, useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { request } from "@/app/_shared/api/client";
import type { Reset } from "@/app/_shared/api/types";
import { SessionGate } from "@/app/_shared/session/SessionGate";
import { useSession } from "@/app/_shared/session/store";
import { server } from "@/mocks/node";
import { drivePledge, driveStep, mockState } from "@/mocks/drive";
import { BASE } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import { ArrivalScreen } from "./ArrivalScreen";

function guestCredentials() {
  const { spaceId, deviceId, sessions } = useSession.getState();
  return { spaceId: spaceId ?? "", deviceId, token: sessions.guest?.token ?? "" };
}

async function pollOnce() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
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

function arrivalLinks() {
  return mockState().links.filter((row) => row.step === "arrive");
}

function openShops() {
  drivePledge("N", 0);
  drivePledge("S", 1);
  drivePledge("C", 2);
  drivePledge("H", 3);
  driveStep("settle");
  driveStep("open");
}

async function openedNight() {
  await signInAs("guest");
  openShops();
}

function renderArrival(code: string, url: string) {
  return renderApp(
    <SessionGate role="guest">
      <ArrivalScreen code={code} />
    </SessionGate>,
    { url },
  );
}

describe("도착 확인 화면", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("첫 도착이면 잘 오셨어요와 혜택을 크게 보이고 도착을 한 번 적는다", async () => {
    await openedNight();
    renderArrival("N", "/v/N?from=yajang");
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(screen.getByText(/예약이나 결제가 아니에요/)).toBeInTheDocument();
    expect(
      screen.getByText(/한 팀이 왔다고만 남겨요|어느 안내를 보고 오셨는지는 모른다고/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "드렸어요" })).toBeInTheDocument();
    expect(screen.getByText("음료 1잔")).toBeInTheDocument();
    expect(screen.getByText("사장님께 이 화면을 보여 주세요")).toBeInTheDocument();
    expect(screen.getByText("달빛상품권도 쓸 수 있어요")).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(1);
    expect(arrivalLinks()[0].to_shop).toBe("N");
  });

  it("두 번째로 찍으면 이미 확인됐어요라고 알리고 두 번 세지 않는다", async () => {
    await openedNight();
    await request("POST", "/link", {
      credentials: guestCredentials(),
      body: {
        request_id: "pre",
        epoch: mockState().epoch,
        step: "arrive",
        from: "yajang",
        to_shop: "N",
      },
    });
    renderArrival("qr-N", "/v/qr-N?from=yajang");
    expect(await screen.findByRole("heading", { name: "이미 확인됐어요" })).toBeInTheDocument();
    expect(screen.getByText(/두 번 세지 않아요/)).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(1);
  });

  it("길 찾기 없이 왔으면 어느 안내를 보고 왔는지는 모른다고 적는다", async () => {
    await openedNight();
    renderArrival("N", "/v/N");
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(screen.getByText(/어느 안내를 보고 오셨는지는 모른다고 적어요/)).toBeInTheDocument();
    expect(mockState().links[0].from).toBe("unknown");
  });

  it("길 찾기를 거쳐 왔으면 한 팀이 왔다고만 남긴다고 적는다", async () => {
    await openedNight();
    await request("POST", "/link", {
      credentials: guestCredentials(),
      body: {
        request_id: "r1",
        epoch: mockState().epoch,
        step: "route",
        from: "yajang",
        to_shop: "N",
      },
    });
    renderArrival("N", "/v/N?from=yajang");
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(screen.getByText(/한 팀이 왔다고만 남겨요/)).toBeInTheDocument();
  });

  it("주문 가능 목록에 없는 가게는 이름만 보이고 받기 버튼이 없다", async () => {
    await signInAs("guest");
    renderArrival("C", "/v/C");
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(screen.getByText("늦은밤카페")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "드렸어요" })).not.toBeInTheDocument();
  });

  it("모르는 코드는 우리 골목 것이 아니라고 알린다", async () => {
    renderApp(<ArrivalScreen code="ZZ" />, { url: "/v/ZZ" });
    expect(
      await screen.findByRole("heading", { name: "이 QR은 우리 골목 것이 아니에요" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "골목 다른 집 보기" })).toHaveAttribute(
      "href",
      "/guest",
    );
  });

  it("보내기가 실패하면 다시 시도할 수 있고 성공하면 한 번만 적힌다", async () => {
    await openedNight();
    let calls = 0;
    server.use(
      http.post(`${BASE}/link`, () => {
        calls += 1;
        return calls === 1 ? HttpResponse.json({ detail: "boom" }, { status: 500 }) : undefined;
      }),
    );
    const { user } = renderArrival("N", "/v/N?from=yajang");
    expect(await screen.findByRole("alert")).toHaveTextContent("도착을 적지 못했어요");
    await user.click(screen.getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(1);
  });

  it("StrictMode에서도 도착을 한 번만 보낸다", async () => {
    await openedNight();
    let sent = 0;
    server.use(
      http.post(`${BASE}/link`, () => {
        sent += 1;
        return undefined;
      }),
    );
    renderApp(
      <StrictMode>
        <SessionGate role="guest">
          <ArrivalScreen code="N" />
        </SessionGate>
      </StrictMode>,
      { url: "/v/N?from=yajang" },
    );
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sent).toBe(1);
  });

  it("화면이 다시 만들어져도 도착을 다시 보내지 않는다", async () => {
    await openedNight();
    let sent = 0;
    server.use(
      http.post(`${BASE}/link`, () => {
        sent += 1;
        return undefined;
      }),
    );
    function Remounting() {
      const [generation, setGeneration] = useState(0);
      return (
        <>
          <button onClick={() => setGeneration(generation + 1)}>다시 그리기</button>
          <ArrivalScreen key={generation} code="N" />
        </>
      );
    }
    const { user } = renderApp(
      <SessionGate role="guest">
        <Remounting />
      </SessionGate>,
      { url: "/v/N?from=yajang" },
    );
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다시 그리기" }));
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sent).toBe(1);
  });

  it("드렸어요를 누르면 받은 화면으로 바뀌고, 시간이 지나거나 새로고침해도 받은 시각이 그대로다", async () => {
    await openedNight();
    const first = renderArrival("N", "/v/N?from=yajang");
    await first.user.click(await screen.findByRole("button", { name: "드렸어요" }));
    expect(await screen.findByRole("heading", { name: "음료 1잔을 받았어요" })).toBeInTheDocument();
    const receivedAt = screen.getByText(/에 사장님이 확인했어요/).textContent ?? "";
    driveStep("wait");
    await pollOnce();
    expect(screen.getByText(receivedAt)).toBeInTheDocument();
    first.unmount();

    renderArrival("N", "/v/N?from=yajang");
    expect(await screen.findByRole("heading", { name: "음료 1잔을 받았어요" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "드렸어요" })).not.toBeInTheDocument();
  });

  it("골목 다른 집 보기는 가게 id를 출발지로 넘긴다", async () => {
    await openedNight();
    renderArrival("N", "/v/N?from=yajang");
    const link = await screen.findByRole("link", { name: "골목 다른 집 보기" });
    expect(link).toHaveAttribute("href", "/guest?from=N");
  });

  it("주민이 안내를 멈춰도 도착 화면은 보인다", async () => {
    await openedNight();
    driveStep("stop");
    renderArrival("N", "/v/N?from=yajang");
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument(),
    );
  });

  it("ABC-01 초기화된 뒤 열려 있던 도착 화면은 저절로 도착을 보내지 않고, 손님이 누르면 첫 도착으로 적는다", async () => {
    await openedNight();
    const { user } = renderArrival("N", "/v/N?from=yajang");
    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(1);

    await resetNight();
    expect(arrivalLinks()).toHaveLength(0);
    await pollOnce();

    const arrivedNow = await screen.findByRole("button", { name: "지금 도착했어요" });
    expect(screen.getByRole("heading", { name: "새 밤이 시작됐어요" })).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(0);

    await user.click(arrivedNow);

    expect(await screen.findByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
    expect(arrivalLinks()).toHaveLength(1);
  });

  it("초기화되면 이전 밤에 받은 혜택 표시도 지운다", async () => {
    await openedNight();
    const { user } = renderApp(
      <SessionGate role="guest">
        <ArrivalScreen code="N" />
      </SessionGate>,
      { url: "/v/N?from=yajang" },
    );
    await user.click(await screen.findByRole("button", { name: "드렸어요" }));
    expect(await screen.findByRole("heading", { name: "음료 1잔을 받았어요" })).toBeInTheDocument();

    await resetNight();
    openShops();
    await pollOnce();
    await user.click(await screen.findByRole("button", { name: "지금 도착했어요" }));

    expect(await screen.findByRole("button", { name: "드렸어요" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "음료 1잔을 받았어요" })).not.toBeInTheDocument();
  });

  it("조회가 끊긴 동안 마지막으로 확인한 내용이라고 알린다", async () => {
    await openedNight();
    renderArrival("N", "/v/N?from=yajang");
    await screen.findByRole("heading", { name: "잘 오셨어요" });
    expect(screen.queryByText(/인터넷이 끊겨/)).not.toBeInTheDocument();

    server.use(
      http.get(`${BASE}/guide`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
      ),
    );
    await pollOnce();

    expect(await screen.findByText(/인터넷이 끊겨 .* 확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "잘 오셨어요" })).toBeInTheDocument();
  });
});
