import { kindLabel, wonLabel } from "@/app/_shared/ui";

function wholeNumber(value: string): number | null {
  return /^\d+$/.test(value) ? Number(value) : null;
}

function describeUnmet(rest: string): string | null {
  const match = /^([a-z]+)_(\d+)$/.exec(rest);
  return match ? `${kindLabel(match[1])}을 찾다 못 찾은 손님 ${match[2]}팀` : null;
}

function describeCandidate(rest: string): string | null {
  const match = /^ratio_(\d+(?:\.\d+)?)$/.exec(rest);
  return match ? `이번 금요일 지하철 승차는 평소의 ${match[1]}배예요` : null;
}

function describeSettle(rest: string): string | null {
  const match = /^count_(\d+)$/.exec(rest);
  return match ? `${match[1]}곳이 모여 열 수 있어요` : null;
}

function describeBreakEven(rest: string): string | null {
  const amount = wholeNumber(rest);
  return amount === null ? null : `손익 기준은 ${wonLabel(amount)}이에요`;
}

const DESCRIBERS: Record<string, (rest: string) => string | null> = {
  unmet: describeUnmet,
  candidate: describeCandidate,
  settle: describeSettle,
  break_even: describeBreakEven,
};

function describe(fact: string): string | null {
  const dot = fact.indexOf(".");
  if (dot < 0) return null;
  const describer = DESCRIBERS[fact.slice(0, dot)];
  return describer ? describer(fact.slice(dot + 1)) : null;
}

export function factLabels(facts: readonly string[]): string[] {
  return facts.map(describe).filter((label): label is string => label !== null);
}
