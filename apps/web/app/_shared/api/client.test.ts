import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/mocks/node";
import { ApiError, request } from "./client";

const BASE = "http://localhost:8000/api";
const credentials = { spaceId: "sp1", deviceId: "dev1", token: "tok1" };
const envelope = { epoch: 1, version: 1, now: "2026-12-25T21:00:00+09:00", data: { ok: true } };

describe("request", () => {
  it("공간, 기기, 토큰 헤더를 붙여 봉투를 돌려준다", async () => {
    let seen: Headers | undefined;
    server.use(
      http.get(`${BASE}/owner`, ({ request: req }) => {
        seen = req.headers;
        return HttpResponse.json(envelope);
      }),
    );

    const result = await request<{ ok: boolean }>("GET", "/owner", { credentials });

    expect(result.data.ok).toBe(true);
    expect(seen?.get("x-space-id")).toBe("sp1");
    expect(seen?.get("x-device-id")).toBe("dev1");
    expect(seen?.get("authorization")).toBe("Bearer tok1");
  });

  it("본문 오류 {code, message}를 ApiError로 바꾼다", async () => {
    server.use(
      http.post(`${BASE}/pledge`, () =>
        HttpResponse.json({ code: "STALE_VERSION", message: "먼저 바뀌었어요" }, { status: 409 }),
      ),
    );

    const error = await request("POST", "/pledge", { credentials, body: {} }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.code).toBe("STALE_VERSION");
    expect(error.message).toBe("먼저 바뀌었어요");
  });

  it("401은 본문과 상관없이 UNAUTHORIZED다", async () => {
    server.use(
      http.get(`${BASE}/owner`, () => HttpResponse.json({ detail: "no" }, { status: 401 })),
    );

    const error = await request("GET", "/owner", { credentials }).catch((e) => e);

    expect(error.status).toBe(401);
    expect(error.code).toBe("UNAUTHORIZED");
  });

  it("본문이 JSON이 아닌 오류는 HTTP_ERROR다", async () => {
    server.use(http.get(`${BASE}/owner`, () => new HttpResponse("boom", { status: 500 })));

    const error = await request("GET", "/owner", { credentials }).catch((e) => e);

    expect(error.status).toBe(500);
    expect(error.code).toBe("HTTP_ERROR");
  });

  it("네트워크가 끊기면 status 0, code NETWORK다", async () => {
    server.use(http.get(`${BASE}/owner`, () => HttpResponse.error()));

    const error = await request("GET", "/owner", { credentials }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe("NETWORK");
  });

  it("전달받은 signal이 취소되면 NETWORK 오류로 끝난다", async () => {
    server.use(http.get(`${BASE}/owner`, () => new Promise(() => undefined)));
    const controller = new AbortController();

    const pending = request("GET", "/owner", { credentials, signal: controller.signal }).catch(
      (e) => e,
    );
    controller.abort();

    expect((await pending).code).toBe("NETWORK");
  });

  it("성공 응답의 본문이 JSON이 아니면 NETWORK 오류다", async () => {
    server.use(http.get(`${BASE}/owner`, () => new HttpResponse("<html>점검 중</html>")));

    const error = await request("GET", "/owner", { credentials }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe("NETWORK");
  });

  it("본문을 읽다가 끊기면 NETWORK 오류다", async () => {
    server.use(
      http.get(`${BASE}/owner`, () => {
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"epoch":1,'));
            controller.error(new Error("connection reset"));
          },
        });
        return new HttpResponse(body, { headers: { "Content-Type": "application/json" } });
      }),
    );

    const error = await request("GET", "/owner", { credentials }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("NETWORK");
  });
});
