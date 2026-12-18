import { describe, expect, it } from "vitest";
import type { Changed, Messages, Owner, Reply as ChatReply, Report } from "@/app/_shared/api/types";
import { dataOf, Harness } from "./harness";

function operatingNight() {
  const h = new Harness();
  const { host, invite } = h.create();
  const owner = h.join(invite, "owner", "dev-owner", "H");
  const guest = h.join(invite, "guest", "dev-guest");
  const office = h.join(invite, "office", "dev-office");
  const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
  h.write("/pledge", owner, {
    need: 3,
    last_order: "23:30",
    cost,
    expected_version: h.state.version,
  });
  h.step(host, "settle");
  h.step(host, "open");
  const setShop = (state: string) =>
    dataOf<Changed>(h.write("/shop-state", owner, { state, expected_version: h.state.version }));
  return { h, host, owner, guest, office, setShop };
}

const inbox = (night: ReturnType<typeof operatingNight>) =>
  dataOf<Messages>(night.h.read("/agent/messages", night.guest, { after: "0" })).items;

describe("같은 가게가 다시 열린 뒤 또 만석이 되면", () => {
  it("새 대안 메시지를 만든다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });

    night.setShop("full");
    expect(inbox(night)).toHaveLength(1);
    night.setShop("open");
    night.setShop("full");

    const messages = inbox(night);
    expect(messages).toHaveLength(2);
    expect(messages[1].message_id).not.toBe(messages[0].message_id);
    expect(messages[1].actions).toContain("show_alternative");
  });

  it("같은 만석이 이어지는 동안에는 한 번만 알린다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });

    night.setShop("full");
    night.setShop("soldout");

    expect(inbox(night)).toHaveLength(1);
  });

  it("거절했던 손님은 다시 열리면 알림을 받고, 또 만석이 되면 새 대안을 받는다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });
    night.setShop("full");
    const [first] = inbox(night);
    night.h.write("/agent/respond", night.guest, {
      message_id: first.message_id,
      action: "dismiss",
    });

    night.setShop("open");
    expect(inbox(night).map((m) => m.actions[0])).toEqual(["show_alternative", "view_reopened"]);
    night.setShop("full");

    expect(inbox(night).map((m) => m.actions[0])).toEqual([
      "show_alternative",
      "view_reopened",
      "show_alternative",
    ]);
  });
});

describe("시간표 구간 끝", () => {
  it("마친 밤에는 마지막 주문 시각에서 자른다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.step(night.host, "finish");

    const report = dataOf<Report>(
      night.h.read("/night-summary", night.office, { night: "2026-12-25" }),
    );
    const spans = Object.fromEntries(
      (report.timeline?.shops ?? []).map((shop) => [shop.id, shop.open_spans.map((s) => s.to)]),
    );
    expect(spans.N).toEqual(["2026-12-25T23:40:00+09:00"]);
    expect(spans.S).toEqual(["2026-12-25T23:20:00+09:00"]);
    expect(spans.C).toEqual(["2026-12-25T23:30:00+09:00"]);
    expect(spans.H).toEqual(["2026-12-25T23:30:00+09:00"]);
  });

  it("마지막 주문 전에 닫힌 구간과 사건 시각은 그대로다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.setShop("full");
    night.h.step(night.host, "finish");

    const report = dataOf<Report>(
      night.h.read("/night-summary", night.office, { night: "2026-12-25" }),
    );
    const hall = report.timeline?.shops.find((shop) => shop.id === "H");
    expect(hall?.open_spans[0].to).toBe("2026-12-25T22:41:00+09:00");
    expect(report.timeline?.to).toBe("2026-12-26T00:00:00+09:00");
  });

  it("영업 중에 아직 닫히지 않은 구간은 열려 있다", () => {
    const night = operatingNight();
    night.setShop("open");

    const report = dataOf<Report>(
      night.h.read("/night-summary", night.office, { night: "2026-12-25" }),
    );
    expect(report.timeline?.shops.find((shop) => shop.id === "H")?.open_spans[0].to).toBeNull();
  });
});

describe("손님 대화는 세션에 쌓인 취향을 돌려준다", () => {
  const say = (night: ReturnType<typeof operatingNight>, text: string) =>
    dataOf<ChatReply>(night.h.write("/agent/chat", night.guest, { text })).extracted_intent;

  it("이번 말이 아니라 쌓인 취향 전체를 담는다", () => {
    const night = operatingNight();
    night.setShop("open");

    say(night, "분식은 별로야");
    const intent = say(night, "따뜻한 국물 먹고 싶어");

    expect(intent).toMatchObject({ preferred_tags: ["따뜻한 국물"], rejected_kinds: ["snack"] });
  });

  it("분식도 괜찮아요라고 하면 거절에서 뺀다", () => {
    const night = operatingNight();
    night.setShop("open");
    say(night, "분식은 별로야");

    const reply = dataOf<ChatReply>(
      night.h.write("/agent/chat", night.guest, { text: "분식도 괜찮아요" }),
    );

    expect(reply.extracted_intent).toMatchObject({ rejected_kinds: [] });
    expect(reply.guide_items?.map((item) => item.id)).toContain("S");
  });

  it("따뜻한 국물은 상관없어요라고 하면 취향에서 뺀다", () => {
    const night = operatingNight();
    night.setShop("open");
    say(night, "따뜻한 국물 먹고 싶어");

    const intent = say(night, "따뜻한 국물은 상관없어요");

    expect(intent).toMatchObject({ preferred_tags: [] });
  });

  it("다시 처음부터 찾을게요라고 하면 둘 다 비운다", () => {
    const night = operatingNight();
    night.setShop("open");
    say(night, "분식은 별로야");
    say(night, "따뜻한 국물 먹고 싶어");

    const reply = dataOf<ChatReply>(
      night.h.write("/agent/chat", night.guest, { text: "다시 처음부터 찾을게요" }),
    );

    expect(reply.fallback).toBe(false);
    expect(reply.extracted_intent).toMatchObject({ preferred_tags: [], rejected_kinds: [] });
    expect(reply.guide_items?.map((item) => item.id).sort()).toEqual(["C", "H", "N", "S"]);
  });

  it("알아듣지 못한 말에도 쌓인 취향을 돌려준다", () => {
    const night = operatingNight();
    night.setShop("open");
    say(night, "분식은 별로야");

    const reply = dataOf<ChatReply>(
      night.h.write("/agent/chat", night.guest, { text: "ㅁㄴㅇㄹ" }),
    );

    expect(reply.fallback).toBe(true);
    expect(reply.extracted_intent).toMatchObject({ rejected_kinds: ["snack"] });
  });
});
