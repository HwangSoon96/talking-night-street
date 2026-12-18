import { afterEach, describe, expect, it, vi } from "vitest";
import { joinUrl } from "./links";

afterEach(() => vi.unstubAllEnvs());

describe("joinUrl", () => {
  it("경로, 추가 값, space, invite 순서로 붙인다", () => {
    const url = joinUrl({
      path: "/guest",
      spaceId: "sp1",
      invite: "inv1",
      params: { from: "야장" },
    });

    expect(url).toBe(
      `http://localhost:3000/guest?from=${encodeURIComponent("야장")}&space=sp1&invite=inv1`,
    );
  });

  it("params가 없으면 space와 invite만 붙인다", () => {
    expect(joinUrl({ path: "/office", spaceId: "sp1", invite: "inv1" })).toBe(
      "http://localhost:3000/office?space=sp1&invite=inv1",
    );
  });

  it("localhost에서 열었으면 LAN 주소로 바꿔 다른 기기가 열 수 있게 한다", () => {
    vi.stubEnv("NEXT_PUBLIC_LAN_HOST", "192.168.0.7");

    expect(joinUrl({ path: "/guest", spaceId: "sp1", invite: "inv1" })).toBe(
      "http://192.168.0.7:3000/guest?space=sp1&invite=inv1",
    );
  });
});
