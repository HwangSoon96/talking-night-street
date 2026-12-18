/* oxlint-disable jsx-a11y/aria-role -- 컴포넌트의 role prop은 ARIA role이 아니라 사용자 역할이다 */
import { http, HttpResponse } from "msw";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { server } from "@/mocks/node";
import { BASE, envelope, marker, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { useGuide } from "@/app/_shared/api/queries";
import type { Role } from "@/app/_shared/api/types";
import { useSession } from "./store";
import { decideJoin, useRoleSession } from "./useRoleSession";

type JoinBody = { invite: string; role: string; shop_id: string | null };

function recordJoins(respond?: (body: JoinBody, call: number) => Response) {
  const bodies: JoinBody[] = [];
  server.use(
    http.post(`${BASE}/demo/join`, async ({ request }) => {
      const body = (await request.json()) as JoinBody;
      bodies.push(body);
      return (
        respond?.(body, bodies.length) ??
        HttpResponse.json(
          envelope({
            space: "sp1",
            role: body.role,
            role_token: "joined-tok",
            shop_id: body.shop_id,
          }),
        )
      );
    }),
  );
  return bodies;
}

function Probe({ role, shopId }: { role: Role; shopId?: string }) {
  const { status, retry } = useRoleSession(role, shopId);
  return (
    <div>
      <p>상태 {status}</p>
      <button onClick={retry}>다시</button>
    </div>
  );
}

describe("useRoleSession", () => {
  it("URL에 space와 invite가 있으면 참여하고 두 값만 주소에서 지운다", async () => {
    const bodies = recordJoins();

    renderApp(<Probe role="guest" />, {
      url: "/guest?from=%EC%95%BC%EC%9E%A5&space=sp1&invite=inv1",
    });

    await screen.findByText("상태 ready");
    expect(bodies).toEqual([{ invite: "inv1", role: "guest", shop_id: null }]);
    expect(window.location.pathname + window.location.search).toBe(
      "/guest?from=%EC%95%BC%EC%9E%A5",
    );
    const state = useSession.getState();
    expect(state.spaceId).toBe("sp1");
    expect(state.guestInvite).toBe("inv1");
    expect(state.sessions.guest).toEqual({ token: "joined-tok", shopId: null });
  });

  it("저장된 공간과 다른 space가 URL에 있으면 다시 참여한다", async () => {
    const bodies = recordJoins((body) =>
      HttpResponse.json(
        envelope({ space: "sp2", role: body.role, role_token: "new-tok", shop_id: null }),
      ),
    );

    renderApp(<Probe role="guest" />, { url: "/guest?space=sp2&invite=inv2", session: signedIn });

    await screen.findByText("상태 ready");
    expect(bodies).toHaveLength(1);
    expect(useSession.getState().spaceId).toBe("sp2");
    expect(useSession.getState().sessions.guest?.token).toBe("new-tok");
  });

  it("같은 공간의 세션이 이미 있으면 요청 없이 준비된다", async () => {
    renderApp(<Probe role="guest" />, { session: signedIn });

    expect(await screen.findByText("상태 ready")).toBeInTheDocument();
  });

  it("사장님은 저장된 가게가 같을 때만 준비된다", async () => {
    renderApp(<Probe role="owner" shopId="N" />, { session: signedIn });

    expect(await screen.findByText("상태 ready")).toBeInTheDocument();
  });

  it("사장님 세션의 가게가 다르면 저장된 초대 코드로 그 가게에 다시 참여한다", async () => {
    const bodies = recordJoins();

    renderApp(<Probe role="owner" shopId="S" />, { session: signedIn });

    await screen.findByText("상태 ready");
    expect(bodies).toEqual([{ invite: "own-S", role: "owner", shop_id: "S" }]);
    expect(useSession.getState().sessions.owner?.shopId).toBe("S");
  });

  it("세션은 없고 저장된 초대 코드가 있으면 그것으로 참여한다", async () => {
    const bodies = recordJoins();

    renderApp(<Probe role="office" />, {
      session: { spaceId: "sp1", guestInvite: "inv1", sessions: {} },
    });

    await screen.findByText("상태 ready");
    expect(bodies).toEqual([{ invite: "inv1", role: "office", shop_id: null }]);
  });

  it("역할에 맞는 초대 코드로 상인회와 사장님이 참여하고 코드를 역할 칸에 저장한다", async () => {
    const bodies = recordJoins();

    renderApp(<Probe role="owner" />, {
      url: "/owner?shop=S&space=sp1&invite=own-S",
      session: { spaceId: null, guestInvite: null, sessions: {} },
    });

    await screen.findByText("상태 ready");
    expect(bodies).toEqual([{ invite: "own-S", role: "owner", shop_id: "S" }]);
    const state = useSession.getState();
    expect(state.ownerInvites).toEqual({ S: "own-S" });
    expect(state.guestInvite).toBeNull();
  });

  it("초기화로 세션이 지워지면 새 초대 코드로 이 기기가 다시 참여한다", async () => {
    const bodies = recordJoins((body) =>
      HttpResponse.json(
        envelope({ space: "sp1", role: body.role, role_token: "again-tok", shop_id: body.shop_id }),
      ),
    );
    renderApp(<Probe role="owner" />, { session: signedIn });
    await screen.findByText("상태 ready");
    expect(bodies).toHaveLength(0);

    act(() =>
      useSession.getState().resetSpace({
        epoch: 2,
        phase: "collecting",
        guest_invite: "inv2",
        owner_invites: { N: "own-N2", S: "own-S2", C: "own-C2", H: "own-H2" },
        office_invite: "off2",
      }),
    );

    await waitFor(() => expect(useSession.getState().sessions.owner?.token).toBe("again-tok"));
    expect(bodies).toEqual([{ invite: "own-H2", role: "owner", shop_id: "H" }]);
  });

  it("세션도 초대 코드도 없으면 missing이다", async () => {
    renderApp(<Probe role="guest" />);

    expect(await screen.findByText("상태 missing")).toBeInTheDocument();
  });

  it("참여가 실패하면 failed이고 retry로 다시 시도한다", async () => {
    const bodies = recordJoins((_body, call) =>
      call === 1
        ? HttpResponse.json({ code: "HTTP_ERROR", message: "잠시 후" }, { status: 500 })
        : HttpResponse.json(
            envelope({ space: "sp1", role: "guest", role_token: "ok-tok", shop_id: null }),
          ),
    );
    const { user } = renderApp(<Probe role="guest" />, { url: "/guest?space=sp1&invite=inv1" });
    await screen.findByText("상태 failed");

    await user.click(screen.getByRole("button", { name: "다시" }));

    await screen.findByText("상태 ready");
    expect(bodies).toHaveLength(2);
  });

  it("StrictMode에서도 참여 요청은 한 번만 보낸다", async () => {
    const bodies = recordJoins();

    renderApp(
      <StrictMode>
        <Probe role="guest" />
      </StrictMode>,
      { url: "/guest?space=sp1&invite=inv1" },
    );

    await screen.findByText("상태 ready");
    expect(bodies).toHaveLength(1);
  });

  it("조회가 401이면 세션을 버리고 저장된 초대 코드로 다시 참여한다", async () => {
    recordJoins((body) =>
      HttpResponse.json(
        envelope({ space: "sp1", role: body.role, role_token: "fresh-tok", shop_id: null }),
      ),
    );
    server.use(
      http.get(`${BASE}/guide`, ({ request }) =>
        request.headers.get("authorization") === "Bearer fresh-tok"
          ? HttpResponse.json(envelope({ marker: "안내 받음" }))
          : HttpResponse.json({ code: "UNAUTHORIZED", message: "만료" }, { status: 401 }),
      ),
    );
    function Guarded() {
      const { status } = useRoleSession("guest");
      return status === "ready" ? <GuideView /> : <p>상태 {status}</p>;
    }
    function GuideView() {
      const guide = useGuide({ from: "야장" });
      return <p>{guide.data ? `${marker(guide.data.data)}` : "안내 대기"}</p>;
    }

    renderApp(<Guarded />, { session: signedIn });

    expect(await screen.findByText("안내 받음")).toBeInTheDocument();
    await waitFor(() => expect(useSession.getState().sessions.guest?.token).toBe("fresh-tok"));
  });
});

describe("decideJoin", () => {
  const empty = {
    spaceId: null,
    guestInvite: null,
    ownerInvites: null,
    officeInvite: null,
    session: undefined,
    search: "",
  };
  const guestSession = { token: "tok", shopId: null };

  it("저장소도 주소도 비어 있으면 missing이다", () => {
    expect(decideJoin(empty, "guest", undefined)).toBe("missing");
  });

  it("주소에 space와 invite가 있고 세션이 없으면 그 값으로 참여하라고 한다", () => {
    expect(decideJoin({ ...empty, search: "?space=sp1&invite=inv1" }, "guest", undefined)).toEqual({
      spaceId: "sp1",
      invite: "inv1",
      role: "guest",
      shopId: null,
    });
  });

  it("참여로 세션이 저장되고 주소가 지워진 입력이면 ready다", () => {
    expect(
      decideJoin(
        { ...empty, spaceId: "sp1", guestInvite: "inv1", session: guestSession },
        "guest",
        undefined,
      ),
    ).toBe("ready");
  });

  it("주소의 공간이 저장된 공간과 같고 세션이 있으면 ready다", () => {
    expect(
      decideJoin(
        {
          ...empty,
          spaceId: "sp1",
          guestInvite: "inv1",
          session: guestSession,
          search: "?space=sp1&invite=inv1",
        },
        "guest",
        undefined,
      ),
    ).toBe("ready");
  });

  it("사장님은 가게가 다르면 저장된 초대 코드로 그 가게에 참여하라고 한다", () => {
    expect(
      decideJoin(
        {
          ...empty,
          spaceId: "sp1",
          guestInvite: "inv1",
          ownerInvites: { N: "own-N", S: "own-S" },
          session: { token: "tok", shopId: "N" },
        },
        "owner",
        "S",
      ),
    ).toEqual({ spaceId: "sp1", invite: "own-S", role: "owner", shopId: "S" });
  });

  const stored = {
    ...empty,
    spaceId: "sp1",
    guestInvite: "inv1",
    ownerInvites: { N: "own-N", S: "own-S", C: "own-C", H: "own-H" },
    officeInvite: "off1",
  };

  it("저장된 초대 코드는 역할에 맞는 것을 고른다", () => {
    expect(decideJoin(stored, "guest", undefined)).toMatchObject({ invite: "inv1", shopId: null });
    expect(decideJoin(stored, "office", undefined)).toMatchObject({ invite: "off1", shopId: null });
    expect(decideJoin(stored, "owner", "C")).toMatchObject({ invite: "own-C", shopId: "C" });
  });

  it("사장님은 가게를 정하지 않으면 시연 기본 가게 H로 참여한다", () => {
    expect(decideJoin(stored, "owner", undefined)).toEqual({
      spaceId: "sp1",
      invite: "own-H",
      role: "owner",
      shopId: "H",
    });
  });

  it("사장님 주소의 shop 값으로 가게를 정한다", () => {
    expect(decideJoin({ ...stored, search: "?shop=S" }, "owner", undefined)).toMatchObject({
      invite: "own-S",
      shopId: "S",
    });
    expect(
      decideJoin(
        { ...stored, search: "?shop=S", session: { token: "tok", shopId: "N" } },
        "owner",
        undefined,
      ),
    ).toMatchObject({ shopId: "S" });
  });

  it("주소에 가게가 없고 사장님 세션이 있으면 그 세션을 쓴다", () => {
    expect(
      decideJoin({ ...stored, session: { token: "tok", shopId: "N" } }, "owner", undefined),
    ).toBe("ready");
  });

  it("주소에 담긴 초대 코드로 사장님이 참여할 때도 가게는 주소의 shop이다", () => {
    expect(
      decideJoin({ ...empty, search: "?space=sp1&invite=own-S&shop=S" }, "owner", undefined),
    ).toEqual({ spaceId: "sp1", invite: "own-S", role: "owner", shopId: "S" });
    expect(
      decideJoin({ ...empty, search: "?space=sp1&invite=own-H" }, "owner", undefined),
    ).toMatchObject({ shopId: "H" });
  });

  it("owner_invites와 office_invite가 없으면 손님 초대 코드를 쓴다", () => {
    const old = { ...empty, spaceId: "sp1", guestInvite: "inv1" };
    expect(decideJoin(old, "office", undefined)).toMatchObject({ invite: "inv1" });
    expect(decideJoin(old, "owner", undefined)).toMatchObject({ invite: "inv1", shopId: "H" });
  });

  it("가게별 초대 코드에 없는 가게는 참여하지 못한다", () => {
    expect(decideJoin({ ...stored, ownerInvites: { H: "own-H" } }, "owner", "N")).toBe("missing");
  });

  it("host는 저장된 초대 코드로 참여하지 않는다", () => {
    expect(decideJoin({ ...empty, spaceId: "sp1", guestInvite: "inv1" }, "host", undefined)).toBe(
      "missing",
    );
  });
});
