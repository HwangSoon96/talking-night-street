import { clockLabel } from "@/app/_shared/ui";
import type { Timeline } from "@/app/_shared/api/types";

const WINDOW_MS = 10 * 60 * 1000;

export type OpenCountPoint = { at: string; label: string; count: number | null };

type Span = Timeline["shops"][number]["open_spans"][number];

function windowStarts(timeline: Timeline): number[] {
  const from = Date.parse(timeline.from);
  const count = Math.round((Date.parse(timeline.to) - from) / WINDOW_MS);
  return Array.from({ length: count }, (_, index) => from + index * WINDOW_MS);
}

function limitOf(timeline: Timeline, until: string | undefined): number {
  const end = Date.parse(timeline.to);
  return until === undefined ? end : Math.min(end, Date.parse(until));
}

function covers(span: Span, start: number, limit: number): boolean {
  const end = span.to === null ? limit : Date.parse(span.to);
  return Date.parse(span.from) <= start && start < end;
}

export function shopOpenWindows(
  timeline: Timeline,
  until?: string,
): { id: string; windows: boolean[] }[] {
  const starts = windowStarts(timeline);
  const limit = limitOf(timeline, until);
  return timeline.shops.map((shop) => ({
    id: shop.id,
    windows: starts.map((start) => shop.open_spans.some((span) => covers(span, start, limit))),
  }));
}

export function openShopCounts(timeline: Timeline, until?: string): OpenCountPoint[] {
  const limit = limitOf(timeline, until);
  const rows = shopOpenWindows(timeline, until);
  return windowStarts(timeline).map((start, index) => ({
    at: new Date(start).toISOString(),
    label: clockLabel(new Date(start).toISOString()),
    count: start >= limit ? null : rows.filter((row) => row.windows[index]).length,
  }));
}

export function windowIndex(timeline: Timeline, at: string): number | null {
  const offset = Date.parse(at) - Date.parse(timeline.from);
  const index = Math.floor(offset / WINDOW_MS);
  return offset < 0 || index >= windowStarts(timeline).length ? null : index;
}
