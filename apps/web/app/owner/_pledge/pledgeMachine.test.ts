import { describe, expect, it } from "vitest";
import { transition, type PledgeEvent, type PledgeStatus } from "./pledgeMachine";

const TABLE: [PledgeStatus, PledgeEvent, PledgeStatus][] = [
  ["briefing", "accept", "editing"],
  ["briefing", "rest", "resting"],
  ["editing", "rest", "resting"],
  ["reviewing", "rest", "resting"],
  ["resting", "reconsider", "briefing"],
  ["editing", "previewed", "reviewing"],
  ["reviewing", "edit", "editing"],
  ["reviewing", "save", "saving"],
  ["saving", "saved", "saved"],
  ["saving", "conflict", "editing"],
  ["saving", "failed", "reviewing"],
  ["saved", "revise", "editing"],
  ["saved", "suggest", "editing"],
  ["reviewing", "suggest", "editing"],
  ["briefing", "suggest", "editing"],
];

const REFUSED: [PledgeStatus, PledgeEvent][] = [
  ["resting", "previewed"],
  ["editing", "save"],
  ["saving", "save"],
  ["saving", "edit"],
  ["saving", "suggest"],
  ["saved", "save"],
  ["saved", "edit"],
  ["editing", "saved"],
  ["reviewing", "previewed"],
  ["editing", "conflict"],
  ["reviewing", "saved"],
];

describe("조건 입력과 저장의 전이", () => {
  it.each(TABLE)("%s 에서 %s 가 오면 %s", (from, event, to) => {
    expect(transition(from, event)).toBe(to);
  });

  it.each(REFUSED)("%s 에서 %s 는 받지 않고 그대로 둔다", (from, event) => {
    expect(transition(from, event)).toBe(from);
  });

  it("editing 에서는 저장으로 넘어갈 수 없다", () => {
    expect(transition("editing", "save")).toBe("editing");
  });
});
