import { describe, expect, it } from "vitest";
import { gapBetween } from "./useHandoff";

const stage = new DOMRect(100, 50, 836, 818);
const owner = new DOMRect(110, 100, 362, 790);

describe("두 휴대폰 사이로 건너가는 빛", () => {
  it("휴대폰 테두리를 뺀 빈 곳에만 놓인다", () => {
    const guest = new DOMRect(564, 100, 362, 790);
    expect(gapBetween(stage, owner, guest, 1)).toEqual({ left: 382, top: 445, width: 72 });
  });

  it("화면을 줄여도 무대 안의 같은 자리다", () => {
    const half = (box: DOMRect) => new DOMRect(box.x / 2, box.y / 2, box.width / 2, box.height / 2);
    const guest = new DOMRect(564, 100, 362, 790);
    expect(gapBetween(half(stage), half(owner), half(guest), 0.5)).toEqual({
      left: 382,
      top: 445,
      width: 72,
    });
  });

  it("두 휴대폰 사이에 빈 곳이 없으면 그리지 않는다", () => {
    expect(gapBetween(stage, owner, new DOMRect(472, 100, 362, 790), 1)).toBeNull();
  });
});
