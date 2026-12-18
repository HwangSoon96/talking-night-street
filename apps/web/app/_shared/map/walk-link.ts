import type { ShopId } from "@/app/_shared/api/types";
import {
  isShopId,
  routeMetersExact,
  shopName,
  shopPoint,
  startLabel,
  startPoint,
  type LngLat,
} from "./geometry";

const METER_STEP = 10;

export function routeMeters(from: string, target: ShopId): number {
  const rounded = Math.round(routeMetersExact(from, target) / METER_STEP) * METER_STEP;
  return rounded || METER_STEP;
}

const coordinates = ([lng, lat]: LngLat) => `${lat.toFixed(6)},${lng.toFixed(6)}`;

export function walkLink(from: string, target: ShopId): string {
  const startName = isShopId(from) ? startLabel(from) : "건대 야장";
  const start = `${encodeURIComponent(startName)},${coordinates(startPoint(from))}`;
  const end = `${encodeURIComponent(`${shopName(target)}(가상)`)},${coordinates(shopPoint(target))}`;
  return `https://map.kakao.com/link/by/walk/${start}/${end}`;
}
