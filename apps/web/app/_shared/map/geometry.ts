import type { ShopId } from "@/app/_shared/api/types";
import { SHOP_NAMES } from "@/app/_shared/ui/format";

export type LngLat = readonly [number, number];

export const ROUTE: readonly LngLat[] = [
  [127.068386, 37.541571],
  [127.068558, 37.541892],
  [127.068596, 37.541963],
  [127.068668, 37.542093],
  [127.068709, 37.542174],
  [127.068822, 37.542385],
  [127.068929, 37.542583],
  [127.069067, 37.542839],
  [127.0692, 37.543091],
  [127.069233, 37.543153],
  [127.069385, 37.543441],
  [127.069428, 37.543522],
  [127.069541, 37.543736],
  [127.069664, 37.543969],
  [127.069733, 37.544099],
  [127.069755, 37.544121],
  [127.070093, 37.544311],
  [127.071175, 37.54496],
  [127.070944, 37.545297],
  [127.070704, 37.545602],
  [127.070662, 37.545669],
  [127.071168, 37.545783],
  [127.071459, 37.54586],
];

const SHOP_OFFSET_METERS: Record<string, number> = { N: 0, H: 55, C: 28, S: 14 };

const EARTH_RADIUS_METERS = 6371000;
const LONGITUDE_SQUASH = 0.793;

export function metersBetween(a: LngLat, b: LngLat): number {
  const rad = Math.PI / 180;
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad);
  const y = (b[1] - a[1]) * rad;
  return Math.hypot(x, y) * EARTH_RADIUS_METERS;
}

const cumulative = (points: readonly LngLat[]): number[] =>
  points.reduce<number[]>(
    (sums, point, index) => [
      ...sums,
      index === 0 ? 0 : sums[index - 1] + metersBetween(points[index - 1], point),
    ],
    [],
  );

const ROUTE_CUMULATIVE = cumulative(ROUTE);
const ROUTE_LENGTH = ROUTE_CUMULATIVE[ROUTE_CUMULATIVE.length - 1];

export function isShopId(id: string): boolean {
  return id in SHOP_OFFSET_METERS;
}

export function pointAt(distance: number): LngLat {
  let i = 1;
  while (i < ROUTE_CUMULATIVE.length - 1 && ROUTE_CUMULATIVE[i] < distance) i++;
  const span = ROUTE_CUMULATIVE[i] - ROUTE_CUMULATIVE[i - 1];
  const t = Math.min(1, Math.max(0, (distance - ROUTE_CUMULATIVE[i - 1]) / span));
  const a = ROUTE[i - 1];
  const b = ROUTE[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function distanceAlongRoute(place: string): number {
  return isShopId(place) ? ROUTE_LENGTH - SHOP_OFFSET_METERS[place] : 0;
}

export function shopPoint(shop: ShopId): LngLat {
  return pointAt(distanceAlongRoute(shop));
}

export function startPoint(from: string): LngLat {
  return pointAt(distanceAlongRoute(from));
}

function subPath(fromDistance: number, toDistance: number): LngLat[] {
  const reversed = fromDistance > toDistance;
  const [low, high] = reversed ? [toDistance, fromDistance] : [fromDistance, toDistance];
  const inner = ROUTE.filter((_, i) => ROUTE_CUMULATIVE[i] > low && ROUTE_CUMULATIVE[i] < high);
  const points = [pointAt(low), ...inner, pointAt(high)];
  return reversed ? points.reverse() : points;
}

export function routePath(from: string, target: ShopId): LngLat[] {
  return subPath(distanceAlongRoute(from), distanceAlongRoute(target));
}

export function routeMetersExact(from: string, target: ShopId): number {
  return Math.abs(distanceAlongRoute(target) - distanceAlongRoute(from));
}

export function shopName(shop: ShopId): string {
  return SHOP_NAMES[shop]?.name ?? shop;
}

export function startLabel(from: string): string {
  return isShopId(from) ? shopName(from) : "야장";
}

export function smooth(points: readonly LngLat[]): LngLat[] {
  let current = [...points];
  for (let round = 0; round < 2; round++) {
    const previous = current;
    current = [
      previous[0],
      ...previous.slice(0, -1).flatMap((a, i): LngLat[] => {
        const b = previous[i + 1];
        return [
          [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
          [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
        ];
      }),
      previous[previous.length - 1],
    ];
  }
  return current;
}

function mixHex(from: string, to: string, t: number): string {
  const channel = (hex: string, offset: number) => parseInt(hex.slice(offset, offset + 2), 16);
  const part = (offset: number) =>
    Math.round(channel(from, offset) + (channel(to, offset) - channel(from, offset)) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${part(1)}${part(3)}${part(5)}`;
}

export const GLOW_START = "#7FA8FF";
export const GLOW_MIDDLE = "#F4F0FF";
export const GLOW_END = "#FFCB6B";

export function glowColor(t: number): string {
  return t < 0.55
    ? mixHex(GLOW_START, GLOW_MIDDLE, t / 0.55)
    : mixHex(GLOW_MIDDLE, GLOW_END, (t - 0.55) / 0.45);
}

export type GlowSegment = { points: [LngLat, LngLat]; color: string };

export function glowSegments(path: readonly LngLat[]): GlowSegment[] {
  const sums = cumulative(path);
  const total = sums[sums.length - 1] || 1;
  return path.slice(1).map((end, i) => ({
    points: [path[i], end],
    color: glowColor((sums[i] + sums[i + 1]) / 2 / total),
  }));
}

export type Projector = (point: LngLat) => { x: number; y: number };

export type Padding = number | { top: number; right: number; bottom: number; left: number };

const insetsOf = (padding: Padding) =>
  typeof padding === "number"
    ? { top: padding, right: padding, bottom: padding, left: padding }
    : padding;

export function projectInto(
  points: readonly LngLat[],
  box: { width: number; height: number; padding: Padding },
): Projector {
  const inset = insetsOf(box.padding);
  const innerWidth = Math.max(box.width - inset.left - inset.right, 1);
  const innerHeight = Math.max(box.height - inset.top - inset.bottom, 1);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const spanX = Math.max((Math.max(...xs) - Math.min(...xs)) * LONGITUDE_SQUASH, 0.0004);
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 0.0004);
  const scale = Math.min(innerWidth / spanX, innerHeight / spanY);
  const centerX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const centerY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const originX = inset.left + innerWidth / 2;
  const originY = inset.top + innerHeight / 2;
  return ([lng, lat]) => ({
    x: originX + (lng - centerX) * LONGITUDE_SQUASH * scale,
    y: originY - (lat - centerY) * scale,
  });
}

export function headingDegrees(path: readonly LngLat[]): number {
  const a = path[0];
  const b = path[Math.min(3, path.length - 1)];
  return Math.round((Math.atan2((b[0] - a[0]) * LONGITUDE_SQUASH, b[1] - a[1]) * 180) / Math.PI);
}
