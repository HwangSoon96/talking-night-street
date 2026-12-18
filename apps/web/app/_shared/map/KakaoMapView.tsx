import { useContext, useEffect, useRef } from "react";
import type { ShopId } from "@/app/_shared/api/types";
import { Icon } from "@/app/_shared/ui/Icon";
import { SHOP_NAMES } from "@/app/_shared/ui/format";
import { SheetHeightContext } from "@/app/_shared/ui/sheet";
import { kakaoInsets } from "./fit";
import {
  glowSegments,
  headingDegrees,
  routePath,
  shopName,
  shopPoint,
  smooth,
  startPoint,
  type LngLat,
} from "./geometry";
import { gonePinContent, lampContent, pinContent, startContent } from "./kakao-overlays";
import type { KakaoMap, KakaoMapsApi, KakaoOverlay } from "./kakao-sdk";
import { goneWord, lastOrderNote } from "./pin-text";
import { traceRoute } from "./route-trace";
import { DRAW_MS, LAMP_AFTER_MS, LAMP_STAGGER_MS, PIN_LEAD_MS, holdCss, holdMs } from "./timing";
import styles from "./WalkMap.module.css";

const CENTER = [127.0699, 37.5438] as const;

type Props = {
  wide?: boolean;
  maps: KakaoMapsApi;
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  goneReason?: string;
  lastOrder?: string;
  openShops: ShopId[];
};

type Reveal = { go: boolean; pins: boolean; lamps: boolean };

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function fitRoute(
  map: KakaoMap,
  maps: KakaoMapsApi,
  box: HTMLElement | null,
  points: readonly LngLat[],
  sheet: number,
  wide: boolean,
) {
  const bounds = new maps.LatLngBounds();
  points.forEach(([lng, lat]) => bounds.extend(new maps.LatLng(lat, lng)));
  map.relayout();
  const inset = kakaoInsets(
    { width: box?.clientWidth ?? 0, height: box?.clientHeight ?? 0 },
    sheet,
    wide,
  );
  map.setBounds(bounds, inset.top, inset.right, inset.bottom, inset.left);
}

function overlayAt(
  maps: KakaoMapsApi,
  point: LngLat,
  content: HTMLElement,
  zIndex: number,
  dropAfterMs?: number,
) {
  if (dropAfterMs !== undefined) {
    content.classList.add(styles.drop);
    content.style.setProperty("--d", holdCss(dropAfterMs));
  }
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

export function KakaoMapView({
  wide = false,
  maps,
  from,
  target,
  goneShop,
  goneReason,
  lastOrder,
  openShops,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMap | null>(null);
  const reveal = useRef<Reveal>({ go: false, pins: true, lamps: true });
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
    const go = !calm();
    reveal.current = { go, pins: false, lamps: false };
    const hold = holdMs(boxRef.current);
    const path = smooth(routePath(from, target));
    const toLatLng = ([lng, lat]: LngLat) => new maps.LatLng(lat, lng);
    const line = (points: readonly LngLat[], color: string, weight: number, opacity: number) =>
      new maps.Polyline({
        path: points.map(toLatLng),
        strokeColor: color,
        strokeWeight: weight,
        strokeOpacity: opacity,
      });
    const base = [line(path, "#9DB8FF", 22, 0.2), line(path, "#0E1746", 13, 0.95)];
    const segments = glowSegments(path).map((segment) => line(segment.points, segment.color, 7, 1));
    const start = overlayAt(maps, startPoint(from), startContent(headingDegrees(path)), 2);
    const attached = go ? [...base, start] : [...base, ...segments, start];
    attached.forEach((item) => item.setMap(map));
    const stopTrace = go ? traceRoute({ map, path, base, segments, toLatLng, holdMs: hold }) : null;
    return () => {
      stopTrace?.();
      [...base, ...segments, start].forEach((item) => item.setMap(null));
    };
  }, [maps, from, target, goneShop]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    fitRoute(
      map,
      maps,
      boxRef.current,
      [...routePath(from, target), shopPoint(target), ...(goneShop ? [shopPoint(goneShop)] : [])],
      sheet,
      wide,
    );
  }, [maps, from, target, goneShop, sheet, wide]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const go = reveal.current.go && !reveal.current.pins;
    reveal.current.pins = true;
    const items = [
      ...(goneShop
        ? [
            overlayAt(
              maps,
              shopPoint(goneShop),
              gonePinContent(`${shopName(goneShop)} ${goneWord(goneReason)}`),
              3,
              go ? 0 : undefined,
            ),
          ]
        : []),
      overlayAt(
        maps,
        shopPoint(target),
        pinContent({
          name: shopName(target),
          kind: SHOP_NAMES[target]?.kind ?? "any",
          note: lastOrderNote(lastOrder),
        }),
        4,
        go ? DRAW_MS - PIN_LEAD_MS : undefined,
      ),
    ];
    return showAll(items, map);
  }, [maps, target, goneShop, goneReason, lastOrder]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const go = reveal.current.go && !reveal.current.lamps;
    reveal.current.lamps = true;
    const lamps = (openKey ? openKey.split(",") : []).filter(
      (id) => id !== target && id !== goneShop,
    );
    return showAll(
      lamps.map((id, index) =>
        overlayAt(
          maps,
          shopPoint(id),
          lampContent(),
          1,
          go ? DRAW_MS + LAMP_AFTER_MS + LAMP_STAGGER_MS * index : undefined,
        ),
      ),
      map,
    );
  }, [maps, openKey, target, goneShop]);

  const fitAll = () => {
    const map = mapRef.current;
    if (map)
      fitRoute(
        map,
        maps,
        boxRef.current,
        [...routePath(from, target), shopPoint(target), ...(goneShop ? [shopPoint(goneShop)] : [])],
        sheet,
        wide,
      );
  };

  return (
    <>
      <div ref={boxRef} className={styles.box} />
      <button type="button" className={styles.fit} onClick={fitAll}>
        <Icon name="길" />
        전체 길
      </button>
    </>
  );
}
