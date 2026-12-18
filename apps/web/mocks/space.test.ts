import { describe, expect, it } from "vitest";
import { Harness } from "./harness";
import { joinSpace } from "./space";

describe("여러 탭이 함께 입장할 때", () => {
  it("같은 상태에서 동시에 입장해도 손님과 상인회의 토큰이 겹치지 않는다", () => {
    const h = new Harness();
    h.create();
    const seenByGuestTab = structuredClone(h.state);
    const seenByOfficeTab = structuredClone(h.state);

    const guest = joinSpace(
      seenByGuestTab,
      { invite: seenByGuestTab.guestInvite, role: "guest" },
      "dev",
    );
    const office = joinSpace(
      seenByOfficeTab,
      { invite: seenByOfficeTab.officeInvite, role: "office" },
      "dev",
    );

    expect(guest.role_token).not.toBe(office.role_token);
  });
});
