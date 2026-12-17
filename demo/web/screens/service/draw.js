import { live } from "./live";
import { $ } from "./dom";
import { airNow, calm, gKey, oKey, pure } from "./motion";
import { guest } from "./guest";
import { owner } from "./owner";
import { KM, mapNote, mount, scene } from "./map";
import { arriving, stand } from "./qr";
import { S, SHOP } from "./state";
import { ALL, OWN, STEPS, cur, hint, jump } from "./scenes";
import { W } from "./color";
import { talkSync } from "./talk";

const appOf = (path) =>
  path === "/owner"
    ? "owner"
    : path === "/guest" || path.startsWith("/v/")
      ? ""
      : new URLSearchParams(location.search).get("app") === "qr"
        ? "qr"
        : null;

export const APP = appOf(location.pathname);

export const solo = () => innerWidth < 821 || (innerWidth < 1400 && matchMedia("(pointer:coarse)").matches);

const tabKind = () =>
  innerWidth < 700 || innerHeight < 560
    ? ""
    : innerWidth >= 900 && innerWidth > innerHeight
      ? "wide"
      : "tall";

export const kind = (w) =>
  w === "door"
    ? solo()
      ? tabKind()
      : ""
    : APP !== null
      ? tabKind()
      : live.DEV === w && innerWidth > 820
        ? live.ORI
        : "";

export function split(w) {
  const ph = document.querySelector(`#${w} .ph`),
    k = kind(w);
  if (!k) return;
  ph.classList.add(k);
  if (k !== "wide" || ph.classList.contains("live")) return;
  const B = ph.querySelector(".body"),
    D = ph.querySelector(":scope>.dock"),
    L = document.createElement("div"),
    R = document.createElement("div"),
    lead = w === "door" ? ".lane,.small" : ".mk,.ttl,.sub,.tk,.mine,.crowd,.board:is(.on,.offs,.kept)";
  L.className = "hd2";
  R.className = "bd2";
  while (B.firstElementChild?.matches(lead)) L.append(B.firstElementChild);
  while (B.firstChild) R.append(B.firstChild);
  B.append(L, R);
  B.classList.remove("fill");
  if (D) (w === "door" ? R : L).append(D);
  R.querySelector(".why")?.setAttribute("open", "");
}

let galleryKey = "";

export function draw(top) {
  const ob = document.querySelector("#owner .sb"),
    on0 = document.querySelector("#owner .roll");
  if (ob) live.PT = +ob.dataset.t;
  ["guest", "owner"].forEach((x) => $(x).style.setProperty("--now", -airNow() + "ms"));
  live.PN = on0 ? { k: on0.dataset.k, v: +on0.dataset.v } : {};
  const o = document.querySelector("#guest .body")?.scrollTop || 0,
    sc2 = ["#guest .hd2", "#guest .bd2", "#owner .hd2", "#owner .bd2"].map((x) => [
      x,
      document.querySelector(x)?.scrollTop || 0,
    ]);
  const ty = $("wishi")?.value,
    tf = document.activeElement === $("wishi") && $("wishi");
  $("guest").innerHTML = guest();
  if (ty && $("wishi")) {
    $("wishi").value = ty;
    if (tf) $("wishi").focus();
  }
  if (!top) document.querySelector("#guest .body").scrollTop = o;
  const oo = document.querySelector("#owner .body")?.scrollTop || 0;
  $("owner").innerHTML = owner();
  document.querySelector("#owner .body").scrollTop = oo;
  split("guest");
  split("owner");
  if (!top)
    for (const [x, y] of sc2) {
      const e = document.querySelector(x);
      if (e) e.scrollTop = y;
    }
  $("talk").classList.toggle("tab", !!kind("owner"));
  if (live.DEV && innerWidth > 820) document.body.dataset.dev = live.DEV;
  else delete document.body.dataset.dev;
  const ms = document.querySelector("#guest .map");
  if (ms) mount("main", ms, scene());
  $("stand").innerHTML = stand();
  $("standName").textContent = arriving() ? SHOP[S.shop].n + " 문 앞 QR" : "야장 식당의 안내 QR";
  const b = (d, v, t, on) => `<button type="button" data-${d}="${v}" aria-pressed="${on}">${t}</button>`;
  const sN = $("steps");
  if (!sN.firstChild)
    sN.innerHTML = `<div class="rib"><span style="grid-column:1/3">수요일 낮</span><span>수요일 밤</span><span>금요일 저녁</span><span style="grid-column:5/12">금요일 밤</span><span>토요일 낮</span><i></i>${STEPS.map(([k, n], i) => b("jump", k, n, false).replace("<button", '<button style="grid-column:' + (i + 1) + '"')).join("")}</div>`;
  const k1 =
    { off: "soon", rain: "soon", miss: "list", said: "list", alt: "gone", dup: "here", stop: S.at }[cur()] ||
    cur();
  [...sN.querySelectorAll("button")].forEach((e, i) => {
    const on = e.dataset.jump === k1;
    e.setAttribute("aria-pressed", on);
    if (on) {
      sN.querySelector("i").style.setProperty("--i", i);
      sN.scrollTo({
        left: e.offsetLeft - sN.clientWidth / 2 + 60,
        behavior: top === true && live.LAST && !calm() ? "smooth" : "auto",
      });
    }
  });
  $("hint").textContent = document.body.dataset.dev
    ? hint()
        .replace(/가운데 QR을 눌러 (도착해 )?보세요/, "위의 “도착”을 눌러 보세요")
        .replace("가운데 QR을 한 번 더 눌러 보세요. ", "")
    : hint();
  $("panel").innerHTML =
    '<div class="trk">' +
    b("door", "1", "첫 화면", false) +
    "</div>" +
    (innerWidth > 820
      ? '<div class="trk">' +
        b("dev", "", "휴대폰", !live.DEV) +
        b("dev", "owner", "사장님 태블릿", live.DEV === "owner") +
        b("dev", "guest", "손님 태블릿", live.DEV === "guest") +
        (live.DEV ? b("ori", "1", "세로로", live.ORI === "tall") : "") +
        "</div>"
      : "") +
    '<div class="trk">' +
    Object.keys(W)
      .map((k) => b("w", k, W[k], S.w === k))
      .join("") +
    '</div><div class="trk">' +
    b("view", "gray", "흑백", S.view === "gray") +
    b("view", "dim", "침침한 눈", S.view === "dim") +
    b("light", "1", "밤 화면 밝게", S.light) +
    b("air", "1", "배경 멈춤", document.body.classList.contains("still")) +
    b("cut", "1", "인터넷 끊김", S.cut) +
    '</div><div class="trk">' +
    b("crowd", "1", "야장 붐빔", S.crowd) +
    b("stop", "1", "안내 멈춤", S.stop) +
    '</div><div class="trk"><a href="/office#morning">상인회 화면</a>' +
    b("dlg", "join", "휴대폰으로 보기", false).replace(' aria-pressed="false"', "") +
    b("dlg", "reset", "처음부터", false).replace(' aria-pressed="false"', "") +
    "</div>";
  talkSync();
  live.LAST = { g0: gKey(), o0: oKey(), G: pure(guest()), O: pure(owner()), s: { ...S } };
  if (APP !== null) return;
  const c = cur(),
    gk = "2" + S.w + !!KM + mapNote + S.light;
  if (gk !== galleryKey) {
    galleryKey = gk;
    const keep = { ...S };
    $("all").innerHTML = ALL.map(([k, n]) => {
      Object.assign(S, jump(k));
      return `<li class="th" data-k="${k}"><div class="pair" inert><div class="box">${owner()}</div><div class="box">${guest()}</div></div><button type="button" class="go" data-jump="${k}">${n}</button></li>`;
    }).join("");
    ALL.forEach(([k], i) => {
      const m = $("all").children[i].querySelector(".map");
      if (m) {
        Object.assign(S, jump(k));
        mount(k, m, scene());
      }
    });
    $("own").innerHTML = OWN.map(([k, n]) => {
      Object.assign(S, jump(k));
      return `<li class="th"><div class="pair" inert><div class="box">${owner()}</div></div><button type="button" class="go" data-jump="${k}">${n}</button></li>`;
    }).join("");
    Object.assign(S, keep);
  }
  [...$("all").children].forEach((e) => e.classList.toggle("cur", e.dataset.k === c));
  document.body.classList.toggle("gray", S.view === "gray");
  document.body.classList.toggle("dim", S.view === "dim");
}
