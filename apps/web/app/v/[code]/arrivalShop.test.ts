import { describe, expect, it } from "vitest";
import { arrivalPath, arrivalShop } from "./arrivalShop";

describe("arrivalShop", () => {
  it("가게 글자와 qr- 붙은 글자에서 가게 id를 얻는다", () => {
    expect(arrivalShop("N")).toBe("N");
    expect(arrivalShop("qr-S")).toBe("S");
    expect(arrivalShop("QR-c")).toBe("C");
    expect(arrivalShop("h")).toBe("H");
  });

  it("모르는 코드는 null이다", () => {
    expect(arrivalShop("X")).toBeNull();
    expect(arrivalShop("qr-")).toBeNull();
    expect(arrivalShop("NN")).toBeNull();
    expect(arrivalShop("")).toBeNull();
  });
});

describe("arrivalPath", () => {
  it("화면이 아는 도착 코드는 그대로 쓴다", () => {
    expect(arrivalPath("qr-N", "N")).toBe("/v/qr-N");
  });

  it("서버가 만든 무작위 코드면 가게 코드로 바꾼다", () => {
    expect(arrivalPath("x7Kq9-rAnDoMtOkEn", "S")).toBe("/v/S");
    expect(arrivalPath(undefined, "H")).toBe("/v/H");
  });
});
