import { useContext, useEffect, useRef } from "react";
import type { ShopId } from "@/app/_shared/api/types";
import { SheetHeightContext } from "@/app/_shared/ui/sheet";
import {
  glowSegments,
  metersBetween,
  routePath,
  shopName,
  shopPoint,
  smooth,
  startPoint,
  type LngLat,
} from "./geometry";
import { kakaoInsets } from "./fit";
import { gonePinContent, lampContent, pinContent, startContent } from "./kakao-overlays";
import type { KakaoMap, KakaoMapsApi, KakaoOverlay } from "./kakao-sdk";
import styles from "./WalkMap.module.css";

const CENTER = [127.0699, 37.5438] as const;

type Props = {
  maps: KakaoMapsApi;
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  openShops: ShopId[];
};

const OVERLAPPING_METERS = 30;

function fitRoute(
  map: KakaoMap,
  maps: KakaoMapsApi,
  box: HTMLElement | null,
  points: readonly LngLat[],
  sheet: number,
) {
  const bounds = new maps.LatLngBounds();
  points.forEach(([lng, lat]) => bounds.extend(new maps.LatLng(lat, lng)));
  map.relayout();
  const inset = kakaoInsets(
    { width: box?.clientWidth ?? 0, height: box?.clientHeight ?? 0 },
    sheet,
  );
  map.setBounds(bounds, inset.top, inset.right, inset.bottom, inset.left);
}

function overlayAt(maps: KakaoMapsApi, point: LngLat, content: HTMLElement, zIndex: number) {
  const [lng, lat] = point;
  return new maps.CustomOverlay({
    position: new maps.LatLng(lat, lng),
    content,
    xAnchor: 0,
    yAnchor: 0,
    zIndex,
  });
}

function showAll(items: KakaoOverlay[], map: KakaoMap): () => void {
  items.forEach((item) => item.setMap(map));
  return () => items.forEach((item) => item.setMap(null));
}

export function KakaoMapView({ maps, from, target, goneShop, openShops }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMap | null>(null);
  const openKey = openShops.join();
  const sheet = useContext(SheetHeightContext);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    mapRef.current = new maps.Map(box, { center: new maps.LatLng(CENTER[1], CENTER[0]), level: 4 });
    return () => {
      mapRef.current = null;
      box.replaceChildren();
    };
  }, [maps]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const path = smooth(routePath(from, target));
    const latLngs = path.map(([lng, lat]) => new maps.LatLng(lat, lng));
    const line = (points: LngLat[], color: string, weight: number, opacity: number) =>
      new maps.Polyline({
        path: points.map(([lng, lat]) => new maps.LatLng(lat, lng)),
        strokeColor: color,
        strokeWeight: weight,
        strokeOpacity: opacity,
      });
    const items = [
      new maps.Polyline({
        path: latLngs,
        strokeColor: "#9DB8FF",
        strokeWeight: 22,
        strokeOpacity: 0.2,
      }),
      new maps.Polyline({
        path: latLngs,
        strokeColor: "#0E1746",
        strokeWeight: 13,
        strokeOpacity: 0.95,
      }),
      ...glowSegments(path).map((segment) => line([...segment.points], segment.color, 7, 1)),
      overlayAt(maps, startPoint(from), startContent(), 2),
    ];
    return showAll(items, map);
  }, [maps, from, target]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    fitRoute(map, maps, boxRef.current, [...routePath(from, target), shopPoint(target)], sheet);
  }, [maps, from, target, sheet]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const items = [
      overlayAt(maps, shopPoint(target), pinContent(shopName(target)), 3),
      ...(goneShop
        ? [
            overlayAt(
              maps,
              shopPoint(goneShop),
              gonePinContent(
                `${shopName(goneShop)} 지금 못 가요`,
                metersBetween(shopPoint(goneShop), shopPoint(target)) < OVERLAPPING_METERS,
              ),
              4,
            ),
          ]
        : []),
    ];
    return showAll(items, map);
  }, [maps, target, goneShop]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const lamps = (openKey ? openKey.split(",") : []).filter(
      (id) => id !== target && id !== goneShop,
    );
    return showAll(
      lamps.map((id) => overlayAt(maps, shopPoint(id), lampContent(), 1)),
      map,
    );
  }, [maps, openKey, target, goneShop]);

  const fitAll = () => {
    const map = mapRef.current;
    if (map)
      fitRoute(map, maps, boxRef.current, [...routePath(from, target), shopPoint(target)], sheet);
  };

  return (
    <>
      <div ref={boxRef} className={styles.box} />
      <button type="button" className={styles.fit} onClick={fitAll}>
        전체 길
      </button>
    </>
  );
}
