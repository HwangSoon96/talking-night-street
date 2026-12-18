import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { server } from "@/mocks/node";
import { BASE, envelope, signedIn } from "@/tests/fixtures";
import { renderApp } from "@/tests/render";
import { useChangeShopState, usePledgePreview, useSavePledge, useStep } from "./mutations";
import { useDemoState, useOwner } from "./queries";
import type { ApiError } from "./client";

type Body = Record<string, unknown>;

function recordPosts(
  path: string,
  respond: (body: Body, call: number) => Response | Promise<Response>,
) {
  const bodies: Body[] = [];
  const headers: Headers[] = [];
  server.use(
    http.post(`${BASE}${path}`, async ({ request }) => {
      const body = (await request.json()) as Body;
      bodies.push(body);
      headers.push(request.headers);
      return respond(body, bodies.length);
    }),
  );
  return { bodies, headers };
}

function StepProbe() {
  const step = useStep();
  return (
    <div>
      <button onClick={() => step.mutate("open")}>열기</button>
      <button onClick={() => step.mutate("finish")}>마치기</button>
      <p>
        {step.isPending
          ? "보내는 중"
          : step.isError
            ? `실패 ${step.error.code}`
            : step.isSuccess
              ? "보냈어요"
              : "대기"}
      </p>
    </div>
  );
}

const progress = envelope({ phase: "operating" });

describe("쓰기 요청", () => {
  it("request_id와 알고 있는 epoch를 본문에 넣고 사회자 토큰으로 보낸다", async () => {
    server.use(http.get(`${BASE}/demo/state`, () => HttpResponse.json(envelope({}, 4, 1))));
    const { bodies, headers } = recordPosts("/demo/step", () => HttpResponse.json(progress));
    function Probe() {
      const state = useDemoState();
      const step = useStep();
      return (
        <button disabled={!state.data} onClick={() => step.mutate("open")}>
          열기
        </button>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "열기" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "열기" }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ step: "open", epoch: 4 });
    expect(typeof bodies[0].request_id).toBe("string");
    expect(headers[0].get("authorization")).toBe("Bearer host-tok");
  });

  it("네트워크가 끊겨 실패한 뒤 같은 값으로 다시 보내면 같은 request_id를 쓴다", async () => {
    const { bodies } = recordPosts("/demo/step", (_body, call) =>
      call === 1 ? HttpResponse.error() : HttpResponse.json(progress),
    );
    const { user } = renderApp(<StepProbe />, { session: signedIn });

    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("실패 NETWORK");
    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("보냈어요");

    expect(bodies).toHaveLength(2);
    expect(bodies[1].request_id).toBe(bodies[0].request_id);
  });

  it("서버가 5xx로 실패한 뒤 같은 값으로 다시 보내면 같은 request_id를 쓴다", async () => {
    const { bodies } = recordPosts("/demo/step", (_body, call) =>
      call === 1
        ? HttpResponse.json({ code: "HTTP_ERROR", message: "점검" }, { status: 503 })
        : HttpResponse.json(progress),
    );
    const { user } = renderApp(<StepProbe />, { session: signedIn });

    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("실패 HTTP_ERROR");
    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("보냈어요");

    expect(bodies).toHaveLength(2);
    expect(bodies[1].request_id).toBe(bodies[0].request_id);
  });

  it("서버가 4xx로 거절한 뒤 다시 보내면 새 request_id를 쓴다", async () => {
    const { bodies } = recordPosts("/demo/step", (_body, call) =>
      call === 1
        ? HttpResponse.json({ code: "BAD_REQUEST", message: "안 돼요" }, { status: 400 })
        : HttpResponse.json(progress),
    );
    const { user } = renderApp(<StepProbe />, { session: signedIn });

    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("실패 BAD_REQUEST");
    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("보냈어요");

    expect(bodies[1].request_id).not.toBe(bodies[0].request_id);
  });

  it("성공한 뒤 다시 보내면 새 request_id를 쓴다", async () => {
    const { bodies } = recordPosts("/demo/step", () => HttpResponse.json(progress));
    const { user } = renderApp(<StepProbe />, { session: signedIn });

    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("보냈어요");
    await user.click(screen.getByRole("button", { name: "열기" }));
    await waitFor(() => expect(bodies).toHaveLength(2));

    expect(bodies[1].request_id).not.toBe(bodies[0].request_id);
  });

  it("실패한 뒤 다른 값을 보내면 새 request_id를 쓴다", async () => {
    const { bodies } = recordPosts("/demo/step", (_body, call) =>
      call === 1 ? HttpResponse.error() : HttpResponse.json(progress),
    );
    const { user } = renderApp(<StepProbe />, { session: signedIn });

    await user.click(screen.getByRole("button", { name: "열기" }));
    await screen.findByText("실패 NETWORK");
    await user.click(screen.getByRole("button", { name: "마치기" }));
    await screen.findByText("보냈어요");

    expect(bodies[1].request_id).not.toBe(bodies[0].request_id);
  });

  it("expected_version은 캐시에 있는 최신 version을 쓴다", async () => {
    server.use(http.get(`${BASE}/owner`, () => HttpResponse.json(envelope({}, 1, 7))));
    const { bodies } = recordPosts("/shop-state", () =>
      HttpResponse.json(
        envelope({ shop_id: "N", state: "full", changed_at: "2026-12-25T21:00:00+09:00" }, 1, 8),
      ),
    );
    function Probe() {
      const owner = useOwner();
      const change = useChangeShopState();
      return (
        <button disabled={!owner.data} onClick={() => change.mutate("full")}>
          만석
        </button>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "만석" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "만석" }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ state: "full", expected_version: 7 });
  });

  it("409 STALE_VERSION은 오류로 던지고 관련 조회를 다시 받는다", async () => {
    let ownerCalls = 0;
    server.use(
      http.get(`${BASE}/owner`, () => {
        ownerCalls += 1;
        return HttpResponse.json(envelope({}, 1, ownerCalls));
      }),
    );
    recordPosts("/shop-state", () =>
      HttpResponse.json(
        { code: "STALE_VERSION", message: "다른 기기에서 먼저 바꿨어요" },
        { status: 409 },
      ),
    );
    function Probe() {
      const owner = useOwner();
      const change = useChangeShopState();
      return (
        <div>
          <button disabled={!owner.data} onClick={() => change.mutate("full")}>
            만석
          </button>
          <p>{change.error ? `오류 ${(change.error as ApiError).code}` : "정상"}</p>
        </div>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "만석" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "만석" }));

    expect(await screen.findByText("오류 STALE_VERSION")).toBeInTheDocument();
    await waitFor(() => expect(ownerCalls).toBe(2));
  });

  it("409 STALE_EPOCH는 공간의 모든 조회를 새로 받는다", async () => {
    let ownerCalls = 0;
    let stateCalls = 0;
    server.use(
      http.get(`${BASE}/owner`, () => {
        ownerCalls += 1;
        return HttpResponse.json(envelope({}, 1, 1));
      }),
      http.get(`${BASE}/demo/state`, () => {
        stateCalls += 1;
        return HttpResponse.json(envelope({}, 1, 1));
      }),
    );
    recordPosts("/demo/step", () =>
      HttpResponse.json({ code: "STALE_EPOCH", message: "새 밤이 시작됐어요" }, { status: 409 }),
    );
    function Probe() {
      const owner = useOwner();
      const state = useDemoState();
      const step = useStep();
      return (
        <button disabled={!owner.data || !state.data} onClick={() => step.mutate("open")}>
          열기
        </button>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "열기" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "열기" }));

    await waitFor(() => expect(ownerCalls).toBe(2));
    expect(stateCalls).toBe(2);
  });

  it("쓰기 응답의 epoch가 높으면 다른 조회를 새로 받는다", async () => {
    let ownerCalls = 0;
    server.use(
      http.get(`${BASE}/owner`, () => {
        ownerCalls += 1;
        return HttpResponse.json(envelope({}, ownerCalls === 1 ? 1 : 2, 1));
      }),
    );
    function Probe() {
      const owner = useOwner();
      const step = useStep();
      return (
        <button disabled={!owner.data} onClick={() => step.mutate("open")}>
          열기
        </button>
      );
    }
    recordPosts("/demo/step", () => HttpResponse.json(envelope({ phase: "operating" }, 2, 3)));
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "열기" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "열기" }));

    await waitFor(() => expect(ownerCalls).toBeGreaterThanOrEqual(2));
  });
});

describe("사장님 약속", () => {
  const input = {
    need: 2,
    last_order: "23:30",
    cost: { close: "00:00", staff: 1, wage: 12000, premium_bp: 0, food_bp: 3000, ticket: null },
    perk: null,
  };

  it("미리 보기는 request_id 없이 expected_version만 붙여 보낸다", async () => {
    server.use(http.get(`${BASE}/owner`, () => HttpResponse.json(envelope({}, 1, 5))));
    const { bodies } = recordPosts("/pledge/preview", () =>
      HttpResponse.json(envelope({ count: 3 })),
    );
    function Probe() {
      const owner = useOwner();
      const preview = usePledgePreview();
      return (
        <button disabled={!owner.data} onClick={() => preview.mutate(input)}>
          미리 보기
        </button>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "미리 보기" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "미리 보기" }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ need: 2, expected_version: 5 });
    expect(bodies[0]).not.toHaveProperty("request_id");
  });

  it("저장은 request_id, epoch, expected_version을 함께 보낸다", async () => {
    server.use(http.get(`${BASE}/owner`, () => HttpResponse.json(envelope({}, 3, 5))));
    const { bodies } = recordPosts("/pledge", () =>
      HttpResponse.json(envelope({ saved: true }, 3, 6)),
    );
    function Probe() {
      const owner = useOwner();
      const save = useSavePledge();
      return (
        <button disabled={!owner.data} onClick={() => save.mutate(input)}>
          저장
        </button>
      );
    }
    const { user } = renderApp(<Probe />, { session: signedIn });
    await waitFor(() => expect(screen.getByRole("button", { name: "저장" })).toBeEnabled());

    await user.click(screen.getByRole("button", { name: "저장" }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ need: 2, epoch: 3, expected_version: 5 });
    expect(typeof bodies[0].request_id).toBe("string");
  });
});
