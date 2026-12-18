import { describe, expect, it } from "vitest";
import { routePath, shopPoint, startPoint } from "./geometry";
import { routeMeters, walkLink } from "./walk-link";

describe("가는 길 계산", () => {
  it("야장에서 밤골국수까지는 약 630m이고 길의 끝에 닿는다", () => {
    expect(routeMeters("Y01", "N")).toBe(630);
    const path = routePath("Y01", "N");
    expect(path[0]).toEqual(startPoint("Y01"));
    expect(path[path.length - 1]).toEqual(shopPoint("N"));
    expect(path[0]).toEqual([127.068386, 37.541571]);
  });

  it("가게에서 출발하면 골목 안 짧은 길이고 방향이 거꾸로다", () => {
    expect(routeMeters("N", "H")).toBe(60);
    expect(routeMeters("H", "N")).toBe(60);
    expect(routePath("H", "N")[0]).toEqual(shopPoint("H"));
  });

  it("같은 곳이면 10m로 본다", () => {
    expect(routeMeters("N", "N")).toBe(10);
  });

  it("카카오 도보 길 찾기 링크에 출발과 도착 이름, 좌표를 담고 가상이라 적는다", () => {
    const link = walkLink("Y01", "N");
    expect(link).toMatch(
      /^https:\/\/map\.kakao\.com\/link\/by\/walk\/[^/]+,37\.\d{6},127\.\d{6}\/[^/]+,37\.\d{6},127\.\d{6}$/,
    );
    expect(decodeURIComponent(link)).toContain("건대 야장,37.541571,127.068386");
    expect(decodeURIComponent(link)).toContain("밤골국수(가상),37.545860,127.071459");
  });
});
