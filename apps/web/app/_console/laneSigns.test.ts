import { describe, expect, it } from "vitest";
import type { Phase, Shop } from "@/app/_shared/api/types";
import type { Night } from "./doorScript";
import { laneSignsOf } from "./laneSigns";

const shop = (id: string, state: Shop["state"], name = id): Shop => ({
  id,
  name,
  kind: "korean",
  tags: [],
  dalbit_voucher: false,
  perk: null,
  need: 2,
  last_order: "23:30",
  state,
  no_show_count: 0,
});

const nightOf = (shops: Shop[], phase: Phase = "operating"): Night => ({
  phase,
  confirmed_ids: shops.map(({ id }) => id),
  stopped: false,
  rainy: false,
  crowd_level: "여유",
  shops,
});

const statusOf = (state: Shop["state"], phase?: Phase) =>
  laneSignsOf(nightOf([shop("A", state)], phase))[0].status;

describe("첫 화면 간판", () => {
  it("가게 목록과 이름은 서버가 준 것을 쓴다", () => {
    const signs = laneSignsOf(nightOf([shop("A", "open", "새 국밥집"), shop("B", "open", "빵집")]));
    expect(signs.map(({ id, name }) => [id, name])).toEqual([
      ["A", "새 국밥집"],
      ["B", "빵집"],
    ]);
  });

  it("열린 집, 탐색 중인 집, 주문할 수 없는 집 순서이고 같은 상태는 서버 순서를 지킨다", () => {
    const signs = laneSignsOf(
      nightOf([
        shop("A", "full"),
        shop("B", "unknown"),
        shop("C", "open"),
        shop("D", "unknown"),
        shop("E", "open"),
      ]),
    );
    expect(signs.map(({ id }) => id)).toEqual(["C", "E", "B", "D", "A"]);
  });

  it("열린 집만 불을 켠다", () => {
    const signs = laneSignsOf(
      nightOf([shop("A", "open"), shop("B", "unknown"), shop("C", "full")]),
    );
    expect(signs.map(({ lit }) => lit)).toEqual([true, false, false]);
  });

  it("주문할 수 없는 까닭을 글로 적는다", () => {
    expect(statusOf("open")).toBe("켜짐");
    expect(statusOf("unknown")).toBe("탐색 중");
    expect(statusOf("full")).toBe("만석");
    expect(statusOf("soldout")).toBe("재료 소진");
    expect(statusOf("closed")).toBe("영업 끝");
    expect(statusOf("cancelled")).toBe("오늘 쉼");
  });

  it("밤이 끝났거나 함께 열지 않기로 한 집은 탐색 중이라고 하지 않는다", () => {
    expect(statusOf("unknown", "finished")).toBe("꺼짐");
    const night = { ...nightOf([shop("A", "unknown")]), confirmed_ids: [] };
    expect(laneSignsOf(night)[0].status).toBe("꺼짐");
  });

  it("밤이 끝나면 서버에 열림이나 만석으로 남은 집도 불을 끄고 영업 끝으로 적는다", () => {
    const signs = laneSignsOf(nightOf([shop("A", "open"), shop("B", "full")], "finished"));
    expect(signs.map(({ lit, status }) => [lit, status])).toEqual([
      [false, "영업 끝"],
      [false, "영업 끝"],
    ]);
  });

  it("모으는 중에는 확정된 집이 없어도 탐색 중이다", () => {
    const night = { ...nightOf([shop("A", "unknown")], "collecting"), confirmed_ids: [] };
    expect(laneSignsOf(night)[0].status).toBe("탐색 중");
  });

  it("서버 값을 받기 전에는 닫았다고 하지 않고 탐색 중으로 둔다", () => {
    const signs = laneSignsOf(undefined);
    expect(signs).toHaveLength(4);
    expect(signs.every(({ lit, status }) => !lit && status === "탐색 중")).toBe(true);
  });
});
