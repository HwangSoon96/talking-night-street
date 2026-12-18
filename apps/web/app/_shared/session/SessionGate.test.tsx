/* oxlint-disable jsx-a11y/aria-role -- 컴포넌트의 role prop은 ARIA role이 아니라 사용자 역할이다 */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { act, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { makeQueryClient } from "@/app/_shared/api/queryClient";
import { useGuide } from "@/app/_shared/api/queries";
import { useSession } from "./store";
import { server } from "@/mocks/node";
import { BASE, envelope, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { SessionGate } from "./SessionGate";

describe("SessionGate", () => {
  it("준비되면 children을 그린다", async () => {
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { session: signedIn },
    );

    expect(await screen.findByText("손님 화면")).toBeInTheDocument();
  });

  it("세션이 없으면 시연 시작 화면으로 가는 링크를 보인다", async () => {
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
    );

    expect(await screen.findByText("시연 시작 화면에서 시작해 주세요")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /시연 시작/ })).toHaveAttribute("href", "/");
    expect(screen.queryByText("손님 화면")).not.toBeInTheDocument();
  });

  it("참여하는 동안 알린다", async () => {
    server.use(http.post(`${BASE}/demo/join`, () => new Promise(() => undefined)));

    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=sp1&invite=inv1" },
    );

    expect(await screen.findByRole("status")).toHaveTextContent("골목에 들어가고 있어요");
  });

  it("참여가 실패하면 다시 시도 버튼을 보이고 누르면 다시 참여한다", async () => {
    let calls = 0;
    server.use(
      http.post(`${BASE}/demo/join`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 })
          : HttpResponse.json(
              envelope({ space: "sp1", role: "guest", role_token: "t", shop_id: null }),
            );
      }),
    );
    const { user } = renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=sp1&invite=inv1" },
    );

    await user.click(await screen.findByRole("button", { name: "다시 시도" }));

    expect(await screen.findByText("손님 화면")).toBeInTheDocument();
  });

  it("참여가 401이면 QR이 오래됐다고 알리고 시연 시작 화면으로 가는 링크를 보인다", async () => {
    server.use(
      http.post(`${BASE}/demo/join`, () =>
        HttpResponse.json({ code: "UNAUTHORIZED", message: "x" }, { status: 401 }),
      ),
    );
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=sp1&invite=old" },
    );

    expect(
      await screen.findByText("QR이 오래됐어요. 시연 화면의 QR을 다시 찍어 주세요"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /시연 시작/ })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: "다시 시도" })).not.toBeInTheDocument();
  });

  it("조회가 403 INVALID_TOKEN이면 세션을 버리고 오래된 초대 코드가 거절되어 QR이 오래됐다고 알린다", async () => {
    server.use(
      http.get(`${BASE}/guide`, () =>
        HttpResponse.json({ code: "INVALID_TOKEN", message: "INVALID_TOKEN" }, { status: 403 }),
      ),
      http.post(`${BASE}/demo/join`, () =>
        HttpResponse.json({ code: "INVALID_INVITE", message: "INVALID_INVITE" }, { status: 403 }),
      ),
    );
    function Guide() {
      useGuide({ from: "야장" });
      return <p>손님 화면</p>;
    }
    renderApp(
      <SessionGate role="guest">
        <Guide />
      </SessionGate>,
      { session: signedIn },
    );

    expect(
      await screen.findByText("QR이 오래됐어요. 시연 화면의 QR을 다시 찍어 주세요"),
    ).toBeInTheDocument();
    expect(useSession.getState().sessions.guest).toBeUndefined();
  });

  it("참여가 403이어도 QR이 오래됐다고 알린다", async () => {
    server.use(
      http.post(`${BASE}/demo/join`, () =>
        HttpResponse.json({ code: "FORBIDDEN", message: "x" }, { status: 403 }),
      ),
    );
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=sp1&invite=old" },
    );

    expect(
      await screen.findByText("QR이 오래됐어요. 시연 화면의 QR을 다시 찍어 주세요"),
    ).toBeInTheDocument();
  });

  const closedSpaceReply = () =>
    HttpResponse.json({ code: "INVALID_SPACE", message: "INVALID_SPACE" }, { status: 403 });

  it("저장된 공간이 서버에서 사라졌으면 공간을 버리고 시작 화면으로 안내한다", async () => {
    server.use(http.post(`${BASE}/demo/join`, closedSpaceReply));
    renderApp(
      <SessionGate role="office">
        <p>상인회 화면</p>
      </SessionGate>,
      { url: "/office", session: { ...signedIn, sessions: {} } },
    );

    expect(await screen.findByText("시연 시작 화면에서 시작해 주세요")).toBeInTheDocument();
    expect(useSession.getState().spaceId).toBeNull();
  });

  it("찍은 QR의 공간이 사라졌으면 QR이 오래됐다고 알리고 쓰던 공간은 남긴다", async () => {
    let joins = 0;
    server.use(
      http.post(`${BASE}/demo/join`, () => {
        joins += 1;
        return closedSpaceReply();
      }),
    );
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=gone&invite=gone.guest", session: signedIn },
    );

    expect(
      await screen.findByText("QR이 오래됐어요. 시연 화면의 QR을 다시 찍어 주세요"),
    ).toBeInTheDocument();
    expect(useSession.getState().spaceId).toBe("sp1");
    expect(joins).toBe(1);
  });

  it("실패한 뒤 세션이 생기면 실패 화면을 벗어나 화면을 보인다", async () => {
    server.use(
      http.post(`${BASE}/demo/join`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "x" }, { status: 500 }),
      ),
    );
    renderApp(
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>,
      { url: "/guest?space=sp1&invite=inv1" },
    );
    await screen.findByRole("button", { name: "다시 시도" });

    act(() =>
      useSession.setState({
        spaceId: "sp1",
        guestInvite: "inv1",
        sessions: { guest: { token: "t", shopId: null } },
      }),
    );

    expect(await screen.findByText("손님 화면")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "다시 시도" })).not.toBeInTheDocument();
  });

  describe("서버 HTML과 첫 클라이언트 그림", () => {
    const gate = (
      <SessionGate role="guest">
        <p>손님 화면</p>
      </SessionGate>
    );
    const withProviders = () => (
      <QueryClientProvider client={makeQueryClient({ retry: false })}>{gate}</QueryClientProvider>
    );

    it.each([
      [
        "세션이 있을 때",
        { spaceId: "sp1", guestInvite: "inv1", sessions: { guest: { token: "t", shopId: null } } },
      ],
      ["세션이 없을 때", {}],
    ])("%s 브라우저가 되기 전에는 늘 골목에 들어가고 있다고 그린다", async (_label, session) => {
      useSession.setState(session);
      const html = renderToString(withProviders());
      expect(html).toContain("골목에 들어가고 있어요");
      expect(html).not.toContain("손님 화면");
      expect(html).not.toContain("시연 시작 화면");

      const container = document.createElement("div");
      container.innerHTML = html;
      document.body.appendChild(container);
      const mismatches: unknown[] = [];
      await act(async () => {
        hydrateRoot(container, withProviders(), {
          onRecoverableError: (error) => mismatches.push(error),
        });
      });

      expect(mismatches).toEqual([]);
      container.remove();
    });
  });
});
