import { describe, expect, it } from "vitest";
import { readingMs, replyFor } from "./doorScript";

describe("골목의 답", () => {
  it("손님에게는 지금 단계에 맞는 말만 한다", () => {
    expect(replyFor("guest", "collecting").title).toBe("아직 안내 전이에요");
    expect(replyFor("guest", "confirmed").title).toBe("아직 안내 전이에요");
    expect(replyFor("guest", "operating").title).toContain("주문할 수 있는");
    expect(replyFor("guest", "finished").title).toContain("끝났어요");
  });

  it("안내가 멈췄으면 손님에게 집을 보여 준다고 말하지 않는다", () => {
    expect(replyFor("guest", "operating", true).title).toContain("안내를 멈췄어요");
  });

  it("공간이 아직 없으면 새 밤처럼 모으는 중으로 답한다", () => {
    expect(replyFor("guest", undefined)).toEqual(replyFor("guest", "collecting"));
    expect(replyFor("owner", undefined).sub).toBe("이번 금요일 이야기부터 할게요.");
  });

  it("움직임 줄이기를 켜면 글 길이와 상관없이 같은 시간을 기다린다", () => {
    const short = { title: "네" };
    const long = { title: "아주 긴 말을 길게 길게 이어서 합니다", sub: "더 깁니다 정말로" };
    expect(readingMs(short, true)).toBe(readingMs(long, true));
    expect(readingMs(long, false)).toBeGreaterThan(readingMs(short, false));
  });
});
