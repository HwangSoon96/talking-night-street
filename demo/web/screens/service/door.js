import { $ } from "./dom";
import { NOW, S, say } from "./state";
import { art, pal } from "./color";
import { AIR, calm, lamp } from "./motion";
import { ALLEY, withS } from "./talk";
import { jump } from "./scenes";
import { lane, spoken, words } from "./owner";
import { ORIGIN_CODE, code, url } from "./qr";
import { draw, solo, split } from "./draw";
import { size } from "./layout";

export function door(on) {
  const e = $("door");
  document.querySelectorAll("[style*=view-transition]").forEach((x) => {
    x.style.viewTransitionName = "";
    x.style.viewTransitionClass = "";
  });
  e.hidden = !on;
  document.querySelector(".wrap").inert = on;
  document.body.style.overflow = on ? "hidden" : "";
  if (!on) return;
  TURN++;
  e.innerHTML = `<div class="ph ${S.light ? "lt" : ""}" style="${pal("sky", "night", "sun").css}">${AIR}<div class="sb" aria-hidden="true" style="--t1:${NOW};--t0:${NOW}"></div><div class="top"><span class="w">${art("night", "sun")}</span>${say.sun}${lamp()}</div><div class="body fill" tabindex="-1">${withS(jump("list"), () => lane())}<p class="small">가게와 숫자는 시연용 가상 자료예요.</p><div class="dt" id="dt" aria-live="polite">${said({ t: "안녕하세요,<br>저 화양사거리 골목이에요", u: "지금 네 집이 불을 켜 두었어요.", q: "오늘은 어떻게 오셨어요?" }, 1)}</div></div><div class="dock bare reps" id="reps">${reps(["guest", "owner", "office", "who"])}</div></div><aside class="join"><p>휴대폰으로 함께 보기</p>${code(url.yajang())}<p>같은 와이파이에서 찍으면<br>손님 화면이 열려요</p></aside>`;
  split("door");
  fitDoor();
  scrollTo(0, 0);
}

let TURN = 0;

const TALK = {
  guest: {
    me: "2차 갈 데 찾고 있어요",
    wait: "불 켜진 집을 보고 있어요",
    t: "걸어서 8분이면<br>네 집이 열려 있어요",
    u: "같이 골라 봐요.",
  },
  owner: {
    me: "저 여기서 가게 해요",
    wait: "지난 기록을 보고 있어요",
    t: "사장님이셨군요,<br>반가워요",
    u: "지난 금요일 이야기부터 할게요.",
  },
  office: {
    me: "상인회에서 왔어요",
    wait: "골목 기록을 모으고 있어요",
    t: "수고 많으세요,<br>모아 둔 기록이 있어요",
    u: "누가 열기로 했는지부터 보여 드릴게요.",
  },
  who: {
    me: "골목이 말을 해요?",
    wait: "뭐라고 할지 생각하고 있어요",
    t: "네, 네 집 사장님이<br>알려 준 것만 말해요",
    u: "문을 열면 사장님이 직접 눌러서 알려 주세요. 저는 그걸 모아 전해 드려요.",
    q: "그럼, 어떻게 오셨어요?",
  },
};

const PEND = '<span class="pend" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

const reps = (a) =>
  a
    .map(
      (k, i) =>
        `<button type="button" class="rep ${k === "who" ? "alt" : ""}" data-rep="${k}" style="--i:${i}">${TALK[k].me}</button>`,
    )
    .join("");

const said = (m, first) => {
  const a = words(m.t) + 6,
    b = a + (m.u ? words(m.u) : 0) + 6;
  return `<div class="sp ${first ? "first" : ""}" style="--q:${b + (m.q ? words(m.q) : 0)}">${first ? PEND : ""}<span class="mk">${ALLEY}</span><h1 class="ttl" ${first ? 'id="dh"' : ""}>${spoken(m.t)}</h1>${m.u ? `<p class="u">${spoken(m.u, a)}</p>` : ""}${m.q ? `<p class="q1">${spoken(m.q, b)}</p>` : ""}</div>`;
};

export function answer(k) {
  const m = TALK[k],
    run = ++TURN,
    D = $("dt"),
    R = $("reps"),
    b = R.querySelector(`[data-rep=${k}]`);
  $("door").firstElementChild.classList.remove("now");
  const ask = () => {
    b.style.viewTransitionName = "";
    R.classList.add("off");
    R.inert = true;
    D.innerHTML = `<p class="mine" style="view-transition-name:me">${m.me}</p><div class="wait">${PEND}<p>${m.wait}</p></div>`;
    document.querySelector("#door .body").focus({ preventScroll: true });
    document.querySelector("#door .body").scrollTop = 1e4;
  };
  if (document.startViewTransition && !calm()) {
    b.style.viewTransitionName = "me";
    document.startViewTransition(ask).finished.catch((x) => console.error(x));
  } else ask();
  setTimeout(() => {
    if (run !== TURN) return;
    D.querySelector(".mine").style.viewTransitionName = "";
    D.querySelector(".wait").remove();
    D.insertAdjacentHTML("beforeend", said(m));
    document.querySelector("#door .body").scrollTop = 1e4;
    const n = words(m.t) + words(m.u) + 6;
    if (m.q) {
      R.innerHTML = reps(["guest", "owner", "office"]);
      R.style.setProperty("--q", +D.querySelector(".sp").style.getPropertyValue("--q"));
      R.classList.remove("off");
      R.classList.add("again");
      R.inert = false;
    } else setTimeout(() => run === TURN && enter(k), calm() ? 1800 : n * 70 + 1300);
  }, 1500);
}

export const fitDoor = () => {
  const p = document.querySelector("#door .ph");
  if (p)
    p.style.zoom = solo() || innerHeight < 501 ? 1 : Math.max(0.62, Math.min(1, (innerHeight - 24) / 812));
};

function enter(who) {
  if (who === "office") {
    location.href = "/office#plan";
    return;
  }
  if (solo()) {
    location.href = who === "owner" ? "/owner" : "/guest?from=" + ORIGIN_CODE.yajang;
    return;
  }
  const go = () => {
    door(false);
    Object.assign(S, jump(who === "owner" ? "hi" : "list"));
    $(who).dataset.in = who === "owner" ? "page" : "list";
    draw(true);
    size();
    const m = document.querySelector(who === "owner" ? "#owner .mk" : "#guest .mk");
    if (m) m.style.viewTransitionName = "mk";
    document.querySelector(`#${who} .body`).focus({ preventScroll: true });
  };
  if (!document.startViewTransition || calm()) return go();
  document.querySelector("#door .ph").style.viewTransitionName = who;
  document.querySelector("#door .mk").style.viewTransitionName = "mk";
  document.startViewTransition(go).finished.catch((x) => console.error(x));
}

export function startDoor() {
  $("door").addEventListener("click", (e) => {
    if (!e.target.closest("button")) $("door").firstElementChild?.classList.add("now");
  });
  addEventListener("pageshow", (e) => {
    if (e.persisted && !$("door").hidden) door(true);
  });
}
