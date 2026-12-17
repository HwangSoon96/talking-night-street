import { FROM, LOG, SHOPS, STOP, TO, evs, nameOf, onAt, tally } from "./record";
import { place } from "./night";
import { live } from "./live";
import { $, still } from "./view-state";
import { hm } from "./parts";

const LIVE = (t) => {
  const n = onAt(t);
  const { u, r, a } = evs();
  if (STOP && t >= STOP)
    return [
      "주민 요청으로 새 안내를 멈췄어요",
      "손님 화면의 길 찾기도 함께 멈췄어요. 이미 온 손님은 그대로 받아요.",
    ];
  if (!n && t >= 1380)
    return ["오늘 밤 주문이 모두 끝났어요", "마감한 기록은 내일 아침에 정리해서 보여 드릴게요."];
  if (a && t >= a.t)
    return [
      u
        ? `한식집이 놓친 손님을 ${nameOf(a.shop)}이 이어받았어요`.replace("카페이", "카페가")
        : `손님 1팀이 ${nameOf(a.shop)}에 도착했어요`,
      `지금 ${n}곳에서 주문할 수 있어요. 도착은 가게 QR로 확인했고, 결제했는지는 몰라요.`,
    ];
  if (r && t >= r.t)
    return [
      `손님 1팀이 ${nameOf(r.shop)}${r.shop === "C" ? "로" : "으로"} 걸어가고 있어요`,
      `손님이 ${nameOf(r.shop)} 길 찾기를 눌렀어요.${u ? ` 한식집은 ${u.why}이에요.`.replace("떨어짐이에요", "가 떨어졌어요").replace("마감이에요", "마감했어요") : ""}`,
    ];
  if (u && t >= u.t)
    return [
      "한식집이 손님을 더 못 받아요. 1팀이 갈 곳을 찾고 있어요",
      "다른 한식 가게가 없어 놓친 손님으로 적었어요.",
    ];
  if (n === SHOPS.length) return ["네 곳에 모두 불이 켜졌어요", "약속한 가게가 모두 “열었어요”를 눌렀어요."];
  return [`지금 ${n}곳에 불이 켜졌어요`, `${SHOPS.length - n}곳은 아직 “열었어요”를 누르지 않았어요.`];
};

export function tick() {
  place();
  if (live.when !== "live") return;
  const [h, p] = LIVE(live.now);
  if (h !== live.said) {
    live.said = h;
    $("live").textContent = live.raf ? "" : h;
  }
  $("h1").textContent = h;
  $("lead").textContent = p;
  const v = {
    on: onAt(live.now) + "곳",
    miss: tally(live.now, "unmet") + "건",
    route: tally(live.now, "route") + "건",
    come: tally(live.now, "arrive") + "건",
  };
  for (const k in v) $("n-" + k).firstChild.textContent = v[k];
  $("t").value = live.now;
  $("t").setAttribute("aria-valuetext", hm(live.now));
  $("play").textContent = live.raf ? "멈추기" : "밤 돌려 보기";
}

export function stop() {
  cancelAnimationFrame(live.raf);
  live.raf = 0;
}

export function play() {
  if (live.raf) {
    stop();
    return tick();
  }
  if (live.now >= TO) live.now = FROM;
  if (still()) {
    const n = [1320, 1350, ...LOG.filter((e) => e.k !== "pick").map((e) => e.t), 1421]
      .sort((a, b) => a - b)
      .find((t) => t > live.now);
    live.now = n || FROM;
    return tick();
  }
  let last = performance.now();
  const go = (t) => {
    const p = live.now + ((t - last) / 1000) * (live.now > 1348 && live.now < 1386 ? 3 : 9);
    last = t;
    live.now = Math.min(TO, p);
    if (live.now >= TO) {
      stop();
      live.now = TO;
      return tick();
    }
    live.raf = requestAnimationFrame(go);
    tick();
  };
  live.raf = requestAnimationFrame(go);
}
