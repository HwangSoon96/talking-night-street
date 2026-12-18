import { describe, expect, it } from "vitest";
import type { Guide, Item } from "@/app/_shared/api/types";
import { resolveGuestView } from "./resolveGuestView";

const item = (id: string): Item => ({
  id,
  name: id,
  kind: "noodle",
  dalbit_voucher: false,
  perk: null,
  last_order: "23:40",
  confirmed_at: "22:30",
  margin_min: 20,
});

const guide = (status: string, ids: string[] = []): Guide => ({
  status,
  from: "Y01",
  kind: "any",
  walk_min: 8,
  crowd: "여유",
  items: ids.map(item),
});

const NIGHT_NOW = "2026-12-25T22:40:00+09:00";
const AFTER_MIDNIGHT = "2026-12-26T00:01:00+09:00";
const NOON = "2026-12-25T13:00:00+09:00";

type Row = {
  name: string;
  guide: Guide | undefined;
  now?: string;
  shopId?: string | null;
  expected: ReturnType<typeof resolveGuestView>;
};

const rows: Row[] = [
  {
    name: "첫 조회 전에는 불러오는 중",
    guide: undefined,
    shopId: "H",
    expected: { kind: "loading" },
  },
  { name: "주민 중단이면 멈춤", guide: guide("stopped"), expected: { kind: "stopped" } },
  {
    name: "에이전트가 막았다고 하면(blocked) 중단과 같이 지금 안내할 수 없음",
    guide: guide("blocked", ["H"]),
    shopId: "H",
    expected: { kind: "stopped" },
  },
  {
    name: "주민 중단은 고른 가게가 있어도 길 화면보다 먼저",
    guide: guide("stopped", ["H"]),
    shopId: "H",
    expected: { kind: "stopped" },
  },
  {
    name: "수요일 밤 9시 전이면 함께 열지 정하는 중",
    guide: guide("not_operating"),
    now: "2026-12-22T18:00:00+09:00",
    expected: { kind: "idle", reason: "deciding" },
  },
  {
    name: "수요일 밤 9시에 정해진 뒤에는 안내 시작 전",
    guide: guide("not_operating"),
    now: "2026-12-23T21:00:00+09:00",
    expected: { kind: "idle", reason: "before" },
  },
  {
    name: "안내 시작 전",
    guide: guide("not_operating"),
    now: NOON,
    expected: { kind: "idle", reason: "before" },
  },
  {
    name: "자정이 넘으면 오늘 안내는 끝",
    guide: guide("not_operating"),
    now: AFTER_MIDNIGHT,
    expected: { kind: "idle", reason: "ended" },
  },
  {
    name: "안내 시간이 아님",
    guide: guide("outside_hours"),
    expected: { kind: "idle", reason: "outside" },
  },
  { name: "열린 집이 없음", guide: guide("active"), expected: { kind: "none" } },
  { name: "목록", guide: guide("active", ["N", "H"]), expected: { kind: "list" } },
  {
    name: "고른 가게가 목록에 있으면 길 찾기",
    guide: guide("active", ["N", "H"]),
    shopId: "H",
    expected: { kind: "way", shopId: "H" },
  },
  {
    name: "고른 가게가 목록에서 빠지면 대안",
    guide: guide("active", ["N"]),
    shopId: "H",
    expected: { kind: "gone", shopId: "H" },
  },
  {
    name: "고른 가게가 빠지고 목록이 비어도 대안이 먼저",
    guide: guide("active"),
    shopId: "H",
    expected: { kind: "gone", shopId: "H" },
  },
  {
    name: "안내 시간이 아니면 고른 가게가 있어도 안내 없음",
    guide: guide("not_operating"),
    now: NOON,
    shopId: "H",
    expected: { kind: "idle", reason: "before" },
  },
];

describe("resolveGuestView", () => {
  it.each(rows)("$name", (row) => {
    const view = resolveGuestView({
      guide: row.guide,
      now: row.now ?? NIGHT_NOW,
      shopId: row.shopId ?? null,
    });
    expect(view).toEqual(row.expected);
  });
});
