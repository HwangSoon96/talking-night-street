import { describe, expect, it } from "vitest";
import { resolveOwnerView, type OwnerViewInput } from "./resolveOwnerView";

const base: OwnerViewInput = {
  phase: "operating",
  shopId: "H",
  shopState: "unknown",
  rainy: false,
  confirmedIds: ["N", "H"],
  rainAnswered: false,
};

const cases: [string, Partial<OwnerViewInput>, string][] = [
  ["모으는 중이면 약속 화면", { phase: "collecting" }, "pledge"],
  ["성사에 우리 가게가 있으면 함께 열기", { phase: "confirmed" }, "confirmed-together"],
  [
    "성사에 우리 가게가 없으면 평소대로",
    { phase: "confirmed", confirmedIds: ["N", "S"] },
    "confirmed-short",
  ],
  ["성사 목록이 비었으면 평소대로", { phase: "confirmed", confirmedIds: [] }, "confirmed-short"],
  [
    "서버가 성사 목록을 안 주면 안내문",
    { phase: "confirmed", confirmedIds: undefined },
    "confirmed-briefing",
  ],
  ["비 예보면 물어본다", { phase: "confirmed", rainy: true }, "rain"],
  [
    "비 예보에 답했으면 함께 열기",
    { phase: "confirmed", rainy: true, rainAnswered: true },
    "confirmed-together",
  ],
  [
    "비 예보여도 모자라면 평소대로",
    { phase: "confirmed", rainy: true, confirmedIds: ["N"] },
    "confirmed-short",
  ],
  [
    "쉬겠다고 했으면 쉬는 화면",
    { phase: "confirmed", rainy: true, shopState: "cancelled" },
    "resting",
  ],
  ["영업 중", { phase: "operating" }, "operating"],
  ["영업 마감 뒤", { phase: "finished", shopState: "closed" }, "finished"],
  [
    "영업 중이어도 성사에 우리 가게가 없으면 평소대로",
    { phase: "operating", confirmedIds: ["N", "S"] },
    "confirmed-short",
  ],
  [
    "영업 중이어도 성사 목록이 비었으면 평소대로",
    { phase: "operating", confirmedIds: [] },
    "confirmed-short",
  ],
  [
    "영업 중에 서버가 성사 목록을 안 주면 그대로 영업",
    { phase: "operating", confirmedIds: undefined },
    "operating",
  ],
  [
    "마감 뒤에 성사에 우리 가게가 없었으면 매출을 묻지 않는다",
    { phase: "finished", confirmedIds: ["N", "S"] },
    "finished-short",
  ],
  [
    "마감 뒤에 서버가 성사 목록을 안 주면 매출을 묻는다",
    { phase: "finished", confirmedIds: undefined },
    "finished",
  ],
];

describe("resolveOwnerView", () => {
  it.each(cases)("%s", (_name, patch, expected) => {
    expect(resolveOwnerView({ ...base, ...patch })).toBe(expected);
  });
});
