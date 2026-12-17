import { S, WORD, settle } from "./state";
import { answer, door, fitDoor } from "./door";
import { $ } from "./dom";
import { pal } from "./color";
import { airStill, beam, calm, change, lamp, pure } from "./motion";
import { draw } from "./draw";
import { ask1 } from "./dialog";
import { closeTalk, live2, openTalk } from "./talk";
import { live } from "./live";
import { size } from "./layout";
import { find, keep, rec } from "./night-log";
import { ANS, EG, guest, want } from "./guest";
import { hush, speak, talking } from "./speech";
import { jump } from "./scenes";
import { fit, maps } from "./map";
import { owner } from "./owner";

let timer;

const tab = (t) =>
  document.querySelector(`#tabs [data-tab=${t}]`) &&
  ((document.body.dataset.tab = t),
  document
    .querySelectorAll("#tabs button")
    .forEach((x) => x.setAttribute("aria-pressed", x.dataset.tab === t)));

export function startActions() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button,a[data-a]");
    if (!b) return;
    const d = b.dataset,
      now = Date.now();
    let q = "",
      msg = "",
      top = false,
      n = S.at;
    if (d.rep) {
      answer(d.rep);
      return;
    }
    if (d.light) {
      S.light = !S.light;
      try {
        localStorage.setItem("light", S.light ? "1" : "0");
      } catch {}
      const at = b.closest("#door,#owner,#guest,#panel").id,
        back = () => document.querySelector(`#${at} [data-light]`)?.focus({ preventScroll: true });
      $("live").textContent = S.light ? "밝은 화면이에요" : "어두운 화면이에요";
      if (at === "door") {
        const e = $("door").firstElementChild;
        e.style.cssText = pal("sky", "night", "sun").css;
        e.classList.toggle("lt", S.light);
        b.outerHTML = lamp();
        fitDoor();
        back();
      } else
        change(
          () => {
            draw();
            back();
          },
          { weather: true },
        );
      return;
    }
    if (d.dlg) {
      ask1(d.dlg);
      return;
    }
    if (d.dev !== undefined || d.ori) {
      closeTalk(false);
      const k = d.ori ? "[data-ori]" : `[data-dev="${d.dev}"]`;
      if (d.ori) live.ORI = live.ORI === "wide" ? "tall" : "wide";
      else live.DEV = d.dev;
      draw();
      size();
      draw();
      document.querySelector("#panel " + k).focus({ preventScroll: true });
      $("live").textContent = live.DEV
        ? `${live.DEV === "owner" ? "사장님" : "손님"} 화면을 태블릿 ${live.ORI === "wide" ? "가로" : "세로"}로 보여요`
        : "휴대폰으로 보여요";
      return;
    }
    if (d.crowd || d.stop) {
      const k = d.crowd ? "crowd" : "stop";
      S[k] = !S[k];
      keep();
      $("live").textContent =
        k === "stop"
          ? S.stop
            ? "주민 요청으로 손님 안내를 멈췄어요"
            : "안내를 다시 시작했어요"
          : S.crowd
            ? "야장이 보통으로 바뀌었어요"
            : "야장이 여유로 바뀌었어요";
      change(() => {
        draw();
        document.querySelector(`[data-${k}]`).focus({ preventScroll: true });
      });
      return;
    }
    if (d.eg) {
      find(EG, b);
      return;
    }
    if (d.door) {
      closeTalk(false);
      door(true);
      return;
    }
    if (d.say) {
      speak(b);
      return;
    }
    if (d.cut) {
      S.cut = !S.cut;
      S.tried = false;
      draw();
      document.querySelector("[data-cut]").focus();
      return;
    }
    if (d.a === "talk") {
      openTalk();
      return;
    }
    if (d.air) {
      b.setAttribute("aria-pressed", airStill());
      return;
    }
    const quick = /(more|less)$/.test(d.a || "") || d.set || d.f || d.drop || d.w || d.view || d.jump;
    if (!quick && now - live.last < 900) {
      e.preventDefault();
      return;
    }
    if (!quick) live.last = now;
    if (d.jump) {
      closeTalk(false);
      const w = { ...S };
      Object.assign(S, jump(d.jump));
      top = true;
      if (!b.closest(".all") && !["hi", "ask"].includes(d.jump)) {
        for (const k of ["last", "staff", "close", "five", "away", "perk", "miss"]) S[k] = w[k];
        if (live2()) S.stop = w.stop;
        if (["fix", "soon"].includes(d.jump)) {
          if (w.o === "wait" || w.rest || ["fix", "soon", "off"].includes(w.at)) {
            S.n = w.n;
            S.rest = w.rest;
          }
          if (d.jump === "soon") {
            S.out = w.out;
            if (!settle()) S.at = "off";
          }
        }
      }
      q = `[data-jump=${d.jump}]`;
      if (innerWidth < 821 || b.closest(".all")) scrollTo({ top: 0 });
    } else if (d.w) {
      S.w = d.w;
      q = `[data-w=${d.w}]`;
    } else if (d.view) {
      S.view = S.view === d.view ? "" : d.view;
      q = `[data-view=${d.view}]`;
    } else if (d.drop) {
      if (d.drop === "food") S.food = "아무거나";
      else S[d.drop] = S[d.drop].filter((x) => x !== d.v);
      S.tell = "";
      if (!S.like.length && !S.no.length && S.food === "아무거나") S.heard = "";
      q = "#guest [data-drop]";
      if (!S.like.length && !S.no.length) q = "#wishi";
      msg = "title";
    } else if (d.f) {
      S.food = d.f;
      S.no = S.no.filter((x) => x !== d.f);
      S.like = [];
      S.heard = S.no.length && d.f !== "아무거나" ? want() : "";
      S.tell = "";
      S.alt = false;
      if (d.f === "아무거나") S.no = [];
      q = `#guest [data-f=${d.f}]`;
      top = true;
      msg = "title";
    } else if (d.set) {
      S[d.set] = +d.v;
      q = `#owner [data-set=${d.set}][data-v="${d.v}"]`;
    } else if (d.got) {
      S.got = +d.got;
      msg = "owner";
    } else if (d.shop) {
      S.shop = d.shop;
      S.alt = S.deny = S.back = false;
      rec("pick", d.shop);
      S.at = "way";
      S.going = "";
      top = true;
      msg = "title";
    } else if (d.tab) {
      document.body.dataset.tab = d.tab;
      document
        .querySelectorAll("[data-tab]")
        .forEach((x) => x !== document.body && x.setAttribute("aria-pressed", x === b));
      return;
    } else if (d.scan === "arrive") {
      if (S.at !== "here") {
        S.at = "here";
        S.came = S.shop === "korean" ? 1 : 0;
        S.ans = S.took = "";
        S.dup = false;
        rec("arrive", S.shop);
      } else S.dup = true;
      top = true;
      msg = "title";
      tab("guest");
    } else if (d.scan) {
      if (S.at === "way" || S.at === "here") S.at = "list";
      Object.assign(S, {
        from: d.scan,
        going: "",
        ans: "",
        food: "아무거나",
        came: 0,
        mid: false,
        like: [],
        no: [],
        heard: "",
        tell: "",
        alt: false,
        deny: false,
        back: false,
      });
      top = true;
      msg = "title";
      tab("guest");
    } else if (d.a) {
      let a = d.a;
      if (a === "retry") {
        if (S.cut) S.tried = true;
        else {
          a = S.pend;
          S.pend = "";
          S.tried = false;
        }
      } else if (
        S.cut &&
        ["opened", "full", "sold", "shut", "reopen", "outyes", "rainno", "back2"].includes(a)
      ) {
        S.pend = a;
        S.tried = false;
        a = "held";
      }
      if (a === "held" || a === "retry") {
        q = "#owner [data-a=retry]";
        msg = "아직 손님에게 전해지지 않았어요";
      }
      if (a === "fit") {
        if (maps.main) fit(maps.main, document.querySelector("#guest .ph"));
        return;
      }
      if (a === "go") {
        setTimeout(() => {
          S.going = S.shop;
          rec("route", S.shop);
          const h = {};
          if (pure(owner()) !== live.LAST.O && !calm()) h.owner = beam("guest", "owner");
          change(
            () => {
              draw();
              document.querySelector("#guest [data-a=go]")?.focus({ preventScroll: true });
              $("live").textContent = "카카오맵에서 길을 안내해요";
            },
            { h, act: true },
          );
        });
        return;
      } else if (a === "back") {
        S.at = "list";
        S.going = "";
        S.food = "아무거나";
        S.back = S.deny = false;
        top = true;
        msg = "title";
      } else if (a === "see") {
        S.at = "list";
        S.alt = true;
        S.going = "";
        S.deny = false;
        top = true;
        msg = "title";
      } else if (a === "deny") {
        S.deny = true;
        q = "#guest [data-a=see]";
        msg = "title";
      } else if (a === "take") {
        S.took = "ask";
        q = "#guest [data-a=took]";
        msg = "사장님께 이 화면을 보여 주세요";
      } else if (a === "took") {
        S.took = "done";
        msg = "혜택을 받았어요";
      } else if (a === "reload") {
        S.clash = false;
        S.full = true;
        S.why = "full";
        msg = "owner";
      } else if (a === "shutq") {
        S.o = "shutq";
        msg = "owner";
      } else if (a === "dropq") {
        S.o = "dropq";
        msg = "owner";
      } else if (a === "keep") {
        S.o = "wait";
        msg = "owner";
      } else if (a === "save") {
        S.o = "wait";
        S.rest = false;
        msg = "owner";
      } else if (a === "full" || a === "sold" || a === "shut") {
        S.full = true;
        S.why = a;
        S.o = "";
        S.deny = S.back = false;
        if (S.at === "way" && S.going === "korean" && S.from === "yajang") S.mid = true;
        S.came = 0;
        q = "#owner [data-a=reopen]";
        msg = WORD[a] + ". 손님 화면에서 간판이 꺼져요";
        if (S.at === "here") S.at = "list";
        if (S.at === "list" && S.from !== "korean") {
          S.dying = true;
          clearTimeout(timer);
          timer = setTimeout(() => {
            if (!S.dying) return;
            S.dying = false;
            const f = document.activeElement?.dataset?.a;
            change(() => {
              draw();
              if (f) document.querySelector(`#owner [data-a=${f}]`)?.focus({ preventScroll: true });
            });
          }, 1450);
        }
      } else if (a === "showqr") {
        S.qr = true;
        q = "#owner [data-a=hideqr]";
        msg = "손님에게 보여 줄 QR이에요";
      } else if (a === "hideqr") {
        S.qr = false;
        q = "#owner [data-a=showqr]";
        msg = "QR을 닫았어요";
      } else if (a === "reopen") {
        S.back = S.at === "way" && S.shop === "korean" && S.full;
        S.alt = false;
        S.full = S.qr = S.late = false;
        S.dying = false;
        q = "#owner [data-a=full]";
        msg = "다시 손님을 받아요";
      } else if (a === "still") {
        S.late = false;
        S.full = true;
        msg = "owner";
      } else if (a === "nless" || a === "nmore") {
        S.n = Math.min(4, Math.max(2, S.n + (a === "nmore" ? 1 : -1)));
        q = `#owner [data-a=${a}]`;
        msg = S.n + "집 이상";
      } else if (a === "aless" || a === "amore") {
        S.away = Math.max(0, S.away + (a === "amore" ? 1 : -1));
        q = `#owner [data-a=${a}]`;
        msg = `돌려보낸 손님 ${S.away}팀`;
      } else if (a === "terms") {
        S.o = "terms";
        msg = "owner";
      } else if (a === "termsok" || a === "edit") {
        S.o = "";
        S.rest = false;
        msg = "owner";
      } else if (a === "calc") {
        S.o = S.past === "warn" ? "terms" : "";
        msg = "owner";
      } else if (a === "pledge") {
        S.o = "look";
        S.rest = false;
        msg = "owner";
      } else if (a === "skip") {
        S.o = "skip";
        S.rest = true;
        msg = "owner";
      } else if (a === "okday") {
        S.o = "ok";
        msg = "owner";
      } else if (a === "askout") {
        S.o = "outq";
        msg = "owner";
      } else if (a === "outno") {
        S.o = "";
        msg = "owner";
      } else if (a === "outyes" || a === "rainno") {
        S.o = "";
        S.out = true;
        if (S.at === "rain") S.at = "soon";
        msg = "owner";
      } else if (a === "rainyes") {
        S.at = "soon";
        msg = "owner";
      } else if (a === "back2") {
        S.out = false;
        msg = "owner";
      } else if (a === "closed" || a === "unshut") {
        S.shut = a === "closed";
        msg = "owner";
      } else if (a === "later") {
        S.got = -1;
        msg = "owner";
      } else if (a === "again") {
        S.got = null;
        msg = "owner";
      } else if (a === "opened") {
        const w = { ...S };
        Object.assign(S, jump("list"));
        for (const k of ["last", "staff", "close", "five", "away"]) S[k] = w[k];
        S.perk = w.perk;
        S.stop = w.stop;
        q = "#owner [data-a=full]";
        msg = "간판이 켜졌어요";
      } else if (a === "say") {
        S.said = true;
        q = "#guest [data-a=unsay]";
        msg = "남겼어요. 의향 30팀";
      } else if (a === "unsay") {
        S.said = false;
        q = "#guest [data-a=say]";
        msg = "거두었어요. 의향 29팀";
      } else if (a === "more" || a === "less") {
        S.party = Math.min(8, Math.max(1, S.party + (a === "more" ? 1 : -1)));
        q = `#guest [data-a=${a}]`;
        msg = S.party + "명";
      } else if (a === "toask") {
        const w = { ...S };
        Object.assign(S, jump("hi"));
        if (w.at === "sat") S.prev = w.away;
        if (w.at === "sat") {
          S.missed = w.miss;
          S.n = w.n;
        }
        if (w.at === "sat" && !w.away) S.past = "careful";
        for (const k of ["last", "staff", "close", "five", "perk"]) S[k] = w[k];
        top = true;
        msg = "title";
      } else if (a === "unans") {
        S.ans = "";
        q = "#guest [data-a=a-yes]";
      } else if (a.startsWith("a-")) {
        S.ans = a;
        q = "#guest [data-a=unans]";
        msg = "알려 주셔서 고맙습니다";
      }
    } else return;
    if (
      S.full &&
      ((S.at === "way" && S.shop === "korean") ||
        (S.at === "list" && S.food === "한식" && !S.no.includes("한식"))) &&
      !d.jump &&
      !S.miss
    ) {
      S.miss = 1;
      rec("unmet", "korean");
    }
    if (!d.w && !d.view && talking) hush();
    if (S.full === false || S.at !== "list") S.dying = S.dying && S.full && S.at === "list";
    const src = b.closest("#owner")
        ? "owner"
        : b.closest("#stand")
          ? "stand"
          : b.closest("#guest")
            ? "guest"
            : "",
      h = {};
    if (src && !calm() && d.a !== "back") {
      if (src !== "guest" && pure(guest()) !== live.LAST.G)
        h.guest = beam(src, "guest", ["full", "sold", "shut", "outyes", "rainno"].includes(d.a));
      if (src !== "owner" && pure(owner()) !== live.LAST.O && (src === "guest" || S.came))
        h.owner = beam(src, "owner", d.a === "unsay");
    }
    change(
      () => {
        draw(top);
        if (msg === "owner" || S.at !== n) document.querySelector("#owner .body").scrollTop = 0;
        if (S.at !== n || d.f) document.querySelector("#guest .body").scrollTop = 0;
        if (d.a === "say") document.querySelector("#guest .body").scrollTop = 1e4;
        $("live").textContent =
          msg === "title" || msg === "owner"
            ? document
                .querySelector(msg === "owner" ? "#owner .ttl" : "#guest .ttl")
                .innerText.replace(/\n/g, " ")
            : msg;
        if (msg === "owner") q = "#owner .body";
        {
          let e = document.querySelector(q || "#guest .body");
          if (e?.disabled) e = e.parentNode.querySelector("button:not(:disabled)");
          e?.focus({ preventScroll: true });
        }
      },
      {
        h,
        me: b.closest("#guest") && ((d.f && S.food !== "아무거나") || d.a === "say" || ANS[d.a]) ? b : null,
        weather: !!d.w,
        still: !!d.view,
        act: !!d.a && !/(more|less)$/.test(d.a),
      },
    );
  });
}
