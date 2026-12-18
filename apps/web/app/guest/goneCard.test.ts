import { describe, expect, it } from "vitest";
import { whyRecommended } from "./goneCard";

describe("추천한 이유", () => {
  const korean = { id: "K", kind: "korean" };
  const cafe = { id: "C", kind: "cafe" };

  it("같은 업종이면 업종을 적는다", () => {
    expect(whyRecommended(["H.full", "K.open", "K.same_kind"], korean, "달밤한식당")).toBe(
      "달밤한식당과 같은 한식집이에요",
    );
  });

  it("닮은 점이 없으면 남은 주문 시간을 적는다", () => {
    expect(whyRecommended(["H.full", "C.open", "C.most_time"], cafe, "달밤한식당")).toBe(
      "지금 갈 수 있는 집 중에 마지막 주문까지 가장 넉넉해요",
    );
  });

  it("서버가 이유를 주지 않으면 지어내지 않는다", () => {
    expect(whyRecommended(["H.full", "C.open"], cafe, "달밤한식당")).toBeUndefined();
  });
});
