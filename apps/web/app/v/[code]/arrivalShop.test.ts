import { describe, expect, it } from "vitest";
import { arrivalShop } from "./arrivalShop";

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
