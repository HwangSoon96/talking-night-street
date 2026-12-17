import { ROUTE, S, SHOP, best, open, until } from "./state";
import { win } from "./icons";
import { mix } from "./color";
import { HOLD, calm } from "./motion";
import { APP, draw } from "./draw";
import { $ } from "./dom";

const MID = 4 * 78.6;

const metres = (a, b) => {
  const R = Math.PI / 180,
    x = (b[0] - a[0]) * R * Math.cos(((a[1] + b[1]) / 2) * R),
    y = (b[1] - a[1]) * R;
  return Math.hypot(x, y) * 6371000;
};

const CUM = ROUTE.reduce((a, p, i) => [...a, i ? a[i - 1] + metres(ROUTE[i - 1], p) : 0], []);

const LEN = CUM[CUM.length - 1];

const ptAt = (d) => {
  let i = 1;
  while (i < CUM.length - 1 && CUM[i] < d) i++;
  const t = Math.min(1, Math.max(0, (d - CUM[i - 1]) / (CUM[i] - CUM[i - 1])));
  return ROUTE[i - 1].map((v, j) => v + (ROUTE[i][j] - v) * t);
};

const dist = (k) => LEN - SHOP[k].off;

const sub = (a, b) => {
  const rev = a > b;
  if (rev) [a, b] = [b, a];
  const p = [ptAt(a), ...ROUTE.filter((_, i) => CUM[i] > a && CUM[i] < b), ptAt(b)];
  return rev ? p.reverse() : p;
};

const from0 = () => (S.from === "yajang" ? (S.mid ? MID : 0) : dist("korean"));

const path = (k) => sub(from0(), dist(k));

export const far = (k) => Math.round(Math.abs(dist(k) - from0()) / 10) * 10 || 10;

export const mins = (k) => (S.from === "yajang" ? Math.ceil(Math.abs(dist(k) - from0()) / 78.6 - 0.05) : 1);

export const link = (k) => {
  const a = ptAt(from0()),
    b = ptAt(dist(k)),
    f = (p) => p[1].toFixed(6) + "," + p[0].toFixed(6);
  return `https://map.kakao.com/link/by/walk/${encodeURIComponent(S.mid ? "지금 계신 곳" : S.from === "yajang" ? "건대 야장" : "화양 골목")},${f(a)}/${encodeURIComponent(SHOP[k].n + "(가상)")},${f(b)}`;
};

const at = (h) => `<div class="at">${h}</div>`;

const pinEl = (k, no) =>
  at(
    no
      ? `<div class="pin off"><span class="tag">${SHOP[k].n} ${{ full: "만석", sold: "재료 소진", shut: "영업 끝" }[S.why]}</span><i></i><u></u></div>`
      : `<div class="pin"><span class="tag">${win(k)}<span><b>${SHOP[k].n}</b>${until(SHOP[k].last).replace("주문 ", "")}</span></span><i></i><u></u></div>`,
  );

const lampEl = at('<i class="lamp"></i>');

const startEl = (p) => {
  const a = p[0],
    b = p[Math.min(3, p.length - 1)],
    d = (Math.atan2((b[0] - a[0]) * 0.793, b[1] - a[1]) * 180) / Math.PI;
  return at(
    `<div class="start"><u style="transform:rotate(${d.toFixed(0)}deg)"></u><i></i><span>지금 계신 곳</span></div>`,
  );
};

const soft = (p) => {
  for (let n = 0; n < 2; n++)
    p = [
      p[0],
      ...p.slice(0, -1).flatMap((a, i) => {
        const b = p[i + 1];
        return [
          [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        ];
      }),
      p[p.length - 1],
    ];
  return p;
};

const glow = (p) => {
  const c = p.reduce((a, x, i) => [...a, i ? a[i - 1] + metres(p[i - 1], x) : 0], []),
    L = c[c.length - 1] || 1;
  return p.slice(1).map((x, i) => {
    const t = (c[i] + c[i + 1]) / 2 / L;
    return {
      p: [p[i], x],
      c: t < 0.55 ? mix("#7FA8FF", "#F4F0FF", t / 0.55) : mix("#F4F0FF", "#FFCB6B", (t - 0.55) / 0.45),
    };
  });
};

export const scene = () => {
  const gone = S.shop === "korean" && S.full,
    to = gone ? best() : S.shop;
  return {
    path: soft(path(to)),
    done: S.mid ? soft(sub(0, MID)) : null,
    pins: [...(gone ? [["korean", true]] : []), [to, false]],
    lamps: open(false).filter((k) => k !== to),
    rk: [S.from, to, gone, S.mid].join(),
    sig: [S.from, to, gone, S.mid, S.full, S.why, S.last, S.w].join(),
  };
};

export let KM = null;

let skRk = "";

export let mapNote = "지도를 불러오고 있어요";

export const maps = {};

function sketch(sc, ph, go) {
  const T = 200,
    B = ph.offsetHeight - (ph.classList.contains("wide") ? 0 : ph.querySelector(".dock").offsetHeight) - 84,
    X = sc.path.map((p) => p[0]),
    Y = sc.path.map((p) => p[1]),
    q = 0.793,
    w = (Math.max(...X) - Math.min(...X)) * q,
    h = Math.max(...Y) - Math.min(...Y),
    z = Math.min(190 / Math.max(w, 0.0004), (B - T) / Math.max(h, 0.0004)),
    cx = (Math.max(...X) + Math.min(...X)) / 2,
    cy = (Math.max(...Y) + Math.min(...Y)) / 2,
    f = (p) => [181 + (p[0] - cx) * q * z, (T + B) / 2 - (p[1] - cy) * z],
    put = (p, h) => {
      const [x, y] = f(p);
      return h.replace(">", ` style="left:${x}px;top:${y}px">`);
    },
    ln = (p) =>
      "M" +
      p
        .map((p) =>
          f(p)
            .map((v) => v.toFixed(1))
            .join(" "),
        )
        .join("L");
  return `<svg class="sk" viewBox="0 0 362 790" preserveAspectRatio="xMinYMin" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sc.done ? `<path d="${ln(sc.done)}" stroke="#A9B9F0" stroke-width="5" stroke-dasharray="1 11"/>` : ""}${S.light ? `<path d="${ln(sc.path)}" stroke="#0E1746" stroke-width="13"/>` : ""}${glow(
    sc.path,
  )
    .map(
      (g, i, a) =>
        `<path ${go ? `class="dr" style="--d:${(HOLD + (DRAW * i) / a.length) | 0}ms"` : ""} d="${ln(g.p)}" stroke="${g.c}" stroke-width="7"/>`,
    )
    .join(
      "",
    )}</svg><div class="${go ? "drop" : ""}" style="--d:${HOLD + DRAW}ms">${put(sc.path[0], startEl(sc.path))}${sc.lamps.map((k) => put(ptAt(dist(k)), lampEl)).join("")}${sc.pins.map(([k, no]) => put(ptAt(dist(k)), pinEl(k, no))).join("")}</div><p class="skn">${mapNote}</p>`;
}

export function fit(m, ph) {
  const b = new KM.LatLngBounds();
  m.sc.path.forEach((p) => b.extend(new KM.LatLng(p[1], p[0])));
  m.sc.pins.forEach(([k]) => {
    const p = ptAt(dist(k));
    b.extend(new KM.LatLng(p[1], p[0]));
  });
  m.map.setBounds(
    b,
    186,
    76,
    ph.classList.contains("wide") ? 96 : (ph.querySelector(".dock")?.offsetHeight || 280) + 74,
    ph.classList.contains("wide") ? 520 : 76,
  );
}

export function mount(name, slot, sc) {
  const ph = slot.closest(".ph");
  ph.style.setProperty("--sheet", ph.querySelector(".dock").offsetHeight + 16 + "px");
  if (!KM) {
    const go = name === "main" && skRk !== sc.rk && !calm();
    if (name === "main") skRk = sc.rk;
    slot.innerHTML = sketch(sc, ph, go);
    return;
  }
  let m = maps[name];
  if (!m) {
    const box = document.createElement("div");
    box.className = "mapbox";
    slot.append(box);
    m = maps[name] = {
      box,
      items: [],
      map: new KM.Map(box, { center: new KM.LatLng(37.5438, 127.0699), level: 4 }),
    };
    if (name !== "main") {
      m.map.setDraggable(false);
      m.map.setZoomable(false);
    }
  } else slot.append(m.box);
  const sg = sc.sig + (/ (wide|tall)/.exec(ph.className)?.[1] || "") + slot.clientWidth;
  m.map.relayout();
  if (m.sig === sg) return;
  m.sig = sg;
  m.sc = sc;
  m.items.forEach((x) => x.setMap(null));
  const go = name === "main" && m.rk !== sc.rk && !calm();
  let lampN = 0;
  const ll = (p) => new KM.LatLng(p[1], p[0]),
    ln = (p, c, w, o = 1, st = "solid") =>
      new KM.Polyline({
        path: p.map(ll),
        strokeColor: c,
        strokeWeight: w,
        strokeOpacity: o,
        strokeStyle: st,
      }),
    ov = (p, h, z) => {
      const el = document.createElement("div");
      el.innerHTML = h;
      if (go) {
        el.className = "drop";
        el.style.setProperty(
          "--d",
          HOLD + (h.includes("pin off") ? 0 : h.includes("lamp") ? DRAW + 100 * lampN++ : DRAW - 150) + "ms",
        );
      }
      return new KM.CustomOverlay({ position: ll(p), content: el, xAnchor: 0, yAnchor: 0, zIndex: z });
    },
    base = [ln(sc.path, "#9DB8FF", 22, 0.2), ln(sc.path, "#0E1746", 13, 0.95)],
    segs = glow(sc.path).map((g) => ln(g.p, g.c, 7));
  m.items = [
    ...(sc.done ? [ln(sc.done, "#A9B9F0", 5, 0.8, "shortdot")] : []),
    ...base,
    ...segs,
    ov(sc.path[0], startEl(sc.path), 2),
    ...sc.lamps.map((k) => ov(ptAt(dist(k)), lampEl, 1)),
    ...sc.pins.map(([k, no], i) => ov(ptAt(dist(k)), pinEl(k, no), 3 + i)),
  ];
  m.rk = sc.rk;
  m.run = (m.run || 0) + 1;
  m.items.forEach((x) => (go && segs.includes(x)) || x.setMap(m.map));
  fit(m, ph);
  if (go) trace(m, sc, base, segs, ll);
}

const DRAW = 800;

function trace(m, sc, base, segs, ll) {
  const run = m.run,
    P = sc.path,
    c = P.reduce((a, x, i) => [...a, i ? a[i - 1] + metres(P[i - 1], x) : 0], []),
    L = c[c.length - 1],
    t0 = performance.now() + HOLD;
  let n = 0;
  const set = (t) => {
    if (m.run !== run) return;
    if (!m.box.isConnected) {
      m.run++;
      m.sig = m.rk = "";
      return;
    }
    const d = (1 - (1 - t) ** 2) * L,
      k = t >= 1 ? P.length : Math.max(2, c.filter((v) => v <= d).length);
    if (k === n) return;
    base.forEach((l) => l.setPath(P.slice(0, k).map(ll)));
    for (let i = Math.max(0, n - 1); i < k - 1; i++) segs[i].setMap(m.map);
    n = k;
  };
  const tick = () => {
    if (m.run !== run || n === P.length) return;
    set(Math.min(1, Math.max(0, (performance.now() - t0) / DRAW)));
    requestAnimationFrame(tick);
  };
  set(0);
  tick();
  setTimeout(() => set(1), HOLD + DRAW + 120);
}

export function loadMap() {
  const key = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_MAP_KEY,
    show = () => {
      if (APP !== null && S.at !== "way") return;
      $("guest").dataset.in = $("owner").dataset.in = "";
      draw();
    },
    bad = (t) => {
      mapNote = t;
      show();
    };
  if (!key) return bad("카카오맵 키가 없어 약도로 보여요");
  const el = document.createElement("script"),
    tm = setTimeout(() => KM || bad("카카오맵에 연결하지 못해 약도로 보여요"), 8000);
  el.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
  el.onload = () =>
    window.kakao?.maps?.load(() => {
      clearTimeout(tm);
      KM = window.kakao.maps;
      show();
    });
  el.onerror = () => {
    clearTimeout(tm);
    bad("카카오맵에 연결하지 못해 약도로 보여요");
  };
  document.head.append(el);
}
