import { http, HttpResponse, delay } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { Toaster } from "sonner";
import { driveShopState, drivePledge, driveStep, mockState } from "@/mocks/drive";
import { server } from "@/mocks/node";
import { writeMock } from "@/mocks/store";
import { request } from "@/app/_shared/api/client";
import type { Reset } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { BASE } from "@/tests/fixtures";
import { renderApp, signInAs } from "@/tests/render";
import { DECIDED_NIGHT_SELECTOR } from "./decidedNightMark";
import { RECORDED_SALES_SELECTOR } from "./recordedSalesMark";
import { OwnerScreen } from "./OwnerScreen";

async function openOwner(prepare: () => void = () => undefined) {
  await signInAs("owner", "H");
  prepare();
  const view = renderApp(
    <>
      <OwnerScreen />
      <Toaster />
    </>,
  );
  return view;
}

function leaveOutH() {
  for (const shopId of ["N", "S", "C"]) drivePledge(shopId, 1);
}

function operate() {
  drivePledge("H", 2);
  driveStep("settle");
  driveStep("open");
}

async function resetNight(queryClient: { invalidateQueries(): Promise<unknown> }) {
  const { spaceId, deviceId, sessions } = useSession.getState();
  const reset = await request<Reset>("POST", "/demo/reset", {
    credentials: { spaceId: spaceId ?? "", deviceId, token: sessions.host?.token ?? "" },
    body: { request_id: crypto.randomUUID(), epoch: mockState().epoch },
  });
  const before = useSession.getState().sessions;
  useSession.getState().resetSpace(reset.data);
  for (const role of ["owner", "guest", "office"] as const) {
    const old = before[role];
    if (old) await signInAs(role, old.shopId ?? undefined);
  }
  await act(() => queryClient.invalidateQueries());
}

function countPosts(
  path: string,
  respond: () => Response | Promise<Response> = () => HttpResponse.error(),
) {
  const calls = { count: 0 };
  server.use(
    http.post(`${BASE}${path}`, () => {
      calls.count += 1;
      return respond();
    }),
  );
  return calls;
}

afterEach(() => {
  server.events.removeAllListeners();
});

function watchShopStateWrites(): { count: number } {
  const writes = { count: 0 };
  server.events.on("request:start", ({ request }) => {
    if (request.method === "POST" && new URL(request.url).pathname.endsWith("/shop-state")) {
      writes.count += 1;
    }
  });
  return writes;
}

describe("사장님 영업 화면 (/owner)", () => {
  it("문을 열기 전에는 간판이 꺼져 있고 열었어요를 누르면 손님을 받는다", async () => {
    const { user } = await openOwner(operate);
    expect(await screen.findByRole("heading", { name: "문을 여셨나요?" })).toBeInTheDocument();
    expect(screen.getAllByText("꺼짐").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "열었어요" }));

    expect(await screen.findByRole("heading", { name: "손님 받는 중" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("open");
  });

  it("손님 받는 중에는 길 찾기와 도착 수를 글로 보인다", async () => {
    await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    expect(await screen.findByText(/길 찾기 휴대폰 \d+대, 가게 QR \d+대/)).toBeInTheDocument();
    const board = screen.getByText("마지막 주문까지").closest("section");
    expect(board).toHaveTextContent(/\d+분/);
  });

  it("만석이에요를 누르면 간판을 끄고 QR을 보여 주며 다시 손님 받기로 되돌린다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await user.click(await screen.findByRole("button", { name: "만석이에요" }));

    expect(await screen.findByRole("heading", { name: "간판을 껐어요" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("full");

    await user.click(screen.getByRole("button", { name: "손님에게 QR 보여 주기" }));
    expect(await screen.findByRole("img", { name: /QR/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "닫기" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "다시 손님 받기" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "다시 손님 받기" }));
    expect(await screen.findByRole("heading", { name: "손님 받는 중" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("open");
  });

  it("재료가 떨어졌어요를 누르면 간판을 끈다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await user.click(await screen.findByRole("button", { name: "재료 떨어졌어요" }));

    expect(await screen.findByRole("heading", { name: "간판을 껐어요" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("soldout");
  });

  it("일찍 닫기는 확인창을 거치고 닫은 뒤에는 되돌리기가 없다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await user.click(await screen.findByRole("button", { name: "오늘은 일찍 닫을게요" }));

    const dialog = await screen.findByRole("dialog");
    expect(mockState().shops.H.state).toBe("open");
    await user.click(within(dialog).getByRole("button", { name: "아니요" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockState().shops.H.state).toBe("open");

    await user.click(screen.getByRole("button", { name: "오늘은 일찍 닫을게요" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "네, 닫을게요" }),
    );

    expect(await screen.findByRole("heading", { name: /오늘도 고생/ })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("closed");
    expect(screen.queryByRole("button", { name: /다시|되돌/ })).not.toBeInTheDocument();
  });

  it("못 여는 날은 확인창을 거친 뒤에야 쉰다고 알린다", async () => {
    const { user } = await openOwner(operate);
    await user.click(await screen.findByRole("button", { name: "오늘은 못 열어요" }));
    expect(mockState().shops.H.state).toBe("unknown");
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "네, 못 열어요" }),
    );

    expect(await screen.findByRole("heading", { name: "오늘은 쉬세요" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("cancelled");
  });

  it("다른 휴대폰이 먼저 바꾸면 알리고 지금 상태를 다시 불러온다 (409)", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await screen.findByRole("heading", { name: "손님 받는 중" });
    driveShopState("H", "full");
    server.use(
      http.post(`${BASE}/shop-state`, () =>
        HttpResponse.json({ code: "STALE_VERSION", message: "old" }, { status: 409 }),
      ),
    );

    await user.click(screen.getByRole("button", { name: "재료 떨어졌어요" }));

    expect(
      await screen.findByText("다른 휴대폰에서 먼저 바꿨어요. 지금 상태를 다시 불러왔어요"),
    ).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "간판을 껐어요" })).toBeInTheDocument();
  });

  it("인터넷이 끊기면 전해지지 않았다고 알리고 간판은 그대로 둔 채 다시 보낼 수 있다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await screen.findByRole("heading", { name: "손님 받는 중" });
    server.use(http.post(`${BASE}/shop-state`, () => HttpResponse.error(), { once: true }));

    await user.click(screen.getByRole("button", { name: "만석이에요" }));

    expect(
      await screen.findByText(/인터넷이 끊겨 손님에게 아직 전해지지 않았어요/),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "손님 받는 중" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("open");

    await user.click(screen.getByRole("button", { name: "다시 보내기" }));

    expect(await screen.findByRole("heading", { name: "간판을 껐어요" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("full");
  });

  it("응답을 기다리는 동안 두 번 눌러도 한 번만 보낸다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    const button = await screen.findByRole("button", { name: "만석이에요" });
    const calls = countPosts("/shop-state", async () => {
      await delay(150);
      return HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 });
    });

    await user.dblClick(button);

    await waitFor(() => expect(calls.count).toBe(1));
    expect(await screen.findByRole("button", { name: "만석이에요" })).toBeEnabled();
    expect(calls.count).toBe(1);
  });

  it("비 예보가 있으면 같은 모양의 두 버튼으로 묻고 열겠다고 하면 그대로 둔다", async () => {
    const { user } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
      driveStep("rain");
    });
    expect(
      await screen.findByRole("heading", { name: "오늘 밤 비 예보가 있어요. 그래도 여실까요?" }),
    ).toBeInTheDocument();
    const rest = screen.getByRole("button", { name: "오늘은 쉴게요" });
    const keep = screen.getByRole("button", { name: "네, 열게요" });
    expect(rest.className).toBe(keep.className);

    await user.click(keep);

    expect(await screen.findByRole("heading", { name: /함께 열어요/ })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("unknown");
  });

  it("비 예보에 쉴게요를 고르면 확인 뒤 취소로 기록한다", async () => {
    const { user } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
      driveStep("rain");
    });
    await user.click(await screen.findByRole("button", { name: "오늘은 쉴게요" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "네, 쉴게요" }),
    );

    expect(await screen.findByRole("heading", { name: "오늘은 쉬세요" })).toBeInTheDocument();
    expect(mockState().shops.H.state).toBe("cancelled");
  });

  it("성사에 들지 못하면 우리 가게 말고 몇 집이 모자랐는지 크게 알린다", async () => {
    await openOwner(() => {
      driveStep("settle");
    });
    expect(
      await screen.findByRole("heading", { name: "이번 금요일은 함께 열지 못해요" }),
    ).toBeInTheDocument();
    const board = screen.getByText("우리 가게 말고 필요한").closest("section");
    expect(board).toHaveTextContent("4집이 안 모였어요");
    expect(screen.getByText("함께 열기로 정해진 집").parentElement).toHaveTextContent("0집");
    expect(screen.queryByRole("button", { name: "처음으로 돌아가기" })).not.toBeInTheDocument();
  });

  it("한 번에 보기 안에서 성사되지 않으면 조작판에 처음으로 돌아가기를 부탁한다", async () => {
    const postMessage = vi.fn<() => void>();
    const parent = vi
      .spyOn(window, "parent", "get")
      .mockReturnValue({ postMessage } as unknown as Window);
    const { user } = await openOwner(() => driveStep("settle"));
    await user.click(await screen.findByRole("button", { name: "처음으로 돌아가기" }));
    expect(postMessage).toHaveBeenCalledWith("night-street.start-over", window.location.origin);
    parent.mockRestore();
  });

  it("모인 집이 충분한데도 빠졌으면 모자랐다고 하지 않고 셈에서 빠졌다고 알린다", async () => {
    await openOwner(() => {
      leaveOutH();
      const night = mockState();
      night.shops.H.need = 3;
      night.shops.H.no_show_count = 2;
      writeMock(night);
      driveStep("settle");
    });
    expect(await screen.findByText("우리 가게는 이번 셈에서 빠졌어요")).toBeInTheDocument();
    expect(screen.queryByText(/안 모였어요/)).not.toBeInTheDocument();
  });

  it("성사에 들면 네 집이 함께 연다고 알린다", async () => {
    await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
    });
    expect(
      await screen.findByRole("heading", { name: "금요일 밤 네 집이 함께 열어요" }),
    ).toBeInTheDocument();
  });

  it("정해진 밤을 달력에 표시하고 확인한 뒤에도 남긴다", async () => {
    const { user } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
    });
    const calendar = await screen.findByRole("table", { name: "함께 여는 밤 달력" });
    expect(screen.getByText("12월 25일 금요일")).toBeInTheDocument();
    expect(screen.getByText("이틀 뒤예요")).toBeInTheDocument();
    expect(within(calendar).getByText("함께").closest("time")).toHaveAttribute(
      "datetime",
      "2026-12-25",
    );
    expect(within(calendar).getAllByText("후보")).toHaveLength(3);

    expect(document.querySelector(DECIDED_NIGHT_SELECTOR)).toBeNull();
    await user.click(screen.getByRole("button", { name: "네, 알겠어요" }));
    expect(document.querySelector(DECIDED_NIGHT_SELECTOR)).not.toBeNull();

    expect(await screen.findByRole("heading", { name: /다시 만나요/ })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "함께 여는 밤 달력" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "후보는 어떻게 정해요?" }));

    const answer = await screen.findByRole("log");
    await waitFor(() => expect(answer).toHaveTextContent(/금요일 1.25배, 토요일 1.24배/));
  });

  it("조건 화면에서 결정 화면으로 넘어간 뒤에도 후보 설명을 물을 수 있다", async () => {
    MotionGlobalConfig.skipAnimations = false;
    const { user, queryClient } = await openOwner(() => drivePledge("H", 2));
    await screen.findByRole("heading", { name: /수요일 밤 9시에 정해져요/ });
    driveStep("settle");
    await act(() => queryClient.refetchQueries());
    await user.click(await screen.findByRole("button", { name: "네, 알겠어요" }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: /정해져요/ })).not.toBeInTheDocument(),
    );
    await user.click(await screen.findByRole("button", { name: "후보는 어떻게 정해요?" }));
    const answer = await screen.findByRole("log");
    await waitFor(() => expect(answer).toHaveTextContent(/토요일 1.24배/));
  });

  it("첫마디에서 쉬기로 해도 그 자리에서 마음을 바꿔 저장까지 이어 갈 수 있다", async () => {
    const { user } = await openOwner();
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    expect(await screen.findByRole("heading", { name: /쉬어 가요/ })).toBeInTheDocument();
    expect(mockState().shops.H.resting).toBe(true);
    await user.click(screen.getByRole("button", { name: "다시 생각해 볼게요" }));
    await user.click(await screen.findByRole("button", { name: "3집으로 계산해 보기" }));
    const look = await screen.findByRole("button", { name: "3집 이상이면 열게요" });
    await waitFor(() => expect(look).toBeEnabled());
    await user.click(look);
    await user.click(await screen.findByRole("button", { name: "저장할게요" }));
    await waitFor(() => expect(mockState().shops.H.pledge).toMatchObject({ need: 3 }));
    expect(mockState().shops.H.resting).toBe(false);
  });

  it("조건을 고르다가 쉬기로 해도 쉬는 화면으로 넘어간다", async () => {
    const { user } = await openOwner();
    await user.click(await screen.findByRole("button", { name: "네, 계산해 주세요" }));
    await screen.findByText("몇 집이 함께 열면 여실까요?");
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    expect(await screen.findByRole("heading", { name: /쉬어 가요/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 생각해 볼게요" })).toBeEnabled();
  });

  it("쉬기로 한 사장님에게는 결정된 뒤 약속이 깨졌다고 말하지 않는다", async () => {
    const { user } = await openOwner();
    await user.click(await screen.findByRole("button", { name: "쉴게요" }));
    await screen.findByRole("heading", { name: /쉬어 가요/ });
    driveStep("settle");
    expect(
      await screen.findByText("이번 주는 쉬기로 하셨어요", undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/약속은 없던 일/)).not.toBeInTheDocument();
  }, 12_000);

  it("골목의 말을 누르면 묻기가 열리고 계산을 물어 답을 보인다", async () => {
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-23T21:00:00+09:00",
          data: {
            items: [
              {
                message_id: "m1",
                seq: 1,
                text: "영업 조건과 비용이 궁금하시면 계산해 드릴게요.",
                facts: [],
                actions: ["ask_estimate"],
              },
            ],
            next_seq: 1,
          },
        }),
      ),
    );
    const { user } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
    });
    await user.click(await screen.findByRole("button", { name: /계산해 드릴게요\. 묻기/ }));
    const answer = await screen.findByRole("log");
    expect(answer).toHaveTextContent("영업 조건과 비용을 계산해 주세요");
    await waitFor(() => expect(answer).toHaveTextContent("36,088원"));
    expect(screen.queryByText("골목의 말")).not.toBeInTheDocument();
  });

  it("함께 열지 못한 밤에는 달력을 보이지 않는다", async () => {
    await openOwner(() => driveStep("settle"));
    await screen.findByRole("heading", { name: "이번 금요일은 함께 열지 못해요" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it.each([
    ["없었어요", "더 연 비용에는 못 미쳤어요", "직원 수나 닫는 시간을 바꿔서"],
    ["3만~7만 원", "비용을 채웠는지는 아직 알 수 없어요", "금액을 또 적어 보고"],
    ["7만~15만 원", "어젯밤 더 연 시간은 손해가 아니에요", "같은 조건으로"],
  ])("매출 %s를 적으면 서버 판정 글과 다음에 할 일을 보인다", async (range, outcome, next) => {
    const { user } = await openOwner(() => {
      operate();
      driveStep("finish");
    });
    expect(await screen.findByText("사장님만 볼 수 있어요.")).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: range }));

    expect(await screen.findByText(outcome)).toBeInTheDocument();
    expect(screen.getByText("다음에 여실 때는").parentElement).toHaveTextContent(next);
    expect(document.querySelector(RECORDED_SALES_SELECTOR)).toBeInTheDocument();
  });

  async function ownerWithBriefing(briefing: string) {
    await signInAs("owner", "H");
    operate();
    driveStep("finish");
    const { spaceId, deviceId, sessions } = useSession.getState();
    const real = await request<Record<string, unknown>>("GET", "/owner", {
      credentials: { spaceId: spaceId ?? "", deviceId, token: sessions.owner?.token ?? "" },
    });
    server.use(
      http.get(`${BASE}/owner`, () =>
        HttpResponse.json({ ...real, data: { ...(real.data as object), briefing } }),
      ),
    );
    const view = renderApp(<OwnerScreen />);
    await view.user.click(await screen.findByRole("button", { name: "7만~15만 원" }));
    await screen.findByText("어젯밤 더 연 시간은 손해가 아니에요");
    return view;
  }

  it("매출을 적은 뒤 서버가 준 다음 밤 브리핑을 그대로 보인다", async () => {
    await ownerWithBriefing("지난밤 한식을 찾다 못 찾은 손님이 1팀 있었어요.");
    expect(screen.getByText("다음 밤에 알아 둘 것")).toBeInTheDocument();
    expect(
      screen.getByText(/지난밤 한식을 찾다 못 찾은 손님이 1팀 있었어요\./),
    ).toBeInTheDocument();
  });

  it("브리핑이 비어 있으면 다음 밤 영역을 그리지 않는다", async () => {
    await ownerWithBriefing("");
    expect(screen.queryByText("다음 밤에 알아 둘 것")).not.toBeInTheDocument();
  });

  function rainMessage() {
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-25T23:00:00+09:00",
          data: {
            items: [
              {
                message_id: "m1",
                seq: 1,
                text: "비 예보가 있어요. 영업을 유지할까요?",
                facts: [],
                actions: ["keep", "withdraw"],
              },
            ],
            next_seq: 1,
          },
        }),
      ),
    );
    const respond = { bodies: [] as Record<string, unknown>[] };
    server.use(
      http.post(`${BASE}/agent/respond`, async ({ request }) => {
        respond.bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          epoch: mockState().epoch,
          version: 1,
          now: "2026-12-25T23:00:00+09:00",
          data: { status: "ok", text: "유지했어요.", facts: [], actions: [] },
        });
      }),
    );
    return respond;
  }

  it("비 예보 알림은 그대로 열게요와 이번엔 빠질게요로 구분해 묻고 그대로 열게요는 바로 보낸다", async () => {
    const respond = rainMessage();
    const { user } = await openOwner(operate);
    expect(await screen.findByText(/비 예보가 있어요. 영업을 유지할까요/)).toBeInTheDocument();
    const keep = screen.getByRole("button", { name: "그대로 열게요" });
    const withdraw = screen.getByRole("button", { name: "이번엔 빠질게요" });
    expect(keep).not.toBe(withdraw);

    await user.click(keep);

    await waitFor(() =>
      expect(screen.queryByText(/비 예보가 있어요. 영업을 유지할까요/)).not.toBeInTheDocument(),
    );
    expect(respond.bodies).toHaveLength(1);
    expect(respond.bodies[0]).toMatchObject({ message_id: "m1", action: "keep" });
  });

  it("이번엔 빠질게요는 되돌릴 수 없어서 확인 창을 거친 뒤에만 보낸다", async () => {
    const respond = rainMessage();
    const { user } = await openOwner(operate);
    await user.click(await screen.findByRole("button", { name: "이번엔 빠질게요" }));

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "아니요" }));
    expect(respond.bodies).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "이번엔 빠질게요" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "네, 빠질게요" }),
    );

    await waitFor(() => expect(respond.bodies).toHaveLength(1));
    expect(respond.bodies[0]).toMatchObject({ message_id: "m1", action: "withdraw" });
  });

  it("목이 비 예보를 알리는 화면에서는 같은 물음을 한 번만 보인다", async () => {
    await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
      driveStep("rain");
    });
    await screen.findByRole("heading", { name: "오늘 밤 비 예보가 있어요. 그래도 여실까요?" });
    expect(screen.queryByRole("button", { name: "그대로 열게요" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "이번엔 빠질게요" })).not.toBeInTheDocument();
  });

  it("함께 열기에 들지 못한 가게는 영업 중에도 평소대로 닫으라고 알린다", async () => {
    await openOwner(() => {
      leaveOutH();
      driveStep("settle");
      driveStep("open");
    });
    expect(
      await screen.findByRole("heading", { name: "이번 금요일은 함께 열지 못해요" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "열었어요" })).not.toBeInTheDocument();
  });

  it("함께 열기에 들지 못한 가게에는 마감 뒤에도 매출을 묻지 않는다", async () => {
    await openOwner(() => {
      leaveOutH();
      driveStep("settle");
      driveStep("open");
      driveStep("finish");
    });
    expect(
      await screen.findByRole("heading", { name: "함께 연 밤이 아니었어요" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "없었어요" })).not.toBeInTheDocument();
  });

  it("문을 열기 전 간판의 큰 값은 꺼짐이고 손님에게 보이지 않는다고 적는다", async () => {
    await openOwner(operate);
    await screen.findByRole("heading", { name: "문을 여셨나요?" });
    const board = screen.getByText("우리 간판").closest("section");
    expect(board).toHaveTextContent("꺼짐");
    expect(screen.getByText("손님에게 보이지 않아요")).toBeInTheDocument();
  });

  it("만석 화면에서 돌려보낸 손님을 서버에 적고 돌려받은 합계를 보인다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
      driveShopState("H", "full");
    });
    await screen.findByRole("heading", { name: "간판을 껐어요" });
    expect(screen.getByText(/돌려보낸 손님 아직 안 적었어요/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "돌려보낸 손님 늘리기" }));
    expect(await screen.findByText("돌려보낸 손님 1팀")).toBeInTheDocument();
    expect(mockState().turnedAway).toBe(1);
  });

  it("매출은 나중에 적을 수 있고 적은 뒤에도 고칠 수 있다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
      driveStep("finish");
    });
    await user.click(await screen.findByRole("button", { name: "나중에 적을게요" }));
    expect(await screen.findByRole("heading", { name: /금액은 나중에/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "금액 적기" }));
    await user.click(await screen.findByRole("button", { name: "3만~7만 원" }));
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    expect(await screen.findByRole("button", { name: "나중에 적을게요" })).toBeInTheDocument();
  });

  it("열었어요를 누른 직후 0.9초 동안은 다른 상태 버튼을 눌러도 보내지 않는다", async () => {
    const { user } = await openOwner(operate);
    const writes = watchShopStateWrites();
    await user.click(await screen.findByRole("button", { name: "열었어요" }));
    const full = await screen.findByRole("button", { name: "만석이에요" });

    expect(full).toBeDisabled();
    await user.click(full);
    expect(writes.count).toBe(1);
    expect(mockState().shops.H.state).toBe("open");

    await waitFor(() => expect(screen.getByRole("button", { name: "만석이에요" })).toBeEnabled(), {
      timeout: 2000,
    });
    await user.click(screen.getByRole("button", { name: "만석이에요" }));
    expect(await screen.findByRole("heading", { name: "간판을 껐어요" })).toBeInTheDocument();
    expect(writes.count).toBe(2);
  });

  it("인터넷이 끊겨 실패한 직후에도 다시 보내기는 바로 된다", async () => {
    const { user } = await openOwner(operate);
    server.use(http.post(`${BASE}/shop-state`, () => HttpResponse.error(), { once: true }));
    await user.click(await screen.findByRole("button", { name: "열었어요" }));
    await user.click(await screen.findByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByRole("heading", { name: "손님 받는 중" })).toBeInTheDocument();
  });

  it("골목의 말에 답하다 끊기면 다시 보내기를 보이고 말은 그대로 둔다", async () => {
    server.use(
      http.get(`${BASE}/agent/messages`, () =>
        HttpResponse.json({
          epoch: 1,
          version: 1,
          now: "2026-12-25T23:00:00+09:00",
          data: {
            items: [
              {
                message_id: "m1",
                seq: 1,
                text: "비 예보가 있어요. 영업을 유지할까요?",
                facts: [],
                actions: ["keep"],
              },
            ],
            next_seq: 2,
          },
        }),
      ),
      http.post(`${BASE}/agent/respond`, () => HttpResponse.error()),
    );
    const { user } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await user.click(await screen.findByRole("button", { name: "그대로 열게요" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("button", { name: "다시 보내기" })).toBeInTheDocument();
    expect(screen.getByText(/비 예보가 있어요. 영업을 유지할까요/)).toBeInTheDocument();
  });

  it("매출 저장이 인터넷 때문에 실패하면 끊겼다고 적는다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveStep("finish");
    });
    server.use(http.post(`${BASE}/sales`, () => HttpResponse.error()));
    await user.click(await screen.findByRole("button", { name: "없었어요" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("인터넷이 끊겨");
  });

  it("매출 저장이 서버에서 실패하면 저장하지 못했다고 적는다", async () => {
    const { user } = await openOwner(() => {
      operate();
      driveStep("finish");
    });
    server.use(
      http.post(`${BASE}/sales`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
      ),
    );
    await user.click(await screen.findByRole("button", { name: "없었어요" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("저장하지 못했어요");
    expect(alert).not.toHaveTextContent("인터넷이 끊겨");
  });

  it("조회가 끊기면 마지막으로 본 화면 위에 끊겼다는 알림을 보인다", async () => {
    const { queryClient } = await openOwner(() => {
      operate();
      driveShopState("H", "open");
    });
    await screen.findByRole("heading", { name: "손님 받는 중" });
    expect(screen.queryByText(/인터넷이 끊겨 .*확인한 내용이에요/)).not.toBeInTheDocument();

    server.use(http.get(`${BASE}/owner`, () => HttpResponse.error()));
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText(/인터넷이 끊겨 .*확인한 내용이에요/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "손님 받는 중" })).toBeInTheDocument();

    server.resetHandlers();
    await act(() => queryClient.invalidateQueries());
    await waitFor(() =>
      expect(screen.queryByText(/인터넷이 끊겨 .*확인한 내용이에요/)).not.toBeInTheDocument(),
    );
  });

  it("처음부터 다시 하면 저장해 둔 약속도 지우고 첫 브리핑부터 시작한다", async () => {
    const { user, queryClient } = await openOwner();
    await user.click(await screen.findByRole("button", { name: "네, 계산해 주세요" }));
    await user.click(await screen.findByRole("button", { name: "4집 이상이면 열게요" }));
    await user.click(await screen.findByRole("button", { name: "저장할게요" }));
    await screen.findByRole("button", { name: "조건 바꾸기" });

    await resetNight(queryClient);

    expect(await screen.findByRole("button", { name: "네, 계산해 주세요" })).toBeInTheDocument();
    expect(screen.queryByText(/저장했어요/)).not.toBeInTheDocument();
  });

  it("처음부터 다시 하면 비 예보에 한 답도 잊고 다시 묻는다", async () => {
    const { user, queryClient } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
      driveStep("rain");
    });
    await user.click(await screen.findByRole("button", { name: "네, 열게요" }));
    await screen.findByRole("heading", { name: /함께 열어요/ });

    await resetNight(queryClient);
    act(() => {
      drivePledge("H", 2);
      driveStep("settle");
      driveStep("rain");
    });
    await act(() => queryClient.invalidateQueries());

    expect(
      await screen.findByRole("heading", { name: "오늘 밤 비 예보가 있어요. 그래도 여실까요?" }),
    ).toBeInTheDocument();
  });
});

describe("사장님 단계 이동", () => {
  it("확정에서 영업으로 넘어갈 때 이전 화면은 누를 수 없는 채로 겹쳐 사라진다", async () => {
    const { queryClient } = await openOwner(() => {
      drivePledge("H", 2);
      driveStep("settle");
    });
    await screen.findByRole("main");
    const confirmedScreen = screen.getByRole("main");
    MotionGlobalConfig.skipAnimations = false;

    driveStep("open");
    await act(() => queryClient.invalidateQueries());

    const opened = await screen.findByRole("button", { name: "열었어요" });
    expect(opened.closest("[inert]")).toBeNull();
    expect(confirmedScreen).toBeInTheDocument();
    expect(confirmedScreen.closest("[inert]")).not.toBeNull();
    await waitFor(() => expect(confirmedScreen).not.toBeInTheDocument());
  });
});
