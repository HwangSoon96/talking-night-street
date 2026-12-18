/* oxlint-disable jsx-a11y/aria-role -- 컴포넌트의 role prop은 ARIA role이 아니라 사용자 역할이다 */
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { server } from "@/mocks/node";
import { BASE, envelope, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { useGuide } from "@/app/_shared/api/queries";
import { SESSION_STORAGE_KEY, useSession } from "./store";
import { useRoleSession } from "./useRoleSession";

function otherScreenSaves(token: string) {
  const saved = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}");
  saved.state.sessions.guest = { token, shopId: null };
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(saved));
}

function GuideProbe() {
  const guide = useGuide({ from: "Y01" });
  return <p>{guide.status}</p>;
}

function JoinProbe() {
  return <p>상태 {useRoleSession("guest").status}</p>;
}

function otherScreenResets() {
  const saved = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}");
  saved.state.ownerInvites = { H: "new-H" };
  saved.state.sessions = {};
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(saved));
}

describe("한 브라우저의 여러 화면이 함께 쓰는 세션", () => {
  it("이전 토큰이 거절돼도 다른 화면이 새로 받은 토큰은 지우지 않는다", async () => {
    server.use(
      http.get(`${BASE}/guide`, () => {
        otherScreenSaves("fresh-tok");
        return HttpResponse.json(
          { code: "INVALID_TOKEN", message: "INVALID_TOKEN" },
          { status: 403 },
        );
      }),
    );

    renderApp(<GuideProbe />, { session: signedIn });

    await waitFor(() => expect(useSession.getState().sessions.guest?.token).toBe("fresh-tok"));
  });

  it("다른 화면이 초기화한 뒤 이 화면이 세션을 저장해도 새 초대 코드를 덮어쓰지 않는다", () => {
    useSession.setState({ spaceId: "sp1", ownerInvites: { H: "old-H" }, sessions: {} });
    otherScreenResets();

    useSession.getState().saveSession("guest", "sp1", { token: "tok", shopId: null });

    expect(useSession.getState().ownerInvites).toEqual({ H: "new-H" });
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).not.toContain("old-H");
  });

  it("차례를 기다리는 동안 다른 화면이 입장했으면 다시 입장하지 않고 그 토큰을 쓴다", async () => {
    const joins = vi.fn<() => void>();
    server.use(
      http.post(`${BASE}/demo/join`, () => {
        joins();
        return HttpResponse.json(
          envelope({ space: "sp1", role: "guest", role_token: "second-tok", shop_id: null }),
        );
      }),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      locks: {
        request: async (_name: string, run: () => Promise<unknown>) => {
          otherScreenSaves("fresh-tok");
          return run();
        },
      },
    });

    renderApp(<JoinProbe />, {
      session: { spaceId: "sp1", guestInvite: "inv1", sessions: {} },
    });

    await screen.findByText("상태 ready");
    expect(joins).not.toHaveBeenCalled();
    expect(useSession.getState().sessions.guest?.token).toBe("fresh-tok");
    vi.unstubAllGlobals();
  });
});
