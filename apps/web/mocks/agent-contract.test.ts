import { describe, expect, it } from "vitest";
import type {
  Changed,
  Estimate,
  Guide,
  Message,
  Messages,
  Owner,
  Progress,
  Reply,
} from "@/app/_shared/api/types";
import { dataOf, Harness } from "./harness";

function operatingNight() {
  const h = new Harness();
  const { host } = h.create();
  const owner = h.enter("owner", "dev-owner", "H");
  const guest = h.enter("guest", "dev-guest");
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
  const inbox = (after = 0): Message[] =>
    dataOf<Messages>(h.read("/agent/messages", guest, { after: String(after) })).items;
  const respond = (messageId: string, action: string) =>
    h.write("/agent/respond", guest, { message_id: messageId, action });
  return { h, host, owner, guest, setShop, inbox, respond };
}

function confirmedNight() {
  const h = new Harness();
  const { host } = h.create();
  const owner = h.enter("owner", "dev-owner", "H");
  const other = h.enter("owner", "dev-other", "N");
  const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
  h.write("/pledge", owner, {
    need: 3,
    last_order: "23:30",
    cost,
    expected_version: h.state.version,
  });
  h.step(host, "settle");
  const inbox = (who = owner): Message[] =>
    dataOf<Messages>(h.read("/agent/messages", who, { after: "0" })).items;
  const respond = (who: typeof owner, messageId: string, action: string) =>
    h.write("/agent/respond", who, { message_id: messageId, action });
  return { h, host, owner, other, inbox, respond };
}

describe("G-1 손님 알림 행동", () => {
  it("만석 알림은 show_alternative만 주고 dismiss 응답은 403 ACTION_UNAVAILABLE이다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });
    night.setShop("full");

    const [card] = night.inbox();
    expect(card.actions).toEqual(["show_alternative"]);
    expect(night.respond(card.message_id, "dismiss")).toMatchObject({
      status: 403,
      body: { code: "ACTION_UNAVAILABLE" },
    });
    expect(night.respond(card.message_id, "keep")).toMatchObject({
      status: 403,
      body: { code: "ACTION_UNAVAILABLE" },
    });
  });

  it("같은 알림에 두 번 응답하면 두 번째는 409 ALREADY_RESPONDED이다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });
    night.setShop("full");
    const [card] = night.inbox();

    expect(night.respond(card.message_id, "show_alternative").status).toBe(200);
    expect(night.respond(card.message_id, "show_alternative")).toMatchObject({
      status: 409,
      body: { code: "ALREADY_RESPONDED" },
    });
  });

  it("다시 열림 알림은 고른 손님에게 행동 없이 가고 어떤 응답도 403이다", () => {
    const night = operatingNight();
    night.setShop("open");
    night.h.write("/link", night.guest, { step: "select", from: "Y01", to_shop: "H" });
    night.setShop("full");
    night.setShop("open");

    const items = night.inbox();
    expect(items).toHaveLength(2);
    expect(items[1]).toMatchObject({ actions: [], facts: ["H.open"] });
    expect(night.respond(items[1].message_id, "view_reopened")).toMatchObject({
      status: 403,
      body: { code: "ACTION_UNAVAILABLE" },
    });
  });

  it("없는 알림에 응답하면 403 ACTION_UNAVAILABLE이다", () => {
    const night = operatingNight();
    expect(night.respond("none", "show_alternative")).toMatchObject({
      status: 403,
      body: { code: "ACTION_UNAVAILABLE" },
    });
  });
});

describe("G-2 사장님 비 예보 알림", () => {
  it("비가 오면 확정된 사장님에게 keep과 withdraw 알림이 가고 확정 아닌 사장님에게는 없다", () => {
    const night = confirmedNight();
    expect(night.inbox()).toEqual([]);
    night.h.step(night.host, "rain");

    expect(night.inbox()[0]).toMatchObject({ actions: ["keep", "withdraw"] });
    expect(night.inbox(night.other)).toHaveLength(1);
  });

  it("keep은 그대로 두고 같은 알림에 다시 응답하면 409이다", () => {
    const night = confirmedNight();
    night.h.step(night.host, "rain");
    const [message] = night.inbox();
    const before = [...night.h.state.confirmed_ids];

    const answer = night.respond(night.owner, message.message_id, "keep");

    expect(answer.status).toBe(200);
    expect(night.h.state.confirmed_ids).toEqual(before);
    expect(night.respond(night.owner, message.message_id, "withdraw")).toMatchObject({
      status: 409,
      body: { code: "ALREADY_RESPONDED" },
    });
  });

  it("withdraw는 확정 명단에서 우리 가게를 뺀다", () => {
    const night = confirmedNight();
    night.h.step(night.host, "rain");
    const [message] = night.inbox();
    expect(night.h.state.confirmed_ids).toContain("H");

    expect(night.respond(night.owner, message.message_id, "withdraw").status).toBe(200);

    expect(night.h.state.confirmed_ids).not.toContain("H");
  });

  it("알림에 없는 행동은 403 ACTION_UNAVAILABLE이다", () => {
    const night = confirmedNight();
    night.h.step(night.host, "rain");
    const [message] = night.inbox();
    for (const action of ["mark_full", "apply_pledge"]) {
      expect(night.respond(night.owner, message.message_id, action)).toMatchObject({
        status: 403,
        body: { code: "ACTION_UNAVAILABLE" },
      });
    }
  });
});

describe("G-4 사장님 말 응답의 행동", () => {
  it("정해진 뒤에는 조건도 만석도 건네지 않는다", () => {
    const night = confirmedNight();
    const say = (text: string) =>
      dataOf<Reply>(night.h.write("/agent/chat", night.owner, { text }));
    expect(say("3곳이면 열 수 있어?").actions).toEqual([]);
    expect(say("자리가 다 찼어요").actions).toEqual([]);
  });

  it("영업 중에 자리가 찼다고 하면 만석 버튼을 건넨다", () => {
    const night = operatingNight();
    night.setShop("open");
    const say = (text: string) =>
      dataOf<Reply>(night.h.write("/agent/chat", night.owner, { text }));
    expect(say("자리가 다 찼어요").actions).toEqual(["mark_full"]);
  });

  it("모으는 중에 다른 조건을 말하면 계산해 볼 조건을 건네고, 저장은 하지 않는다", () => {
    const h = new Harness();
    h.create();
    const owner = h.enter("owner", "dev-owner", "H");
    const say = (text: string) => dataOf<Reply>(h.write("/agent/chat", owner, { text }));
    expect(say("3곳으로 낮추면 어때요?")).toMatchObject({
      actions: ["apply_pledge"],
      extracted_intent: { need: 3 },
    });
    expect(say("직원 수별로 비용을 비교해 주세요").text).toContain("2명이면 72,176원(결제 2건)");
    expect(say("우리 가게 상황을 분석해 주세요")).toMatchObject({
      actions: ["apply_pledge"],
      extracted_intent: { need: 3, staff: 1 },
      sections: [{ title: "지금 상황" }, {}, { title: "이렇게 해 보세요" }, {}],
    });
    expect(say("10만 원을 더 팔면 비용이 채워져요?").text).toContain("36,088원이 채워져요");
    expect(dataOf<Owner>(h.read("/owner", owner)).pledge).toBeNull();
  });

  it("서비스와 관계없는 말은 답하지 않고 물을 수 있는 말을 건넨다", () => {
    const night = confirmedNight();
    const reply = dataOf<Reply>(
      night.h.write("/agent/chat", night.owner, { text: "비트코인 얼마야?" }),
    );
    expect(reply.text).not.toMatch(/\d/);
    expect(reply.suggestions).toHaveLength(3);
  });
});

describe("G-5 조건 사유", () => {
  it("모자라면 reason은 insufficient이다", () => {
    const night = confirmedNight();
    const cost = dataOf<Owner>(night.h.read("/owner", night.owner)).cost;
    const preview = dataOf<Estimate>(
      night.h.write("/pledge/preview", night.owner, { need: 4, last_order: "23:30", cost }),
    );
    expect(preview).toMatchObject({ eligible: false, reason: "insufficient" });
  });
});

describe("G-6 단계와 약속 오류", () => {
  it("약속 받는 단계가 아니면 /pledge는 400 PLEDGE_CLOSED이다", () => {
    const night = confirmedNight();
    const cost = dataOf<Owner>(night.h.read("/owner", night.owner)).cost;
    const reply = night.h.write("/pledge", night.owner, {
      need: 2,
      last_order: "23:30",
      cost,
      expected_version: night.h.state.version,
    });
    expect(reply).toMatchObject({ status: 400, body: { code: "PLEDGE_CLOSED" } });
  });

  it("단계가 맞지 않으면 settle, open, finish는 400 INVALID_PHASE이다", () => {
    const night = confirmedNight();
    for (const step of ["settle", "finish"]) {
      expect(night.h.step(night.host, step)).toMatchObject({
        status: 400,
        body: { code: "INVALID_PHASE" },
      });
    }
  });

  it("확정된 가게가 없으면 open은 400 NO_CONFIRMED_SHOPS이다", () => {
    const h = new Harness();
    const { host } = h.create();
    h.step(host, "settle");
    expect(h.state.confirmed_ids).toEqual([]);
    expect(h.step(host, "open")).toMatchObject({
      status: 400,
      body: { code: "NO_CONFIRMED_SHOPS" },
    });
  });
});

describe("G-7 비와 안내 멈춤은 한 번 켜면 끄지 못한다", () => {
  it("rain은 확정 단계에서만 켜지고 두 번째와 다른 단계는 400 INVALID_PHASE이다", () => {
    const h = new Harness();
    const { host } = h.create();
    expect(h.step(host, "rain")).toMatchObject({ status: 400, body: { code: "INVALID_PHASE" } });
    h.step(host, "settle");
    expect(dataOf<Progress>(h.step(host, "rain")).rainy).toBe(true);
    expect(h.step(host, "rain")).toMatchObject({ status: 400, body: { code: "INVALID_PHASE" } });
    expect(h.state.rainy).toBe(true);
  });

  it("stop을 두 번 눌러도 멈춘 채로 남는다", () => {
    const h = new Harness();
    const { host } = h.create();
    expect(dataOf<Progress>(h.step(host, "stop")).stopped).toBe(true);
    expect(dataOf<Progress>(h.step(host, "stop")).stopped).toBe(true);
  });
});

describe("G-8 걷는 시간", () => {
  it("출발지가 가게 ID나 도착 코드이면 2분이고 그 밖이면 8분이다", () => {
    const night = operatingNight();
    const walk = (from: string) =>
      dataOf<Guide>(night.h.read("/guide", night.guest, { from })).walk_min;
    expect(walk("H")).toBe(2);
    expect(walk("qr-N")).toBe(2);
    expect(walk("Y01")).toBe(8);
    expect(walk("etc")).toBe(8);
  });
});
