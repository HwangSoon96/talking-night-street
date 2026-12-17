"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CrowdLevel, LatLng } from "@/data/hwayang";
import { pointsAlong } from "@/lib/engine";

declare global {
  interface Window {
    kakao?: { maps: any };
  }
}

export interface MapPin extends LatLng {
  id: string;
  name: string;
  /** 핀 안의 글자. 목록 번호와 같습니다. */
  mark: string;
  lit: boolean;
  selected?: boolean;
  showName?: boolean;
}

export interface MapSpike extends LatLng {
  id: string;
  name: string;
  /** 0~1. 가장 높은 곳이 1 */
  height: number;
  /** 예전 높이. 점선으로 겹쳐 그립니다. */
  before?: number;
  tone: "base" | "hot" | "mine" | "lit";
  wide?: boolean;
  label?: string;
  labelAt?: "top" | "bottom";
}

/** 지름이 화면에 고정된 원. 넓이가 값에 비례합니다. */
export interface MapBubble extends LatLng {
  id: string;
  /** 가장 큰 원을 1로 본 값 */
  share: number;
  value: string;
  name: string;
  tone: "crowd" | "dim";
}

/** 표시를 누르면 뜨는 설명 */
export interface MapInfo {
  title: string;
  value?: string;
  lines: string[];
  /** 그래서 무슨 뜻인지 */
  meaning?: string;
}

/** 실제 거리(m)로 그리는 원 */
export interface MapZone extends LatLng {
  radius: number;
  tone: "crowd" | "lamp" | "dim";
}

/** 크기가 고정된 혼잡도 표시 */
export interface MapSpot extends LatLng {
  name: string;
  level: CrowdLevel | "lit";
}

export interface MapPlace extends LatLng {
  name: string;
  tone?: "crowd" | "walk";
}

interface Props {
  label: string;
  pins?: MapPin[];
  spikes?: MapSpike[];
  bubbles?: MapBubble[];
  /** 표시의 id(없으면 name)마다 붙는 설명. 있는 표시만 누를 수 있습니다. */
  info?: Record<string, MapInfo>;
  zones?: MapZone[];
  spots?: MapSpot[];
  places?: MapPlace[];
  /** 누를 수 없는 주변 가게 점 */
  dots?: LatLng[];
  /** 걷는 길. 진행 방향으로 흐르는 화살표를 함께 그립니다. */
  route?: LatLng[];
  /** 다음 가게로 잇는 점선 */
  link?: LatLng[];
  /** 화면에 들어와야 하는 지점들. 한 곳이면 그곳을 확대합니다. */
  focus: LatLng[];
  /** 지도가 낮은 휴대폰에서 focus 대신 쓰는 지점들 */
  compactFocus?: LatLng[];
  /** 지도 범위 버튼이 없는 화면. 위쪽 자리를 비우지 않고 더 가까이 보여 줍니다. */
  snug?: boolean;
  onSelect?: (id: string) => void;
}

interface Overlay {
  at: LatLng;
  el: HTMLElement;
  /** 지점이 요소 높이의 어디에 오는지 (0 위, 1 아래) */
  anchor: number;
  z: number;
}

const COMPACT_HEIGHT = 420;
const ZONE_COLORS = { crowd: "#ff6a52", lamp: "#ffb81c", dim: "#8f9bb8" };
const ROUTE_COLOR = "#ffb81c";
const LINK_COLOR = "#6fe0b0";

let sdkPromise: Promise<void> | null = null;

function loadKakao(appKey: string): Promise<void> {
  sdkPromise ??= new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("카카오맵 응답 시간 초과")), 8000);
    const script = document.createElement("script");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`;
    script.onload = () => {
      if (!window.kakao?.maps) return reject(new Error("카카오맵 객체가 없습니다"));
      window.kakao.maps.load(() => {
        clearTimeout(timer);
        resolve();
      });
    };
    script.onerror = () => reject(new Error("카카오맵 로드 실패"));
    document.head.appendChild(script);
  }).catch((error) => {
    sdkPromise = null;
    throw error;
  });
  return sdkPromise;
}

function make(tag: string, className: string, data: Record<string, string | undefined> = {}, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  for (const [key, value] of Object.entries(data)) if (value !== undefined) el.dataset[key] = value;
  if (text) el.textContent = text;
  return el;
}

function triangle(className: string, height: number) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("class", className);
  svg.style.height = `calc(var(--spike-max) * ${height})`;
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M2 100 L50 0 L98 100");
  path.setAttribute("vector-effect", "non-scaling-stroke");
  svg.append(path);
  return svg;
}

/** 카카오맵과 약도가 같은 표시를 쓰도록 한곳에서 만듭니다. */
function buildOverlays(props: Props, select: (id: string) => void): Overlay[] {
  const list: Overlay[] = [];
  const add = (at: LatLng, el: HTMLElement, anchor: number, z: number) => list.push({ at, el, anchor, z });
  /** 설명이 있는 표시는 버튼으로 만듭니다. */
  const marker = (key: string, className: string, data: Record<string, string | undefined> = {}, text = "") => {
    if (!props.info?.[key]) return make("div", className, data, text);
    const el = make("button", className, { ...data, info: key }, text) as HTMLButtonElement;
    el.type = "button";
    el.setAttribute("aria-expanded", "false");
    el.onclick = () => select(key);
    return el;
  };

  props.dots?.forEach((dot) => add(dot, make("div", "map-dot"), 0.5, 0));

  if (props.route && props.route.length > 1) {
    pointsAlong(props.route, 45).forEach((point, i) => {
      const el = make("div", "flow");
      const arrow = make("span", "flow-arrow");
      arrow.style.rotate = `${point.angle}deg`;
      arrow.style.animationDelay = `${i * 0.14}s`;
      el.append(arrow);
      add(point, el, 0.5, 1);
    });
  }

  props.spots?.forEach((spot) => {
    const el = marker(spot.name, "spot", { level: spot.level });
    el.append(make("span", "spot-core"), make("span", "spot-label", {}, spot.name));
    add(spot, el, 0.5, spot.level === "lit" ? 5 : 2);
  });

  props.spikes?.forEach((spike) => {
    const el = marker(spike.id, "spike", { tone: spike.tone, wide: spike.wide ? "true" : undefined });
    el.setAttribute("aria-label", spike.name);
    if (!spike.label) el.tabIndex = -1;
    el.style.height = `calc(var(--spike-max) * ${Math.max(spike.height, spike.before ?? 0)})`;
    if (spike.before) el.append(triangle("spike-before", spike.before));
    el.append(triangle("spike-now", spike.height));
    if (spike.label) el.append(make("span", "spike-label", { at: spike.labelAt ?? "bottom" }, spike.label));
    add(spike, el, 1, spike.tone === "mine" || spike.tone === "lit" ? 4 : spike.label ? 3 : 2);
  });

  props.bubbles?.forEach((bubble) => {
    const el = marker(bubble.id, "bubble", { tone: bubble.tone });
    el.style.setProperty("--share", String(Math.sqrt(bubble.share))); // 지름은 값의 제곱근
    const text = make("span", "bubble-text");
    text.append(make("strong", "", {}, bubble.value), make("span", "", {}, bubble.name));
    el.append(text);
    add(bubble, el, 0.5, 3);
  });

  props.places?.forEach((place) => add(place, marker(place.name, "place-label", { tone: place.tone }, place.name), 0.5, 4));

  props.pins?.forEach((pin) => {
    const el = marker(pin.id, "pin", { lit: String(pin.lit), selected: String(Boolean(pin.selected)) });
    el.setAttribute("aria-label", pin.name);
    el.append(make("span", "pin-dot", {}, pin.mark));
    if (pin.showName) el.append(make("span", "pin-label", {}, pin.name));
    add(pin, el, 0.5, pin.selected ? 7 : 6);
  });

  return list;
}

export default function AlleyMap(props: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const latest = useRef(props);
  const [status, setStatus] = useState<"loading" | "ready" | "sketch">("loading");
  const [problem, setProblem] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  latest.current = props;

  const select = useCallback((key: string) => {
    setOpenKey((now) => (now === key ? null : key));
    latest.current.onSelect?.(key);
  }, []);
  // 다른 장면으로 넘어가면 설명을 닫습니다.
  useEffect(() => setOpenKey(null), [props.label]);

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    // MAP_KEY는 예전 설정 파일에서 쓰던 이름입니다.
    const appKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || process.env.NEXT_PUBLIC_KAKAO_MAP_KEY;
    if (!appKey) {
      setProblem("카카오맵 키가 설정되지 않아 약도로 보여 드려요");
      setStatus("sketch");
      return;
    }
    loadKakao(appKey)
      .then(() => {
        if (cancelled || !boxRef.current) return;
        const maps = window.kakao!.maps;
        const map = new maps.Map(boxRef.current, { center: new maps.LatLng(37.5441, 127.0702), level: 4 });
        map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
        maps.event.addListener(map, "click", () => setOpenKey(null));
        mapRef.current = map;
        observer = new ResizeObserver(() => map.relayout());
        observer.observe(boxRef.current);
        setStatus("ready");
      })
      .catch((error: Error) => {
        // 도메인 미등록, 네트워크 차단 등. 화면은 약도로 계속 쓸 수 있습니다.
        console.warn(`${error.message}: Kakao Developers에 ${location.origin} 등록 여부를 확인하세요.`);
        if (cancelled) return;
        setProblem("카카오맵에 연결하지 못해 약도로 보여 드려요");
        setStatus("sketch");
      });
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  const { onSelect: _onSelect, focus: _focus, compactFocus: _compactFocus, ...drawn } = props;
  const drawKey = JSON.stringify(drawn);
  useEffect(() => {
    if (status !== "ready") return;
    const maps = window.kakao!.maps;
    const at = (p: LatLng) => new maps.LatLng(p.lat, p.lng);
    const now = latest.current;
    const items: any[] = [];
    const line = (path: LatLng[], strokeColor: string, strokeWeight: number, strokeStyle = "solid") =>
      items.push(new maps.Polyline({ path: path.map(at), strokeColor, strokeWeight, strokeStyle, strokeOpacity: 1 }));

    for (const zone of now.zones ?? []) {
      const color = ZONE_COLORS[zone.tone];
      items.push(
        new maps.Circle({
          center: at(zone), radius: zone.radius, strokeWeight: 2, strokeColor: color, strokeOpacity: 0.9,
          fillColor: color, fillOpacity: zone.tone === "dim" ? 0.12 : 0.28,
        })
      );
    }
    if (now.route && now.route.length > 1) {
      line(now.route, "#17233f", 12);
      line(now.route, ROUTE_COLOR, 6);
    }
    if (now.link) line(now.link, LINK_COLOR, 5, "shortdash");
    for (const { at: point, el, anchor, z } of buildOverlays(now, select)) {
      items.push(new maps.CustomOverlay({ position: at(point), content: el, yAnchor: anchor, zIndex: z, clickable: el.tagName === "BUTTON" }));
    }
    items.forEach((item) => item.setMap(mapRef.current));
    return () => items.forEach((item) => item.setMap(null));
  }, [status, drawKey, select]);

  const focusKey = JSON.stringify([props.focus, props.compactFocus]);
  useEffect(() => {
    if (status !== "ready") return;
    const maps = window.kakao!.maps;
    const map = mapRef.current;
    const compact = (boxRef.current?.clientHeight ?? 0) < COMPACT_HEIGHT;
    const focus = (compact && latest.current.compactFocus) || latest.current.focus;
    if (focus.length === 1) {
      map.setLevel(2);
      map.panTo(new maps.LatLng(focus[0].lat, focus[0].lng));
      return;
    }
    const bounds = new maps.LatLngBounds();
    focus.forEach((p) => bounds.extend(new maps.LatLng(p.lat, p.lng)));
    if (latest.current.snug) {
      map.setBounds(bounds, 24, 16, 24, 16);
      return;
    }
    const pad = compact ? 20 : 48;
    map.setBounds(bounds, compact ? 84 : pad, pad, compact ? 36 : pad, pad); // 위쪽은 지도 범위 버튼 자리
  }, [status, focusKey]);

  return (
    <div
      ref={wrapRef}
      className="night-map relative h-full w-full overflow-hidden bg-[#1b2540]"
      // 가장자리 표시에 초점이 가면 브라우저가 지도 틀을 밀어 버리므로 되돌립니다.
      onScrollCapture={(event) => (event.target as HTMLElement).scrollTo(0, 0)}
    >
      {status === "sketch" ? (
        <SketchMap {...props} problem={problem} onPress={select} />
      ) : (
        <div ref={boxRef} className="h-full w-full" role="region" aria-label={props.label} />
      )}
      {status === "loading" && (
        <p className="absolute inset-0 grid place-items-center text-sm text-white">지도를 불러오고 있어요</p>
      )}
      {openKey && props.info?.[openKey] && (
        <InfoBox key={openKey} id={openKey} info={props.info[openKey]} wrap={wrapRef} map={mapRef} onClose={() => setOpenKey(null)} />
      )}
    </div>
  );
}

/** 누른 표시 옆에 붙어 다니는 설명 상자. 지도 밖으로 나가지 않게 자리를 잡습니다. */
function InfoBox({ id, info, wrap, map, onClose }: {
  id: string;
  info: MapInfo;
  wrap: React.RefObject<HTMLDivElement | null>;
  map: React.RefObject<any>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const find = () => wrap.current?.querySelector<HTMLElement>(`[data-info="${CSS.escape(id)}"]`);
    const place = () => {
      const [box, frame, target] = [ref.current, wrap.current, find()];
      if (!box || !frame) return;
      if (!target) {
        box.style.visibility = "hidden";
        return;
      }
      target.setAttribute("aria-expanded", "true");
      const f = frame.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      if (f.height < COMPACT_HEIGHT) {
        // 낮은 휴대폰 지도에서는 다른 표시를 가리지 않게 지도 바로 아래에 띄웁니다.
        Object.assign(box.style, { position: "fixed", left: `${f.left + 8}px`, width: `${f.width - 16}px`, top: `${f.bottom + 8}px`, visibility: "visible" });
        return;
      }
      Object.assign(box.style, { position: "", width: "" });
      const [w, h] = [box.offsetWidth, box.offsetHeight];
      const keep = (value: number, max: number) => Math.min(Math.max(value, 8), Math.max(max - 8, 8));
      const middle = t.left - f.left + t.width / 2;
      const center = t.top - f.top + t.height / 2;
      const others = [...frame.querySelectorAll<HTMLElement>("[data-info]")].map((el) => ({ own: el === target, r: el.getBoundingClientRect() }));
      // 위, 오른쪽, 왼쪽, 아래 가운데 다른 표시를 가장 덜 가리는 자리. 누른 표시는 다시 눌러 닫아야 해서 더 피합니다.
      const spots = [
        [middle - w / 2, t.top - f.top - h - 10],
        [t.right - f.left + 10, center - h / 2],
        [t.left - f.left - w - 10, center - h / 2],
        [middle - w / 2, t.bottom - f.top + 10],
      ].map(([x, y]) => {
        const left = keep(x, f.width - w);
        const top = keep(y, f.height - h);
        const hidden = others.reduce((sum, { own, r }) => {
          const across = Math.min(left + w, r.right - f.left) - Math.max(left, r.left - f.left);
          const down = Math.min(top + h, r.bottom - f.top) - Math.max(top, r.top - f.top);
          const part = across > 0 && down > 0 && r.width * r.height > 0 ? (across * down) / (r.width * r.height) : 0;
          return sum + part * (own ? 3 : 1);
        }, 0);
        return { left, top, hidden };
      });
      const best = spots.reduce((a, b) => (b.hidden < a.hidden - 0.01 ? b : a));
      box.style.left = `${best.left}px`;
      box.style.top = `${best.top}px`;
      box.style.visibility = middle < 0 || middle > f.width || t.bottom < f.top || t.top > f.bottom ? "hidden" : "visible";
    };
    place();
    const frameId = requestAnimationFrame(place); // 장면이 함께 바뀌면 표시가 다시 그려진 뒤 맞춥니다.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close.current();
      find()?.focus();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    const maps = window.kakao?.maps;
    const live = map.current;
    const events = ["bounds_changed", "idle"];
    if (maps && live) events.forEach((name) => maps.event.addListener(live, name, place));
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      if (maps && live) events.forEach((name) => maps.event.removeListener(live, name, place));
      find()?.setAttribute("aria-expanded", "false");
    };
  }, [id, wrap, map]);

  return (
    <div ref={ref} role="status" className="absolute z-20 w-[min(270px,calc(100%-16px))] rounded-xl bg-white p-4 text-ink shadow-xl" style={{ visibility: "hidden" }}>
      <button type="button" aria-label="설명 닫기" onClick={onClose} className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-lg text-sub hover:text-ink">
        <X size={18} aria-hidden="true" />
      </button>
      <p className="pr-8 text-[15px] font-bold leading-snug">{info.title}</p>
      {info.value && <p className="mt-1 text-2xl font-extrabold">{info.value}</p>}
      {info.lines.map((line) => <p key={line} className="mt-1 text-sm leading-relaxed text-sub">{line}</p>)}
      {info.meaning && <p className="mt-2 border-t border-line pt-2 text-sm font-semibold leading-relaxed">{info.meaning}</p>}
    </div>
  );
}

/** 카카오맵을 쓸 수 없을 때 같은 좌표로 그리는 약도 */
function SketchMap(props: Props & { problem: string; onPress: (key: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const [size, setSize] = useState({ w: 0, h: 0 });
  latest.current = props;

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height })
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const focus = (size.h < COMPACT_HEIGHT && props.compactFocus) || props.focus;
  const lats = focus.map((p) => p.lat);
  const lngs = focus.map((p) => p.lng);
  const mid = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };
  const squash = Math.cos((37.545 * Math.PI) / 180);
  const spanX = Math.max((Math.max(...lngs) - Math.min(...lngs)) * squash, 0.0014);
  const spanY = Math.max(Math.max(...lats) - Math.min(...lats), 0.0014);
  const scale = Math.min(Math.max(size.w - 130, 60) / spanX, Math.max(size.h - 110, 60) / spanY);
  const x = (p: LatLng) => size.w / 2 + (p.lng - mid.lng) * squash * scale;
  const y = (p: LatLng) => size.h / 2 - (p.lat - mid.lat) * scale;
  const points = (path: LatLng[]) => path.map((p) => `${x(p)},${y(p)}`).join(" ");

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || size.w === 0) return;
    for (const { at, el, anchor, z } of buildOverlays(latest.current, latest.current.onPress)) {
      const holder = document.createElement("div");
      holder.style.cssText = `position:absolute;left:${x(at)}px;top:${y(at)}px;transform:translate(-50%,${-anchor * 100}%);z-index:${z}`;
      holder.append(el);
      layer.append(holder);
    }
    return () => layer.replaceChildren();
  });

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden" role="region" aria-label={props.label}>
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        {props.zones?.map((zone, i) => (
          <circle key={i} cx={x(zone)} cy={y(zone)} r={(zone.radius / 111000) * scale} fill={ZONE_COLORS[zone.tone]} fillOpacity={0.25} stroke={ZONE_COLORS[zone.tone]} strokeWidth={2} />
        ))}
        {props.route && <polyline points={points(props.route)} fill="none" stroke={ROUTE_COLOR} strokeWidth="6" strokeLinejoin="round" />}
        {props.link && <polyline points={points(props.link)} fill="none" stroke={LINK_COLOR} strokeWidth="5" strokeDasharray="10 7" />}
      </svg>
      <div ref={layerRef} />
      <p className="absolute bottom-3 left-3 z-10 rounded-md bg-white px-2 py-1 text-xs text-sub">{props.problem}</p>
    </div>
  );
}
