import { describe, expect, it } from "vitest";
import type { Item, Reply } from "@/app/_shared/api/types";
import { describeListing, wasHeard } from "./listingView";

const noodle: Item = {
  id: "N",
  name: "밤골국수",
  kind: "noodle",
  dalbit_voucher: true,
  perk: "",
  last_order: "23:30",
  confirmed_at: "22:30",
  margin_min: 60,
};

function reply(overrides: Partial<Reply>): Reply {
  return {
    text: "정해 둔 답",
    facts: [],
    actions: [],
    extracted_intent: {},
    fallback: true,
    ...overrides,
  };
}

const where = { from: "Y01", walkMin: 8 };

describe("정해 둔 문장으로 답한 말의 목록", () => {
  it("목록이나 알아들은 조건이 있으면 정상으로 보고 정해 둔 문장이라는 표시만 단다", () => {
    const heard = reply({
      guide_items: [noodle],
      extracted_intent: { preferred_tags: [], rejected_kinds: ["snack"] },
    });
    expect(wasHeard(heard)).toBe(true);
    const view = describeListing(
      { source: "wish", text: "분식은 별로야", reply: heard },
      [noodle],
      where,
    );
    expect(view.title).toContain("한 집이에요");
    expect(view.chips.map((chip) => chip.label)).toEqual(["분식 빼고"]);
    expect(view.hits.map((item) => item.id)).toEqual(["N"]);
    expect(view.footnote).toBe("지금은 정해 둔 문장으로 답해 드려요");
  });

  it("목록만 있어도 정상으로 본다", () => {
    expect(wasHeard(reply({ guide_items: [noodle] }))).toBe(true);
  });

  it("조건만 있어도 정상으로 본다", () => {
    expect(wasHeard(reply({ extracted_intent: { preferred_tags: ["해장"] } }))).toBe(true);
  });

  it("둘 다 비었을 때만 다시 들려 달라고 한다", () => {
    const empty = reply({ guide_items: [], extracted_intent: {} });
    expect(wasHeard(empty)).toBe(false);
    const view = describeListing(
      { source: "wish", text: "ㅁㄴㅇㄹ", reply: empty },
      [noodle],
      where,
    );
    expect(view.title).toBe("말씀을 다시 들려 주세요");
    expect(view.sub).toBe("정해 둔 답");
  });

  it("열린 집을 모두 보일 때는 말에 맞춰 고른 것처럼 적지 않는다", () => {
    const cafe = { ...noodle, id: "C", name: "늦은밤카페", kind: "cafe" };
    const titleFor = (items: Item[]) =>
      describeListing(
        { source: "wish", text: "파스타", reply: reply({ guide_items: items }) },
        [noodle, cafe],
        where,
      ).title;
    expect(titleFor([noodle, cafe])).toContain("지금 갈 수 있는 곳은");
    expect(titleFor([cafe])).toContain("말씀하신 곳은");
  });

  it("모델이 답한 말에는 표시를 달지 않는다", () => {
    const view = describeListing(
      { source: "wish", text: "국수", reply: reply({ fallback: false, guide_items: [noodle] }) },
      [noodle],
      where,
    );
    expect(view.footnote).toBeNull();
  });

  it("대안 카드도 정해 둔 문장으로 답했으면 같은 표시를 단다", () => {
    const listing = {
      source: "alternative" as const,
      items: [noodle],
      walkMin: 8,
      label: "밤골국수",
      closed: null,
    };
    expect(describeListing({ ...listing, fallback: true }, [noodle], where).footnote).toBe(
      "지금은 정해 둔 문장으로 답해 드려요",
    );
    expect(describeListing({ ...listing, fallback: false }, [noodle], where).footnote).toBeNull();
  });

  it("방금 닫힌 가게는 대안 목록 끝에 닫힌 줄로 남긴다", () => {
    const closed = { kind: "korean", name: "달밤한식당", status: "만석" };
    const view = describeListing(
      {
        source: "alternative",
        items: [noodle],
        walkMin: 8,
        label: "밤골국수",
        fallback: false,
        closed,
      },
      [noodle],
      where,
    );
    expect(view.closed).toEqual(closed);
  });
});
