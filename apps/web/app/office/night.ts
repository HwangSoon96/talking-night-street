import { createParser } from "nuqs";
import type { FinishedNight } from "@/app/_shared/api/types";

export const NIGHT = "2026-12-25";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const PAST_REPORT = /^(\d{4}-\d{2}-\d{2})\.([1-9]\d*)$/;

export function weekdayOf(night: string): string {
  return WEEKDAYS[new Date(`${night}T00:00:00Z`).getUTCDay()];
}

export function nightLabel(night: string): string {
  const date = new Date(`${night}T00:00:00Z`);
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 ${weekdayOf(night)}요일 밤`;
}

export function reportLabel({ night, epoch }: FinishedNight): string {
  return `${nightLabel(night)}, ${epoch}회차`;
}

export function isSameReport(a: FinishedNight, b: FinishedNight): boolean {
  return a.night === b.night && a.epoch === b.epoch;
}

export const pastReportParser = createParser<FinishedNight>({
  parse(value) {
    const matched = PAST_REPORT.exec(value);
    if (!matched || Number.isNaN(Date.parse(matched[1]))) return null;
    return { night: matched[1], epoch: Number(matched[2]) };
  },
  serialize: ({ night, epoch }) => `${night}.${epoch}`,
  eq: isSameReport,
});
