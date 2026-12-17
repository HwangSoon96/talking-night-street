import { describe, expect, it } from "vitest";
import examples from "../../fixtures/api.json";
import { api, ApiError } from "./client";

describe("api in mock mode", () => {
  it("returns the shared example for a known route, ignoring the query", async () => {
    const res = await api("GET", "/night-summary?night=2026-12-25");
    expect(res).toEqual(examples["GET /night-summary"].response);
  });

  it("returns a copy so screens cannot change the shared example", async () => {
    const res = await api<{ phase: string }>("GET", "/night-summary");
    res.data.phase = "finished";
    expect(examples["GET /night-summary"].response.data.phase).toBe("operating");
  });

  it("rejects a route that has no example", async () => {
    await expect(api("GET", "/unknown")).rejects.toBeInstanceOf(ApiError);
  });
});
