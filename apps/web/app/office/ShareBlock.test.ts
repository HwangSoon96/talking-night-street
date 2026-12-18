import { describe, expect, it } from "vitest";
import { guestUrl } from "./ShareBlock";

describe("상인회 공유 링크", () => {
  it("서버가 준 링크의 공간과 손님 초대 코드를 그대로 쓴다", () => {
    const url = guestUrl("http://localhost:3000/guest?space=s1&from=Y01&invite=g1", {
      spaceId: null,
      invite: null,
    });

    expect(url).not.toBeNull();
    const query = new URL(url ?? "").searchParams;
    expect(query.get("space")).toBe("s1");
    expect(query.get("invite")).toBe("g1");
    expect(query.get("from")).toBe("Y01");
  });

  it("링크에 초대 코드가 없으면 이 기기에 저장된 코드를 쓴다", () => {
    const url = guestUrl("/guest?from=Y01", { spaceId: "s2", invite: "g2" });

    const query = new URL(url ?? "").searchParams;
    expect(query.get("space")).toBe("s2");
    expect(query.get("invite")).toBe("g2");
  });

  it("어디에도 초대 코드가 없으면 링크를 만들지 않는다", () => {
    expect(guestUrl("/guest?from=Y01", { spaceId: "s3", invite: null })).toBeNull();
  });
});
