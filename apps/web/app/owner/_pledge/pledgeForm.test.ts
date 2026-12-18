import { describe, expect, it } from "vitest";
import type { Owner } from "@/app/_shared/api/types";
import {
  bpToPercent,
  defaultValues,
  percentToBp,
  perkOf,
  toPledgeInput,
  validateWholeNumber,
} from "./pledgeForm";

const OWNER = {
  shop: {
    id: "H",
    name: "달밤한식당",
    kind: "korean",
    perk: "음료 1잔",
    last_order: "23:30",
    need: 4,
  },
  cost: { close: "22:00", staff: 1, wage: 10700, premium_bp: 0, food_bp: 4070, ticket: 67000 },
  pledge: null,
} as unknown as Owner;

describe("재료비 % 와 food_bp", () => {
  it("40.7 은 4070 이다", () => {
    expect(percentToBp("40.7")).toBe(4070);
  });

  it("4070 은 40.7 이다", () => {
    expect(bpToPercent(4070)).toBe("40.7");
  });

  it("소수점이 없으면 그대로 바꾼다", () => {
    expect(percentToBp("45")).toBe(4500);
    expect(bpToPercent(4500)).toBe("45");
  });
});

describe("기본값과 서버로 보낼 값", () => {
  it("저장한 조건이 없으면 비용과 가게 값으로 채운다", () => {
    const values = defaultValues(OWNER);
    expect(values).toMatchObject({
      need: 4,
      lastOrder: "23:30",
      staff: 1,
      close: "22",
      wage: "10700",
      foodPercent: "40.7",
      five: "0",
      ticket: "67000",
      perkKind: "drink",
    });
  });

  it("저장한 조건이 있으면 그것이 먼저다", () => {
    const saved = {
      need: 2,
      last_order: "23:00",
      cost: { ...OWNER.cost, staff: 3, premium_bp: 5000, ticket: null },
      perk: "손님 맞이 차",
      expected_version: 3,
    };
    const values = defaultValues({ ...OWNER, pledge: saved });
    expect(values).toMatchObject({
      need: 2,
      lastOrder: "23:00",
      staff: 3,
      five: "1",
      ticket: "",
      perkKind: "custom",
      perkText: "손님 맞이 차",
    });
  });

  it("비운 결제 금액은 null, 5인 이상은 5000 으로 보낸다", () => {
    const input = toPledgeInput({
      ...defaultValues(OWNER),
      ticket: "",
      five: "1",
      foodPercent: "45.5",
    });
    expect(input.cost).toEqual({
      close: "22:00",
      staff: 1,
      wage: 10700,
      premium_bp: 5000,
      food_bp: 4550,
      ticket: null,
    });
  });

  it("혜택 없음은 null 이다", () => {
    expect(toPledgeInput({ ...defaultValues(OWNER), perkKind: "none" }).perk).toBeNull();
    expect(perkOf({ ...defaultValues(OWNER), perkKind: "egg" })).toBe("계란찜 1개");
  });
});

describe("화면 검사는 빈칸과 숫자와 범위만 본다", () => {
  it("빈칸을 막는다", () => {
    expect(validateWholeNumber("", { label: "시급", min: 1, max: 100000 })).toMatch(/시급/);
  });

  it("숫자가 아니면 막는다", () => {
    expect(validateWholeNumber("1만", { label: "시급", min: 1, max: 100000 })).toMatch(/숫자/);
  });

  it("범위를 벗어나면 막는다", () => {
    expect(validateWholeNumber("0", { label: "시급", min: 1, max: 100000 })).toMatch(/1/);
  });

  it("알맞으면 true", () => {
    expect(validateWholeNumber("10700", { label: "시급", min: 1, max: 100000 })).toBe(true);
  });
});
