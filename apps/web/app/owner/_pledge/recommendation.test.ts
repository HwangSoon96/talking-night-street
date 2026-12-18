import { describe, expect, it } from "vitest";
import type { PledgeInput } from "@/app/_shared/api/mutations";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import { firstWordOf } from "./firstWord";
import { recommend } from "./recommendation";

const owner = (change: Partial<Owner> = {}): Owner => ({
  shop: {
    id: "H",
    name: "달밤한식당",
    kind: "korean",
    tags: [],
    dalbit_voucher: true,
    perk: null,
    need: 4,
    last_order: "23:30",
    state: "unknown",
    no_show_count: 0,
  },
  cost: { close: "22:00", staff: 1, wage: 10700, premium_bp: 0, food_bp: 4070, ticket: 67000 },
  candidate: { ratio: 1.25, event: false, as_of: "2026-11-29", mode: "snapshot", source: null },
  pledge: null,
  resting: false,
  night: "2026-12-25",
  candidate_nights: ["2026-12-25", "2026-12-26"],
  phase: "collecting",
  briefing: "서버 문장",
  history: [],
  last_night: { night: "2026-12-18", turned_away: 4, unmet: 2 },
  opening: "turned_away",
  confirmed_ids: [],
  rainy: false,
  stopped: false,
  ...change,
});

const opensUpTo =
  (highest: number, reason: Estimate["reason"] = "insufficient") =>
  async (input: PledgeInput): Promise<Estimate> => {
    const eligible = input.need <= highest;
    return {
      eligible,
      count: eligible ? 4 : 0,
      reason: eligible ? null : reason,
      target: input.cost.staff * 36088,
      teams: 1,
      saved: false,
    };
  };

describe("골목의 추천", () => {
  it("지금 조건으로 모자라면 열 수 있는 가장 높은 조건을 권한다", async () => {
    const result = await recommend(owner(), opensUpTo(3));
    expect(result?.action?.suggestion).toEqual({ need: 3 });
    expect((await recommend(owner(), opensUpTo(2)))?.action?.suggestion).toEqual({ need: 2 });
  });

  it("지금 조건으로 열 수 있으면 바꾸라고 하지 않는다", async () => {
    const result = await recommend(owner(), opensUpTo(4));
    expect(result?.title).toBe("4집 조건 그대로 열어 보세요");
    expect(result?.action).toBeUndefined();
  });

  it("낮춰도 열 수 없거나 다른 이유로 빠진 집이면 권하지 않는다", async () => {
    expect(await recommend(owner(), opensUpTo(1))).toBeNull();
    expect(await recommend(owner(), opensUpTo(1, "already_open"))).toBeNull();
  });

  it("두 번 비용을 못 채웠으면 직원 수를 줄인 계산을 권한다", async () => {
    const result = await recommend(owner({ opening: "short_twice" }), opensUpTo(4));
    expect(result?.action?.suggestion).toEqual({ staff: 0 });
  });

  it("이유 묻기는 할 만한지가 아니라 왜 권하는지를 묻는다", async () => {
    const lower = await recommend(owner(), opensUpTo(3));
    const keep = await recommend(owner(), opensUpTo(4));
    const fewer = await recommend(owner({ opening: "short_twice" }), opensUpTo(4));
    expect(lower?.question).toBe("왜 3곳으로 낮추는 게 좋아요?");
    expect(keep?.question).toBe("왜 4곳 조건 그대로가 좋아요?");
    expect(fewer?.question).toBe("왜 직원 0명으로 줄이는 게 좋아요?");
  });
});

describe("첫마디", () => {
  it.each([
    ["turned_away", /4팀을 돌려보내셨어요/, "네, 계산해 주세요"],
    ["all_served", /모두 받으셨어요/, "네, 계산해 주세요"],
    ["short_twice", /채우지 못하셨어요/, "직원 수 바꿔 보기"],
    ["no_record", /기록이 아직 없어요/, "네, 보여 주세요"],
  ] as const)("%s 기록에 맞는 말을 건다", (opening, title, accept) => {
    const word = firstWordOf(owner({ opening }));
    expect(word.title).toMatch(title);
    expect(word.accept).toBe(accept);
  });

  it("예전 서버처럼 기록이 오지 않으면 숫자를 지어내지 않고 서버 문장을 보인다", () => {
    const word = firstWordOf(owner({ opening: undefined, last_night: undefined }));
    expect(word.title).not.toMatch(/\d/);
    expect(word.sub).toBe("서버 문장");
  });
});
