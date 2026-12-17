import { live } from "./live";
import { PERKS, S, wish } from "./state";
import { change, clk } from "./motion";
import { $ } from "./dom";
import { draw } from "./draw";

export const keep = () => {
  try {
    localStorage.setItem(
      "alley.night",
      JSON.stringify({ log: live.LOG, stop: S.stop, why: S.why, perk: PERKS[S.perk], last: S.last }),
    );
  } catch {}
};

export const rec = (k, shop) => {
  if (k === "pick" && live.LOG.some((e) => e.k === "arrive")) live.LOG = [];
  live.LOG = live.LOG.filter((e) => !(e.k === k && e.shop === shop));
  const t = Math.max(clk(), (live.LOG[live.LOG.length - 1]?.t || 0) + 1);
  live.LOG.push({
    t,
    k,
    shop,
    ...(k === "unmet"
      ? { food: "한식", why: { full: "만석", sold: "재료 떨어짐", shut: "마감" }[S.why] }
      : {}),
  });
  keep();
};

export function find(t, b) {
  t = t.trim().slice(0, 60);
  if (!t) return;
  const w = wish(t),
    some = w.no.length || w.yes.length || w.like.length || w.any;
  S.heard = t;
  S.alt = false;
  S.tell = w.menu ? "menu" : some ? "" : "huh";
  if (w.any) {
    S.like = [];
    S.food = "아무거나";
  }
  if (w.yes.length) {
    S.food = w.yes[0];
    S.like = w.like;
    S.no = S.no.filter((x) => !w.yes.includes(x));
  } else if (w.like.length) {
    S.like = [...new Set([...S.like, ...w.like])];
    S.food = "아무거나";
  }
  S.no = [...new Set([...S.no, ...w.no])];
  if (S.no.includes(S.food)) S.food = "아무거나";
  if ($("wishi")) $("wishi").value = "";
  if (S.full && S.food === "한식" && !S.miss) {
    S.miss = 1;
    rec("unmet", "korean");
  }
  change(
    () => {
      draw(true);
      document.querySelector("#guest .body").scrollTop = 0;
      document.querySelector("#guest .body").focus({ preventScroll: true });
      $("live").textContent = document.querySelector("#guest .ttl").innerText.replace(/\n/g, " ");
    },
    { me: b },
  );
}

export function startNightLog() {
  try {
    live.LOG = JSON.parse(localStorage.getItem("alley.night"))?.log || [];
  } catch {}
  document.addEventListener("submit", (e) => {
    if (e.target.id === "wish") {
      e.preventDefault();
      find($("wishi").value, e.target);
    }
  });
}
