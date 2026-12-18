import { describe, expect, it } from "vitest";
import type {
  Answer,
  Changed,
  Estimate,
  Guide,
  Linked,
  Message,
  Messages,
  Owner,
  Progress,
  Reply as ChatReply,
  Report,
  Reset,
  SearchResult as Results,
  Shop,
  ShopSummary,
  Snapshot,
} from "@/app/_shared/api/types";
import { dataOf, Harness } from "./harness";

type Who = ReturnType<Harness["join"]>;

function startNight() {
  const h = new Harness();
  const { host, invite } = h.create();
  return {
    h,
    host,
    invite,
    owner: h.join(invite, "owner", "dev-owner", "H"),
    guest: h.join(invite, "guest", "dev-guest"),
    office: h.join(invite, "office", "dev-office"),
  };
}

function confirmFourShops({ h, owner }: ReturnType<typeof startNight>) {
  const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
  h.write("/pledge", owner, {
    need: 3,
    last_order: "23:30",
    cost,
    expected_version: h.state.version,
  });
}

function guestSays(h: Harness, guest: Who, text: string) {
  return dataOf<ChatReply>(h.write("/agent/chat", guest, { text }));
}

function playOneNight(night: ReturnType<typeof startNight>) {
  const { h, host, owner, guest, office } = night;

  const owner0 = dataOf<Owner>(h.read("/owner", owner));
  expect(owner0.phase).toBe("collecting");
  expect(owner0.pledge).toBeNull();
  const preview0 = dataOf<Estimate>(
    h.write("/pledge/preview", owner, { need: 4, last_order: "23:30", cost: owner0.cost }),
  );
  expect(preview0).toMatchObject({
    eligible: false,
    count: 0,
    target: 36088,
    teams: 1,
    saved: false,
  });

  const asked = dataOf<ChatReply>(
    h.write("/agent/chat", owner, {
      text: "이번 금요일에 우리 조건을 3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번에 한식 찾다가 돌아간 사람 많았어?",
    }),
  );
  expect(asked.extracted_intent).toMatchObject({ need: 3, staff: 1 });
  expect(asked.actions).toEqual(["apply_pledge"]);
  expect(asked.fallback).toBe(false);

  const version = h.state.version;
  const saved = dataOf<Estimate>(
    h.write("/pledge", owner, {
      need: 3,
      last_order: "23:30",
      cost: owner0.cost,
      perk: "음료 1잔",
      expected_version: version,
    }),
  );
  expect(saved).toMatchObject({ eligible: true, count: 4, saved: true });
  expect(dataOf<Owner>(h.read("/owner", owner)).pledge?.need).toBe(3);

  const settled = dataOf<Progress>(h.step(host, "settle"));
  expect(settled).toMatchObject({ phase: "confirmed", confirmed_ids: ["N", "S", "C", "H"] });
  expect(h.state.now).toBe("2026-12-23T21:00:00+09:00");

  h.step(host, "open");
  const crowd = dataOf<Progress>(h.step(host, "crowd"));
  expect(crowd).toMatchObject({ phase: "operating", crowd_level: "보통" });
  expect(h.state.now).toBe("2026-12-25T22:30:00+09:00");
  const snapshot = dataOf<Snapshot>(h.read("/demo/state", host));
  expect(snapshot.shops.map((s: Shop) => `${s.id}:${s.state}`)).toEqual([
    "N:open",
    "S:open",
    "C:open",
    "H:unknown",
  ]);

  const reply = guestSays(h, guest, "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야");
  expect(reply.extracted_intent).toMatchObject({
    preferred_tags: ["따뜻한 국물", "해장"],
    rejected_kinds: ["snack"],
  });

  dataOf<Changed>(
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version }),
  );
  const withH = dataOf<ChatReply>(h.write("/agent/chat", guest, { text: "따뜻한 국물 먹고 싶어" }));
  expect(withH.guide_items?.map((i) => i.id)).toEqual(["N", "H"]);
  dataOf<Linked>(h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" }));

  expect(dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" })).items).toHaveLength(0);
  dataOf<Changed>(
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version }),
  );
  const inbox = dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" }));
  expect(inbox.items).toHaveLength(1);
  const card: Message = inbox.items[0];
  expect(card).toMatchObject({
    text: "국수집도 볼까요?",
    facts: ["H.full", "N.open", "N.margin_62"],
    actions: ["show_alternative", "dismiss"],
  });
  expect(dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).unmet).toEqual({
    korean: 1,
  });

  const alt = dataOf<Answer>(
    h.write("/agent/respond", guest, { message_id: card.message_id, action: "show_alternative" }),
  );
  expect(alt.status).toBe("ok");
  expect(alt.guide?.items.map((i) => i.id)).toEqual(["N", "C"]);
  expect(alt.text).toContain("거절하신 분식을 빼고");

  dataOf<Linked>(h.write("/link", guest, { step: "select", from: "Y01", to_shop: "N" }));
  const route = dataOf<Linked>(
    h.write("/link", guest, { step: "route", from: "Y01", to_shop: "N" }),
  );
  expect(route.counted).toBe(true);
  const first = dataOf<Linked>(
    h.write("/link", guest, { step: "arrive", from: "Y01", to_shop: "N" }),
  );
  const second = dataOf<Linked>(
    h.write("/link", guest, { step: "arrive", from: "Y01", to_shop: "N" }),
  );
  expect(first).toMatchObject({ counted: true, attributed_from: "Y01", map_url: null });
  expect(second.counted).toBe(false);

  const live = dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" }));
  expect(live).toMatchObject({
    arrivals: 1,
    lost_sessions: 1,
    alternative_arrivals: 1,
    alternative_rate: 1,
    fulfillment_rate: null,
  });

  h.step(host, "finish");
  expect(h.state.now).toBe("2026-12-26T00:01:00+09:00");
  const done = dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" }));
  expect(done.phase).toBe("finished");
  expect(done.alley_sales_total).toEqual({ low: 180000, high: 240000 });
  expect(done.fulfillment_rate).toBe(1);
  expect(done.by_shop).toEqual({ N: 1, S: 0, C: 0, H: 0 });
  expect(done.share_url).toBe("/guest?from=Y01");
  const events = done.timeline?.events.map((e) => `${e.type}:${e.shop_id}`);
  expect(events).toEqual(["unmet:H", "route:N", "alternative_arrive:N"]);
  expect(done.timeline?.events[0].at).toBe("2026-12-25T22:41:00+09:00");
  expect(done.timeline?.events[1].at).toBe("2026-12-25T22:43:00+09:00");
  expect(done.timeline?.events[2].at).toBe("2026-12-25T22:52:00+09:00");

  expect(dataOf<ShopSummary>(h.read("/night-summary", owner, { night: "2026-12-25" }))).toEqual({
    shop_id: "H",
    routes: 0,
    arrivals: 0,
  });
  expect(dataOf<Owner>(h.read("/owner", owner)).briefing).toContain("1팀");
}

describe("ABC-01 T0~T7을 두 번 반복한다", () => {
  it("한 밤을 끝까지 진행하고 reset 뒤에 같은 토큰으로 한 번 더 진행한다", () => {
    const night = startNight();
    playOneNight(night);

    const reset = dataOf<Reset>(night.h.write("/demo/reset", night.host));
    expect(reset.epoch).toBe(2);
    expect(reset.phase).toBe("collecting");
    expect(reset.guest_invite).not.toBe(night.invite);
    expect(night.h.state.version).toBe(1);
    expect(night.h.state.now).toBe("2026-12-22T18:00:00+09:00");

    playOneNight(night);
  });

  it("공간을 다시 만들면 새 공간이고 이전 토큰은 쓸 수 없다", () => {
    const { h, owner, host } = startNight();
    const before = h.state.space;
    h.create();
    expect(h.state.space).not.toBe(before);
    expect(h.read("/owner", owner).status).toBe(401);
    expect(h.read("/demo/state", host).status).toBe(401);
  });
});

describe("오류 코드", () => {
  it("모르는 토큰은 401 UNAUTHORIZED", () => {
    const { h } = startNight();
    const reply = h.call("GET", "/owner", { token: "nope" });
    expect(reply.status).toBe(401);
    expect(reply.body).toMatchObject({ code: "UNAUTHORIZED" });
    expect(h.call("GET", "/owner").status).toBe(401);
  });

  it("역할이 다르면 403 FORBIDDEN_ROLE", () => {
    const { h, guest, owner } = startNight();
    expect(h.read("/owner", guest)).toMatchObject({
      status: 403,
      body: { code: "FORBIDDEN_ROLE" },
    });
    expect(h.read("/demo/state", owner)).toMatchObject({
      status: 403,
      body: { code: "FORBIDDEN_ROLE" },
    });
    expect(h.write("/shop-state", guest, { state: "open", expected_version: 1 }).status).toBe(403);
    expect(h.read("/night-summary", guest, { night: "2026-12-25" }).status).toBe(403);
  });

  it("지난 epoch로 쓰면 409 STALE_EPOCH", () => {
    const { h, owner, host } = startNight();
    h.write("/demo/reset", host);
    const reply = h.call("POST", "/shop-state", {
      token: owner.token,
      device: owner.device,
      body: { request_id: "late", epoch: 1, state: "open", expected_version: 1 },
    });
    expect(reply).toMatchObject({ status: 409, body: { code: "STALE_EPOCH" } });
  });

  it("오래된 version으로 저장하면 409 STALE_VERSION이고 저장되지 않는다", () => {
    const { h, owner } = startNight();
    const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
    const reply = h.write("/pledge", owner, {
      need: 3,
      last_order: "23:30",
      cost,
      expected_version: 99,
    });
    expect(reply).toMatchObject({ status: 409, body: { code: "STALE_VERSION" } });
    expect(dataOf<Owner>(h.read("/owner", owner)).pledge).toBeNull();
  });

  it("전이 표를 어기면 422 INVALID_TRANSITION", () => {
    const { h, owner } = startNight();
    const reply = h.write("/shop-state", owner, {
      state: "full",
      expected_version: h.state.version,
    });
    expect(reply).toMatchObject({ status: 422, body: { code: "INVALID_TRANSITION" } });
    expect(
      h.write("/demo/step", { token: h.state.hostToken, device: "d" }, { step: "open" }).status,
    ).toBe(422);
  });

  it("주민 중단 중에는 길 찾기가 409 GUIDE_STOPPED이고 안내 목록은 stopped다", () => {
    const { h, host, guest } = startNight();
    h.step(host, "settle");
    h.step(host, "open");
    expect(dataOf<Progress>(h.step(host, "stop")).stopped).toBe(true);
    const guide = dataOf<Guide>(h.read("/guide", guest, { from: "Y01", kind: "any" }));
    expect(guide).toMatchObject({ status: "stopped", items: [] });
    const route = h.write("/link", guest, { step: "route", from: "Y01", to_shop: "N" });
    expect(route).toMatchObject({ status: 409, body: { code: "GUIDE_STOPPED" } });
    h.step(host, "stop");
    expect(dataOf<Guide>(h.read("/guide", guest, { from: "Y01" })).status).toBe("active");
  });

  it("초대 코드가 틀리면 401", () => {
    const { h } = startNight();
    expect(h.call("POST", "/demo/join", { body: { invite: "wrong", role: "guest" } }).status).toBe(
      401,
    );
  });
});

describe("같은 request_id는 두 번 실행하지 않는다", () => {
  it("shop-state를 같은 request_id로 두 번 보내도 한 번만 바뀌고 version도 한 번만 오른다", () => {
    const { h, owner } = startNight();
    const body = { request_id: "same", epoch: 1, state: "open", expected_version: h.state.version };
    h.step({ token: h.state.hostToken, device: "d" }, "settle");
    const bodyNow = { ...body, expected_version: h.state.version };
    const first = h.call("POST", "/shop-state", {
      token: owner.token,
      device: owner.device,
      body: bodyNow,
    });
    const versionAfter = h.state.version;
    const second = h.call("POST", "/shop-state", {
      token: owner.token,
      device: owner.device,
      body: bodyNow,
    });
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(h.state.version).toBe(versionAfter);
  });

  it("같은 request_id의 step은 한 번만 실행한다", () => {
    const { h, host } = startNight();
    const body = { request_id: "once", epoch: 1, step: "settle" };
    h.call("POST", "/demo/step", { token: host.token, body });
    const again = h.call("POST", "/demo/step", { token: host.token, body });
    expect(again.status).toBe(200);
    expect(h.state.phase).toBe("confirmed");
  });
});

describe("미리 보기와 저장", () => {
  it("한식 조건 3으로 미리 보면 4곳, 4로 미리 보면 0곳이고 저장하지 않는다", () => {
    const { h, owner } = startNight();
    const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
    const three = dataOf<Estimate>(
      h.write("/pledge/preview", owner, { need: 3, last_order: "23:30", cost }),
    );
    const four = dataOf<Estimate>(
      h.write("/pledge/preview", owner, { need: 4, last_order: "23:30", cost }),
    );
    expect(three).toMatchObject({ eligible: true, count: 4, reason: null, saved: false });
    expect(four).toMatchObject({ eligible: false, count: 0, reason: "not_enough" });
    expect(dataOf<Owner>(h.read("/owner", owner)).pledge).toBeNull();
  });

  it("미이행 2회 가게는 성사 셈에서 빠진다", () => {
    const { h, owner } = startNight();
    h.state.shops.H.no_show_count = 2;
    const cost = dataOf<Owner>(h.read("/owner", owner)).cost;
    const preview = dataOf<Estimate>(
      h.write("/pledge/preview", owner, { need: 1, last_order: "23:30", cost }),
    );
    expect(preview).toMatchObject({ eligible: false, reason: "excluded_no_show" });
  });

  it("성사가 0곳이면 settle은 confirmed이고 명단은 빈 배열이다", () => {
    const { h, host } = startNight();
    expect(dataOf<Progress>(h.step(host, "settle"))).toMatchObject({
      phase: "confirmed",
      confirmed_ids: [],
    });
    expect(dataOf<Progress>(h.step(host, "open")).phase).toBe("operating");
  });

  it("rain은 확정 상태에서 금요일 낮으로 옮기고 open에서 22:30이 된다", () => {
    const { h, host, owner } = startNight();
    h.step(host, "settle");
    h.step(host, "rain");
    expect(h.state.now).toBe("2026-12-25T13:00:00+09:00");
    const view = dataOf<Owner>(h.read("/owner", owner));
    expect(view.rainy).toBe(true);
    expect(view.briefing).toContain("비");
    h.step(host, "open");
    expect(h.state.now).toBe("2026-12-25T22:30:00+09:00");
  });

  it("카페 사장에게는 최근 2밤 비용 경고가 나오고 history는 본인 것만 나온다", () => {
    const { h, invite } = startNight();
    const cafe = h.join(invite, "owner", "dev-cafe", "C");
    const view = dataOf<Owner>(h.read("/owner", cafe));
    expect(view.briefing).toContain("2밤");
    expect(view.history.map((r) => r.shop)).toEqual(["C", "C"]);
    expect(view.confirmed_ids).toEqual([]);
  });

  it("한식 사장 T0 브리핑은 36,088원 손익 안내다", () => {
    const { h, owner } = startNight();
    const view = dataOf<Owner>(h.read("/owner", owner));
    expect(view.briefing).toContain("36,088원");
    expect(view.history).toEqual([]);
  });
});

describe("손님 안내와 대화", () => {
  function operating() {
    const night = startNight();
    confirmFourShops(night);
    night.h.step(night.host, "settle");
    night.h.step(night.host, "open");
    return night;
  }

  it("A-03 분식은 별로야 뒤에 H가 만석이면 show_alternative는 분식을 빼고 국수집을 먼저 준다", () => {
    const { h, owner, guest } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    guestSays(h, guest, "분식은 별로야");
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" });
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version });
    const [card] = dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" })).items;
    const answer = dataOf<Answer>(
      h.write("/agent/respond", guest, { message_id: card.message_id, action: "show_alternative" }),
    );
    expect(answer.guide?.items.map((i) => i.id)).toEqual(["N", "C"]);
  });

  it("B-02 H를 고른 뒤 만석이 되면 동업종 대안이 없어 재검색 없이 한식 미충족이 1건 기록된다", () => {
    const { h, owner, guest, office } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" });
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version });
    expect(dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).unmet).toEqual(
      { korean: 1 },
    );
    const search = dataOf<Results>(h.write("/search", guest, { from: "Y01", kind: "korean" }));
    expect(search).toMatchObject({ result: "unmet", reasons: ["korean.none"], counted: false });
    expect(dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).unmet).toEqual(
      { korean: 1 },
    );
  });

  it("고른 가게가 만석이면 같은 업종 대안이 없을 때 그 업종 미충족을 센다", () => {
    const { h, guest, office, invite } = operating();
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "N" });
    const noodleOwner = h.join(invite, "owner", "dev-n", "N");
    h.write("/shop-state", noodleOwner, { state: "full", expected_version: h.state.version });
    expect(dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).unmet).toEqual(
      { noodle: 1 },
    );
  });

  it("같은 만석이 이어지는 동안에는 대안 메시지를 두 번 만들지 않는다", () => {
    const { h, owner, guest } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" });
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version });
    h.write("/shop-state", owner, { state: "soldout", expected_version: h.state.version });
    expect(dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" })).items).toHaveLength(
      1,
    );
  });

  it("dismiss 뒤 가게가 다시 열리면 재개 메시지가 한 번 온다", () => {
    const { h, owner, guest } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" });
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version });
    const [card] = dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" })).items;
    h.write("/agent/respond", guest, { message_id: card.message_id, action: "dismiss" });
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    const items = dataOf<Messages>(
      h.read("/agent/messages", guest, { after: String(card.seq) }),
    ).items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      text: "한식집이 다시 손님을 받아요",
      actions: ["view_reopened"],
    });
  });

  it("대안이 하나도 없으면 글로만 알리고 버튼은 없다", () => {
    const { h, owner, guest, invite } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    h.write("/link", guest, { step: "select", from: "Y01", to_shop: "H" });
    for (const shop of ["N", "S", "C"]) {
      const other = h.join(invite, "owner", `dev-${shop}`, shop);
      h.write("/shop-state", other, { state: "closed", expected_version: h.state.version });
    }
    h.write("/shop-state", owner, { state: "full", expected_version: h.state.version });
    const items = dataOf<Messages>(h.read("/agent/messages", guest, { after: "0" })).items;
    expect(items).toHaveLength(1);
    expect(items[0].actions).toEqual([]);
  });

  it("메뉴와 가격을 물으면 확인되지 않았다고 답한다", () => {
    const { h, guest } = operating();
    const reply = guestSays(h, guest, "국수 메뉴 가격이 얼마야?");
    expect(reply.text).toContain("실제 메뉴 정보는 확인되지 않아");
    expect(reply.fallback).toBe(false);
  });

  it("못 알아들으면 fallback이 true다", () => {
    const { h, guest } = operating();
    expect(guestSays(h, guest, "ㅁㄴㅇㄹ").fallback).toBe(true);
  });

  it("같은 시각 이후 4곳이 열려 있으면 H를 연 뒤 안내 목록은 4곳이고 여유가 큰 순이다", () => {
    const { h, owner, guest } = operating();
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    const guide = dataOf<Guide>(h.read("/guide", guest, { from: "Y01", kind: "any" }));
    expect(guide.items.map((i) => i.id)).toEqual(["N", "C", "H", "S"]);
    expect(guide).toMatchObject({ status: "active", walk_min: 8, crowd: "여유" });
  });
});

describe("owner chat", () => {
  it("비용, 왜 금요일, 다른 집 조건, 손님이 올까, 만석을 각각 답한다", () => {
    const { h, owner } = startNight();
    const say = (text: string) => dataOf<ChatReply>(h.write("/agent/chat", owner, { text }));
    expect(say("비용이 얼마나 들어?").text).toContain("36,088원");
    expect(say("왜 금요일이야?").text).toContain("1.25배");
    expect(say("다른 집 조건은 뭐야?").text).toContain("말씀드리지 않아요");
    expect(say("손님이 올까?").text).toContain("약속드릴 수 없어요");
    const full = say("자리가 다 찼어요");
    expect(full.actions).toEqual(["mark_full"]);
  });

  it("mark_full 응답은 사장이 확인한 뒤에만 가게를 만석으로 바꾼다", () => {
    const { h, owner, host } = startNight();
    h.step(host, "settle");
    h.step(host, "open");
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    const chat = dataOf<ChatReply>(h.write("/agent/chat", owner, { text: "자리가 다 찼어요" }));
    expect(chat.actions).toContain("mark_full");
    expect(h.state.shops.H.state).toBe("open");
    const answer = dataOf<Answer>(
      h.write("/agent/respond", owner, { message_id: "none", action: "mark_full" }),
    );
    expect(answer.status).toBe("ok");
    expect(h.state.shops.H.state).toBe("full");
  });
});

describe("검색과 매출", () => {
  it("안내 시간이 아니면 검색 결과는 blocked이고 세지 않는다", () => {
    const { h, guest } = startNight();
    const first = dataOf<Results>(h.write("/search", guest, { from: "Y01", kind: "any" }));
    expect(first).toMatchObject({ result: "blocked", reasons: ["not_operating"], counted: false });
  });

  it("확인 안 된 가게만 있으면 unknown으로 나눈다", () => {
    const night = startNight();
    const { h, host, guest } = night;
    confirmFourShops(night);
    h.step(host, "settle");
    h.step(host, "open");
    const first = dataOf<Results>(h.write("/search", guest, { from: "Y01", kind: "korean" }));
    const again = dataOf<Results>(h.write("/search", guest, { from: "Y01", kind: "korean" }));
    expect(first).toMatchObject({ result: "unknown", reasons: ["H.unknown"], counted: true });
    expect(again.counted).toBe(false);
  });

  it("사장 매출 구간은 손익과 비교한 결과를 돌려주고 골목 합계에 더한다", () => {
    const { h, host, owner, office } = startNight();
    h.step(host, "settle");
    h.step(host, "open");
    h.step(host, "finish");
    expect(
      dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).alley_sales_total,
    ).toEqual({ low: 180000, high: 240000 });
    expect(h.write("/sales", owner, { low: 10000, high: 20000 }).body.data).toEqual({
      outcome: "below",
    });
    expect(
      dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" })).alley_sales_total,
    ).toEqual({ low: 190000, high: 260000 });
    expect(h.write("/sales", owner, { low: 30000, high: 50000 }).body.data).toEqual({
      outcome: "uncertain",
    });
  });

  it("turned-away 합계는 0 아래로 내려가지 않는다", () => {
    const { h, owner } = startNight();
    expect(h.write("/turned-away", owner, { delta: 1 }).body.data).toEqual({ total: 1 });
    expect(h.write("/turned-away", owner, { delta: -1 }).body.data).toEqual({ total: 0 });
    expect(h.write("/turned-away", owner, { delta: -1 }).body.data).toEqual({ total: 0 });
  });

  it("확정 3곳 미만이면 가게별 도착 수와 경로 사건을 숨긴다", () => {
    const { h, host, owner, office, guest } = startNight();
    h.write("/pledge", owner, {
      need: 1,
      last_order: "23:30",
      cost: dataOf<Owner>(h.read("/owner", owner)).cost,
      expected_version: h.state.version,
    });
    h.state.shops.N.need = 1;
    h.state.shops.S.need = 9;
    h.state.shops.C.need = 9;
    h.step(host, "settle");
    h.step(host, "open");
    h.write("/shop-state", owner, { state: "open", expected_version: h.state.version });
    h.write("/link", guest, { step: "route", from: "Y01", to_shop: "H" });
    const report = dataOf<Report>(h.read("/night-summary", office, { night: "2026-12-25" }));
    expect(report.confirmed_shops.length).toBeLessThan(3);
    expect(report.by_shop).toBeNull();
    expect(report.timeline?.events).toEqual([]);
  });
});
