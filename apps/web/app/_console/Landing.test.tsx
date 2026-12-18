import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Activity, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSession } from "@/app/_shared/session/store";
import { server } from "@/mocks/node";
import { drivePledge, driveStep, mockState } from "@/mocks/drive";
import { renderApp, signInAs } from "@/tests/render";
import { Landing } from "./Landing";

const API = "http://localhost:8000/api";

function setScreenWidth(width: number) {
  window.matchMedia = (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    return {
      matches: min ? width >= Number(min[1]) : false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    } as MediaQueryList;
  };
}

async function openConsole(width = 400) {
  setScreenWidth(width);
  await signInAs("host");
  const view = renderApp(<Landing />);
  await screen.findByRole("list", { name: "밤의 단계" });
  return view;
}

const TALK_WAIT = { timeout: 6000 };

const spoken = (text: string) => (_: string, element: Element | null) =>
  element?.tagName === "P" && element.textContent?.startsWith(text) === true;

afterEach(() => {
  window.history.replaceState(null, "", "/");
  setScreenWidth(0);
  vi.restoreAllMocks();
});

describe("첫 화면", () => {
  it("공간이 없어도 골목이 먼저 인사하고 묻고, 세 대답을 보인다", async () => {
    setScreenWidth(400);
    renderApp(<Landing />);
    expect(
      await screen.findByRole("heading", { name: /화양사거리 골목이에요/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(spoken("오늘은 어떻게 오셨어요?"))).toBeInTheDocument();
    const replies = screen.getByRole("list", { name: "대답 고르기" });
    expect(
      within(replies)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["2차 갈 데 찾고 있어요", "저 여기서 가게 해요", "골목이 말을 해요?"]);
    expect(screen.queryByRole("button", { name: "이어서 하기" })).not.toBeInTheDocument();
  });

  it("공간이 없으면 조작판에 시연 시작하기가 있고, 누르면 공간을 만든다", async () => {
    setScreenWidth(400);
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "시연 시작하기" }));
    expect(await screen.findByRole("list", { name: "밤의 단계" })).toBeInTheDocument();
    expect(useSession.getState().spaceId).not.toBeNull();
    expect(mockState().space).not.toBeNull();
  });

  it("공간이 있으면 대화와 조작판이 바로 보인다", async () => {
    await openConsole();
    expect(screen.getByRole("heading", { name: /화양사거리 골목이에요/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "시연 시작하기" })).not.toBeInTheDocument();
  });

  it("조작판에서 공간을 만들지 못하면 다시 시도할 수 있다", async () => {
    setScreenWidth(400);
    server.use(http.post(`${API}/demo/spaces`, () => HttpResponse.error()));
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "시연 시작하기" }));
    const alert = await screen.findByRole("alert");
    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "다시 보내기" }));
    expect(await screen.findByRole("list", { name: "밤의 단계" })).toBeInTheDocument();
  });
});

describe("넓은 화면의 첫 화면", () => {
  it("QR과 조작판 펼치기가 없다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    renderApp(<Landing />);
    await screen.findByRole("heading", { name: /화양사거리 골목이에요/ });
    expect(screen.queryByRole("img", { name: /QR/ })).not.toBeInTheDocument();
    expect(screen.queryByText("시연 조작판 열기")).not.toBeInTheDocument();
  });
});

describe("넓은 화면의 대답", () => {
  const replies = () =>
    within(screen.getByRole("list", { name: "대답 고르기" }))
      .getAllByRole("button")
      .map((button) => button.textContent);

  it("같은 화면으로 가는 손님과 사장님을 하나로 묻고, 되물을 때도 그대로다", async () => {
    setScreenWidth(1440);
    const { user } = renderApp(<Landing />);
    await screen.findByRole("heading", { name: /화양사거리 골목이에요/ });
    expect(replies()).toEqual(["오늘 밤 골목을 보여 주세요", "골목이 말을 해요?"]);
    expect(screen.queryByRole("button", { name: "한 번에 보기" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "골목이 말을 해요?" }));
    await screen.findByRole("heading", { name: /알려 준 것만 말해요/ }, TALK_WAIT);
    expect(replies()).toEqual(["오늘 밤 골목을 보여 주세요"]);
  }, 15_000);
});

describe("골목과 나누는 첫 대화", () => {
  it("2차를 고르면 내 말이 올라가고, 골목이 답한 뒤 공간을 만들어 손님 화면으로 간다", async () => {
    setScreenWidth(400);
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "2차 갈 데 찾고 있어요" }));
    const talk = screen.getByRole("region", { name: "골목과 나누는 말" });
    expect(within(talk).getByText("2차 갈 데 찾고 있어요")).toBeInTheDocument();
    expect(within(talk).getByText("불 켜진 집을 보고 있어요")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "대답 고르기" })).not.toBeInTheDocument();
    expect(
      await within(talk).findByRole("heading", { name: /아직 안내 전이에요/ }, TALK_WAIT),
    ).toBeInTheDocument();
    await waitFor(
      () => expect(`${window.location.pathname}${window.location.search}`).toBe("/guest?from=Y01"),
      TALK_WAIT,
    );
    expect(useSession.getState().spaceId).not.toBeNull();
  }, 15_000);

  it("가게를 한다고 하면 사장님으로 반기고 사장님 화면으로 간다", async () => {
    const { user } = await openConsole(400);
    await user.click(screen.getByRole("button", { name: "저 여기서 가게 해요" }));
    expect(
      await screen.findByRole("heading", { name: /사장님이셨군요/ }, TALK_WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText(spoken("이번 금요일 이야기부터 할게요."))).toBeInTheDocument();
    await waitFor(() => expect(window.location.pathname).toBe("/owner"), TALK_WAIT);
  }, 15_000);

  it("다른 화면에 갔다가 돌아오면 저절로 다시 보내지 않고 처음부터 묻는다", async () => {
    function Visit() {
      const [visible, setVisible] = useState(true);
      return (
        <>
          <button onClick={() => setVisible(!visible)}>화면 바꾸기</button>
          <Activity mode={visible ? "visible" : "hidden"}>
            <Landing />
          </Activity>
        </>
      );
    }
    const { user } = renderApp(<Visit />);
    await user.click(await screen.findByRole("button", { name: "저 여기서 가게 해요" }));
    await waitFor(() => expect(window.location.pathname).toBe("/owner"), TALK_WAIT);

    await user.click(screen.getByRole("button", { name: "화면 바꾸기" }));
    await user.click(screen.getByRole("button", { name: "화면 바꾸기" }));

    expect(
      await screen.findByRole("heading", { name: /화양사거리 골목이에요/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "저 여기서 가게 해요" })).toBeVisible();
  }, 10_000);

  it("골목이 말을 해요를 누르면 누구의 말인지 밝히고 다시 묻는다", async () => {
    const { user } = await openConsole(400);
    await user.click(screen.getByRole("button", { name: "골목이 말을 해요?" }));
    expect(
      await screen.findByRole("heading", { name: /알려 준 것만 말해요/ }, TALK_WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText(spoken("그럼, 어떻게 오셨어요?"))).toBeInTheDocument();
    const replies = screen.getByRole("list", { name: "대답 고르기" });
    expect(within(replies).getAllByRole("button")).toHaveLength(2);
    expect(within(replies).queryByRole("button", { name: "골목이 말을 해요?" })).toBeNull();
    expect(window.location.pathname).toBe("/");
  }, 15_000);

  it("고른 뒤 공간을 만들지 못하면 휴대폰 화면에서 다시 보낼 수 있다", async () => {
    setScreenWidth(400);
    server.use(http.post(`${API}/demo/spaces`, () => HttpResponse.error()));
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "저 여기서 가게 해요" }));
    const alert = await screen.findByRole("alert", {}, TALK_WAIT);
    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "다시 보내기" }));
    await waitFor(() => expect(window.location.pathname).toBe("/owner"), TALK_WAIT);
  }, 15_000);
});

describe("서버에서 사라진 공간이 브라우저에 남아 있을 때", () => {
  const closedSpace = {
    spaceId: "gone",
    guestInvite: "gone.guest",
    ownerInvites: { N: "gone.N", S: "gone.S", C: "gone.C", H: "gone.H" },
    officeInvite: "gone.office",
    sessions: { host: { token: "gone-host", shopId: null } },
  };

  it("골목을 보여 달라고 하면 새 공간을 만들어 한 번에 보기로 들어간다", async () => {
    setScreenWidth(1440);
    const { user } = renderApp(<Landing />, { session: closedSpace });
    await user.click(await screen.findByRole("button", { name: "오늘 밤 골목을 보여 주세요" }));
    await waitFor(() => expect(window.location.search).toBe("?view=together"), TALK_WAIT);
    expect(mockState().space).not.toBeNull();
    expect(useSession.getState().spaceId).toBe(mockState().space);
    expect(screen.queryByText("밤의 상태를 불러오지 못했어요.")).not.toBeInTheDocument();
  }, 15_000);

  it("서버가 잠시 고장 난 것이면 공간을 버리지 않는다", async () => {
    setScreenWidth(400);
    server.use(
      http.get(`${API}/demo/state`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 503 }),
      ),
    );
    const { user } = renderApp(<Landing />, { session: closedSpace });
    await user.click(await screen.findByText("시연 조작판 열기"));
    expect(await screen.findByText("밤의 상태를 불러오지 못했어요.")).toBeInTheDocument();
    expect(useSession.getState().spaceId).toBe("gone");
  });
});

describe("지난번에 보던 밤이 브라우저에 남아 있을 때", () => {
  const askToSeeTheAlley = async () => {
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "오늘 밤 골목을 보여 주세요" }));
    return user;
  };
  const alleyOpened = () =>
    waitFor(() => expect(window.location.search).toBe("?view=together"), TALK_WAIT);

  it("끝난 밤이면 첫마디부터 새로 시작하고 지난 보고서는 남긴다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    driveStep("finish");
    const { space, epoch } = mockState();

    await askToSeeTheAlley();
    await alleyOpened();

    expect(mockState()).toMatchObject({ space, epoch: epoch + 1, phase: "collecting" });
    expect(mockState().archive).toHaveLength(1);
  }, 15_000);

  it("도중에 그만둔 밤이어도 첫마디부터 새로 시작한다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    const { epoch } = mockState();

    await askToSeeTheAlley();
    await alleyOpened();

    expect(mockState()).toMatchObject({ epoch: epoch + 1, phase: "collecting" });
  }, 15_000);

  it("아직 아무것도 하지 않은 밤이면 나눠 준 QR을 그대로 둔다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    const { epoch, guestInvite } = mockState();

    await askToSeeTheAlley();
    await alleyOpened();

    expect(mockState()).toMatchObject({ epoch, guestInvite });
  }, 15_000);

  const openShowAddress = () => renderApp(<Landing />, { url: "/?view=together" });
  const showTitle = () => screen.findByRole("heading", { name: "말하는 밤골목" }, TALK_WAIT);

  it("조작판 주소를 새 탭에서 바로 열어도 첫마디부터 새로 시작한다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    const { epoch } = mockState();

    openShowAddress();
    await showTitle();

    expect(mockState()).toMatchObject({ epoch: epoch + 1, phase: "collecting" });
  }, 15_000);

  it("조작판에서 새로고침하면 보던 밤을 이어 간다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    const first = openShowAddress();
    await showTitle();
    first.unmount();
    drivePledge("H", 3);
    driveStep("settle");
    const { epoch } = mockState();

    openShowAddress();
    await showTitle();

    expect(mockState()).toMatchObject({ epoch, phase: "confirmed" });
  }, 15_000);

  it("조작판 주소로 열다 새로 시작하지 못하면 지난 밤 대신 다시 보내기를 보인다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    server.use(http.post(`${API}/demo/reset`, () => HttpResponse.error()));
    const { user } = openShowAddress();
    const alert = await screen.findByRole("alert", {}, TALK_WAIT);
    expect(screen.queryByRole("heading", { name: "말하는 밤골목" })).not.toBeInTheDocument();
    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "다시 보내기" }));
    await showTitle();
    expect(mockState().phase).toBe("collecting");
  }, 15_000);

  it("휴대폰에서 사장님 화면으로 갈 때는 지난 밤을 지우지 않는다", async () => {
    setScreenWidth(400);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    const { epoch } = mockState();
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "저 여기서 가게 해요" }));
    await waitFor(() => expect(window.location.pathname).toBe("/owner"), TALK_WAIT);
    expect(mockState()).toMatchObject({ epoch, phase: "confirmed" });
  }, 15_000);

  it("손님 QR로 들어왔던 휴대폰이 가게를 한다고 하면 새 공간을 만들어 사장님 화면으로 간다", async () => {
    setScreenWidth(400);
    useSession.setState({
      spaceId: "joined-by-qr",
      guestInvite: "joined-by-qr.guest",
      ownerInvites: null,
      officeInvite: null,
      sessions: { guest: { token: "guest-token", shopId: null } },
    });
    const { user } = renderApp(<Landing />);
    await user.click(await screen.findByRole("button", { name: "저 여기서 가게 해요" }));
    await waitFor(() => expect(window.location.pathname).toBe("/owner"), TALK_WAIT);
    expect(useSession.getState().spaceId).not.toBe("joined-by-qr");
    expect(useSession.getState().ownerInvites).not.toBeNull();
  }, 15_000);

  it("새로 시작하지 못하면 지난 밤으로 들어가지 않고 다시 보낼 수 있다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    server.use(http.post(`${API}/demo/reset`, () => HttpResponse.error()));
    const user = await askToSeeTheAlley();
    const alert = await screen.findByRole("alert", {}, TALK_WAIT);
    expect(window.location.search).toBe("");
    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "다시 보내기" }));
    await alleyOpened();
    expect(mockState().phase).toBe("collecting");
  }, 15_000);

  it("서버가 진행자 토큰을 받아 주지 않으면 새 공간을 만든다", async () => {
    setScreenWidth(1440);
    await signInAs("host");
    const { space } = mockState();
    useSession.setState({ sessions: { host: { token: "stale-host", shopId: null } } });

    await askToSeeTheAlley();
    await alleyOpened();

    expect(mockState().space).not.toBe(space);
    expect(useSession.getState().spaceId).toBe(mockState().space);
  }, 15_000);
});

describe("시연 조작판", () => {
  it("단계 띠에서 지금 단계를 알리고 그 단계에 맞는 버튼만 보인다", async () => {
    const { user } = await openConsole();
    drivePledge("H", 3);
    const strip = screen.getByRole("list", { name: "밤의 단계" });
    expect(within(strip).getByText("모으는 중").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(screen.getByRole("button", { name: "함께 열기 확정하기" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "영업 시작하기" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "밤 끝내기" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /비 예보/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    await waitFor(() =>
      expect(within(strip).getByText("함께 열기 확정").closest("li")).toHaveAttribute(
        "aria-current",
        "step",
      ),
    );
    expect(screen.queryByRole("button", { name: "함께 열기 확정하기" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "영업 시작하기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /비 예보/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "영업 시작하기" }));
    expect(await screen.findByRole("button", { name: "밤 끝내기" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /비 예보/ })).not.toBeInTheDocument();
    expect(mockState().phase).toBe("operating");
  });

  it("야장 붐빔 토글은 지금 값을 글로 알리고 aria-pressed로 바뀐다", async () => {
    const { user } = await openConsole();
    const toggle = screen.getByRole("button", { name: /야장 붐빔/ });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveTextContent("지금 여유로워요");
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    expect(toggle).toHaveTextContent("지금 보통이에요");
  });

  it("안내 멈춤은 한 번 켜면 글로 켜짐을 알리고 다시 누를 수 없다", async () => {
    const { user } = await openConsole();
    const toggle = screen.getByRole("button", { name: /안내 멈춤/ });
    expect(toggle).toHaveTextContent("안내하고 있어요");
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    expect(toggle).toHaveTextContent("켜짐");
    expect(toggle).toHaveTextContent("안내를 멈췄어요");
    expect(toggle).toBeDisabled();
  });

  it("비 예보도 한 번 켜면 글로 켜짐을 알리고 다시 누를 수 없다", async () => {
    const { user } = await openConsole();
    drivePledge("H", 3);
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    const toggle = await screen.findByRole("button", { name: /비 예보/ });
    expect(toggle).toBeEnabled();
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    expect(toggle).toHaveTextContent("켜짐");
    expect(toggle).toBeDisabled();
  });

  it("확정된 가게가 없으면 영업 시작이 막힌다고 쉬운 말로 알리고 다시 보내기는 두지 않는다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    await user.click(await screen.findByRole("button", { name: "영업 시작하기" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("함께 열 가게가 아직 없어요");
    expect(within(alert).queryByRole("button", { name: "다시 보내기" })).not.toBeInTheDocument();
    expect(mockState().phase).toBe("confirmed");
  });

  it("단계가 맞지 않는다고 하면 지금 단계로 새로 맞추고 쉬운 말로 알린다", async () => {
    const { user } = await openConsole();
    server.use(
      http.post(`${API}/demo/step`, () =>
        HttpResponse.json({ code: "INVALID_PHASE", message: "INVALID_PHASE" }, { status: 400 }),
      ),
    );
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("지금 단계에서는 보낼 수 없어요");
    expect(within(alert).queryByRole("button", { name: "다시 보내기" })).not.toBeInTheDocument();
  });

  it("확정된 가게 이름과 가게별 상태를 글로 보인다", async () => {
    const { user } = await openConsole();
    expect(screen.getByText("아직 확정된 가게가 없어요")).toBeInTheDocument();
    drivePledge("H", 3);
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    const shops = await screen.findByRole("list", { name: "가게별 상태" });
    expect(within(shops).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(shops).toHaveTextContent(/주문 받는 중|아직 답이 없어요/);
  });

  it("단계 버튼이 실패하면 입력을 두고 다시 보내기를 보인다", async () => {
    const { user } = await openConsole();
    server.use(http.post(`${API}/demo/step`, () => HttpResponse.error()));
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    const alert = await screen.findByRole("alert");
    expect(mockState().phase).toBe("collecting");
    server.resetHandlers();
    await user.click(within(alert).getByRole("button", { name: "다시 보내기" }));
    await waitFor(() => expect(mockState().phase).toBe("confirmed"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("좁은 화면에서는 조작판이 펼치기 안에 있다", async () => {
    const { user } = await openConsole(400);
    const summary = screen.getByText("시연 조작판 열기");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    await user.click(summary);
    expect(summary.closest("details")).toHaveAttribute("open");
    expect(summary).toHaveTextContent("시연 조작판 닫기");
  });

  it("좁은 화면에서 열어 둔 조작판은 단계를 넘겨도 열려 있다", async () => {
    const { user } = await openConsole(400);
    drivePledge("H", 3);
    await user.click(screen.getByText("시연 조작판 열기"));
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    await screen.findByRole("button", { name: "영업 시작하기" });
    await user.click(screen.getByRole("button", { name: "영업 시작하기" }));
    await screen.findByRole("button", { name: "밤 끝내기" });
    await user.click(screen.getByRole("button", { name: "밤 끝내기" }));
    await screen.findByText("밤이 끝났어요. 처음부터 다시 할 수 있어요.");
    const summary = screen.getByText("시연 조작판 닫기");
    expect(summary.closest("details")).toHaveAttribute("open");
  });
});

describe("처음부터 다시", () => {
  it("확인창에서 그만두면 아무것도 지우지 않는다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    await screen.findByRole("button", { name: "영업 시작하기" });
    await user.click(screen.getByRole("button", { name: "처음부터 다시" }));
    const sheet = await screen.findByRole("dialog");
    expect(sheet).toHaveTextContent("처음부터 다시 할까요?");
    expect(sheet).toHaveTextContent("지금 밤의 기록이 사라져요");
    await user.click(within(sheet).getByRole("button", { name: "그만두기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockState().epoch).toBe(1);
    expect(mockState().phase).toBe("confirmed");
  });

  it("확인하면 두 번째 밤으로 바뀌고 모으는 중부터 다시 시작한다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("button", { name: "함께 열기 확정하기" }));
    await screen.findByRole("button", { name: "영업 시작하기" });
    await user.click(screen.getByRole("button", { name: "처음부터 다시" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "처음부터 하기" }),
    );
    await waitFor(() => expect(mockState().epoch).toBe(2));
    expect(await screen.findByRole("button", { name: "함께 열기 확정하기" })).toBeInTheDocument();
    const strip = screen.getByRole("list", { name: "밤의 단계" });
    expect(within(strip).getByText("모으는 중").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(useSession.getState().guestInvite).not.toBeNull();
  });

  it("초기화하면 이 기기의 손님·사장님·상인회 세션을 지우고 새 초대 코드를 저장한다", async () => {
    await signInAs("owner");
    await signInAs("guest");
    await signInAs("office");
    const { user } = await openConsole(500);
    const before = useSession.getState();
    expect(Object.keys(before.sessions).sort()).toEqual(["guest", "host", "office", "owner"]);
    await user.click(screen.getByRole("button", { name: "처음부터 다시" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "처음부터 하기" }),
    );
    await waitFor(() => expect(mockState().epoch).toBe(2));
    await waitFor(() => expect(useSession.getState().guestInvite).not.toBe(before.guestInvite));
    const after = useSession.getState();
    expect(Object.keys(after.sessions)).toEqual(["host"]);
    expect(after.ownerInvites?.H).toBe(mockState().ownerInvites.H);
    expect(after.ownerInvites?.H).not.toBe(before.ownerInvites?.H);
    expect(after.officeInvite).toBe(mockState().officeInvite);
  });

  it("새 공간을 만들면 다른 공간으로 바뀐다", async () => {
    const { user } = await openConsole();
    const before = useSession.getState().spaceId;
    await user.click(screen.getByRole("button", { name: "새 공간 만들기" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "새 공간 만들기" }),
    );
    await waitFor(() => expect(useSession.getState().spaceId).not.toBe(before));
    expect(useSession.getState().spaceId).not.toBeNull();
  });
});

describe("참여 QR", () => {
  it("손님용 주소는 Y01 출발과 공간, 초대를 담는다", async () => {
    await openConsole();
    const panel = screen.getByRole("tabpanel");
    const { spaceId, guestInvite } = useSession.getState();
    expect(within(panel).getByRole("img", { name: /손님용/ })).toBeInTheDocument();
    const address = within(panel).getByTestId("join-address").textContent ?? "";
    expect(address).toContain("/guest?from=Y01");
    expect(address).toContain(`space=${spaceId}`);
    expect(address).toContain(`invite=${guestInvite}`);
  });

  it("사장님용 주소는 고른 가게와 그 가게의 초대 코드를 담는다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("tab", { name: "사장님용" }));
    const { spaceId, ownerInvites, guestInvite } = useSession.getState();
    const first = screen.getByTestId("join-address").textContent ?? "";
    expect(first).toContain("/owner?shop=N");
    expect(first).toContain(`space=${spaceId}`);
    expect(first).toContain(`invite=${ownerInvites?.N}`);
    expect(first).not.toContain(`invite=${guestInvite}`);
    await user.click(screen.getByRole("radio", { name: /골목분식점/ }));
    const second = screen.getByTestId("join-address").textContent ?? "";
    expect(second).toContain("/owner?shop=S");
    expect(second).toContain(`invite=${ownerInvites?.S}`);
  });

  it("상인회용 주소는 상인회 초대 코드를 담는다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("tab", { name: "상인회용" }));
    const { spaceId, officeInvite } = useSession.getState();
    const address = screen.getByTestId("join-address").textContent ?? "";
    expect(address).toContain("/office?");
    expect(address).toContain(`space=${spaceId}`);
    expect(address).toContain(`invite=${officeInvite}`);
  });

  it("도착용 주소는 손님 초대 코드를 담는다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("tab", { name: "도착용" }));
    const { guestInvite } = useSession.getState();
    expect(screen.getByTestId("join-address").textContent).toContain(`invite=${guestInvite}`);
  });

  it("사장님용과 도착용으로 바꿀 수 있고 도착용은 가게를 고른다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("tab", { name: "사장님용" }));
    expect(screen.getByTestId("join-address").textContent).toContain("/owner?");
    await user.click(screen.getByRole("tab", { name: "도착용" }));
    expect(screen.getByTestId("join-address").textContent).toContain("/v/qr-N?");
    await user.click(screen.getByRole("radio", { name: /골목분식점/ }));
    expect(screen.getByTestId("join-address").textContent).toContain("/v/qr-S?");
  });

  it("주소 복사를 누르면 복사했다고 알린다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("button", { name: "주소 복사" }));
    expect(await screen.findByText("복사했어요")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toContain("/guest?from=Y01");
  });

  it("복사가 막히면 주소를 선택하고 길게 눌러 복사하라고 알린다", async () => {
    const { user } = await openConsole();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    await user.click(screen.getByRole("button", { name: "주소 복사" }));
    expect(await screen.findByText("주소를 길게 눌러 복사하세요")).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe(screen.getByTestId("join-address").textContent);
  });

  it("클립보드 기능이 없어도 길게 눌러 복사하라고 알린다", async () => {
    const { user } = await openConsole();
    vi.spyOn(navigator, "clipboard", "get").mockReturnValue(undefined as unknown as Clipboard);
    await user.click(screen.getByRole("button", { name: "주소 복사" }));
    expect(await screen.findByText("주소를 길게 눌러 복사하세요")).toBeInTheDocument();
  });

  it("다른 QR로 바꾸면 복사 알림이 사라진다", async () => {
    const { user } = await openConsole();
    await user.click(screen.getByRole("button", { name: "주소 복사" }));
    await screen.findByText("복사했어요");
    await user.click(screen.getByRole("tab", { name: "사장님용" }));
    expect(screen.queryByText("복사했어요")).not.toBeInTheDocument();
  });

  it("도착 QR 찍은 것처럼 열기는 같은 브라우저의 새 탭으로 연다", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { user } = await openConsole();
    await user.click(screen.getByRole("tab", { name: "도착용" }));
    await user.click(screen.getByRole("button", { name: "도착 QR 찍은 것처럼 열기" }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(String(open.mock.calls[0][0])).toMatch(/^\/v\/qr-N\?/);
  });
});

describe("알림 글", () => {
  it("다른 휴대폰과 이어지지 않는다고 알린다", async () => {
    await openConsole();
    expect(screen.getByText("다른 휴대폰과는 이어지지 않아요")).toBeInTheDocument();
  });

  it("출처를 적는다", async () => {
    await openConsole();
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("가상 자료");
    expect(note).toHaveTextContent("서울특별시");
    expect(note).toHaveTextContent("OpenStreetMap contributors");
    expect(note).toHaveTextContent("Phosphor Icons");
  });
});
