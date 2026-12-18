import { describe, expect, it } from "vitest";
import { nextEntrance, type EntranceSnapshot } from "./useEntrance";

const list: EntranceSnapshot = { kind: "list", shopId: null, listing: "all", dismissed: null };
const way: EntranceSnapshot = { kind: "way", shopId: "N", listing: "all", dismissed: null };

describe("손님 화면 입장 방식", () => {
  it("처음 목록이 뜨면 list, 다른 화면이면 page", () => {
    expect(nextEntrance(null, list, "")).toBe("list");
    expect(nextEntrance(null, { ...list, kind: "none" }, "")).toBe("page");
  });

  it("가게를 고르면 way, 다른 집으로 돌아오면 back", () => {
    expect(nextEntrance(list, way, "list")).toBe("way");
    expect(nextEntrance(way, list, "way")).toBe("back");
  });

  it("가는 길에 만석이 되면 같은 가게라도 way로 다시 들어온다", () => {
    expect(nextEntrance(way, { ...way, kind: "gone" }, "way")).toBe("way");
  });

  it("목록에서 말을 바꾸면 told, 괜찮아요를 누르면 act, 그대로면 유지", () => {
    expect(nextEntrance(list, { ...list, listing: "kind:korean" }, "list")).toBe("told");
    const gone: EntranceSnapshot = { ...way, kind: "gone" };
    expect(nextEntrance(gone, { ...gone, dismissed: "m1" }, "way")).toBe("act");
    expect(nextEntrance(list, { ...list }, "list")).toBe("list");
  });
});
