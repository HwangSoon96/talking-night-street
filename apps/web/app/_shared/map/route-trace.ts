import { metersBetween, type LngLat } from "./geometry";
import type { KakaoLatLng, KakaoMap, KakaoOverlay, KakaoPolyline } from "./kakao-sdk";
import { DRAW_MS, TRACE_SETTLE_MS } from "./timing";

type Trace = {
  map: KakaoMap;
  path: readonly LngLat[];
  base: KakaoPolyline[];
  segments: KakaoOverlay[];
  toLatLng: (point: LngLat) => KakaoLatLng;
  holdMs: number;
};

export function traceRoute({ map, path, base, segments, toLatLng, holdMs }: Trace): () => void {
  const sums = path.reduce<number[]>(
    (acc, point, i) => [...acc, i ? acc[i - 1] + metersBetween(path[i - 1], point) : 0],
    [],
  );
  const length = sums[sums.length - 1];
  const startsAt = performance.now() + holdMs;
  let cancelled = false;
  let shown = 0;
  let frame = 0;

  const reveal = (progress: number) => {
    const eased = (1 - (1 - progress) ** 2) * length;
    const count =
      progress >= 1 ? path.length : Math.max(2, sums.filter((meters) => meters <= eased).length);
    if (count === shown) return;
    base.forEach((line) => line.setPath(path.slice(0, count).map(toLatLng)));
    for (let i = Math.max(0, shown - 1); i < count - 1; i++) segments[i].setMap(map);
    shown = count;
  };

  const tick = () => {
    if (cancelled || shown === path.length) return;
    reveal(Math.min(1, Math.max(0, (performance.now() - startsAt) / DRAW_MS)));
    frame = requestAnimationFrame(tick);
  };

  reveal(0);
  tick();
  const settle = setTimeout(() => !cancelled && reveal(1), holdMs + DRAW_MS + TRACE_SETTLE_MS);
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    clearTimeout(settle);
  };
}
