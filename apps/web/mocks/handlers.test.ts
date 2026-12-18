import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/mocks/node";
import { readMock } from "./store";

const BASE = "http://localhost:8000/api";

async function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("MSW 핸들러", () => {
  it("공간을 만들면 201과 봉투를 주고 localStorage에 밤이 남는다", async () => {
    const response = await post("/demo/spaces", {});
    const json = await response.json();
    expect(response.status).toBe(201);
    expect(json).toMatchObject({
      epoch: 1,
      version: 1,
      data: { phase: "collecting", night: "2026-12-25" },
    });
    expect(readMock().space).toBe(json.data.space);
  });

  it("토큰이 없으면 401 UNAUTHORIZED 본문을 준다", async () => {
    await post("/demo/spaces", {});
    const response = await fetch(`${BASE}/owner`, { headers: { "x-device-id": "d1" } });
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("같은 브라우저의 다른 요청이 같은 밤을 이어 간다", async () => {
    const created = (await (await post("/demo/spaces", {})).json()).data;
    const joined = (
      await (
        await post("/demo/join", { invite: created.owner_invites.H, role: "owner", shop_id: "H" })
      ).json()
    ).data;
    expect(joined).toMatchObject({ role: "owner", shop_id: "H" });
    const owner = await fetch(`${BASE}/owner`, {
      headers: {
        authorization: `Bearer ${joined.role_token}`,
        "x-space-id": created.space,
        "x-device-id": "d1",
      },
    });
    expect((await owner.json()).data.shop.id).toBe("H");
  });

  it("server.use로 특정 경로만 덮어쓸 수 있다", async () => {
    server.use(
      http.get(`${BASE}/guide`, () =>
        HttpResponse.json({ code: "HTTP_ERROR", message: "boom" }, { status: 500 }),
      ),
    );
    const response = await fetch(`${BASE}/guide?from=Y01`);
    expect(response.status).toBe(500);
  });
});
