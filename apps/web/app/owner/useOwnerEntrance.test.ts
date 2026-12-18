import { describe, expect, it } from "vitest";
import { entranceFor, type OwnerSnap } from "./useOwnerEntrance";

const snap = (overrides: Partial<OwnerSnap>): OwnerSnap => ({
  view: "operating",
  state: "unknown",
  qr: false,
  late: false,
  ...overrides,
});

describe("사장님 화면 들어오는 움직임", () => {
  it("문을 열면 open, 다시 손님을 받으면 reopen", () => {
    expect(entranceFor(snap({}), snap({ state: "open" }))).toBe("open");
    expect(entranceFor(snap({ state: "full" }), snap({ state: "open" }))).toBe("reopen");
  });

  it("만석이 되면 off, QR을 켜면 qr, QR을 닫으면 움직임 없음", () => {
    expect(entranceFor(snap({ state: "open" }), snap({ state: "full" }))).toBe("off");
    expect(entranceFor(snap({ state: "full" }), snap({ state: "full", qr: true }))).toBe("qr");
    expect(entranceFor(snap({ state: "full", qr: true }), snap({ state: "full" }))).toBe("");
  });

  it("재확인을 묻는 화면과 영업 밖 화면은 page", () => {
    expect(entranceFor(snap({ state: "full" }), snap({ state: "full", late: true }))).toBe("page");
    expect(entranceFor(snap({ view: "pledge" }), snap({ view: "confirmed-together" }))).toBe(
      "page",
    );
    expect(entranceFor(snap({ state: "open" }), snap({ state: "closed" }))).toBe("page");
  });
});
