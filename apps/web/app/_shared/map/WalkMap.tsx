"use client";

import { useEffect, useState } from "react";
import type { ShopId } from "@/app/_shared/api/types";
import { shopName, startLabel } from "./geometry";
import { KakaoMapView } from "./KakaoMapView";
import { loadKakaoSdk, type KakaoMapsApi } from "./kakao-sdk";
import { SketchMap } from "./SketchMap";
import { routeMeters } from "./walk-link";
import styles from "./WalkMap.module.css";

export type WalkMapProps = {
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  openShops: ShopId[];
  light?: boolean;
};

type SdkState =
  | { status: "loading" }
  | { status: "ready"; maps: KakaoMapsApi }
  | { status: "failed" };

const NO_KEY_REASON = "카카오맵 키가 없어 약도로 보여요";
const FAILED_REASON = "카카오맵에 연결하지 못해 약도로 보여요";
const LOADING_REASON = "지도를 불러오고 있어요";

function useKakaoSdk(key: string | undefined): SdkState {
  const [state, setState] = useState<SdkState>({ status: "loading" });
  useEffect(() => {
    if (!key) return;
    let current = true;
    loadKakaoSdk(key).then(
      (maps) => current && setState({ status: "ready", maps }),
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [key]);
  return state;
}

export function WalkMap({ from, target, goneShop, openShops, light }: WalkMapProps) {
  const key = process.env.NEXT_PUBLIC_KAKAO_JS_KEY || undefined;
  const sdk = useKakaoSdk(key);
  const showsSketch = !(key && sdk.status === "ready");
  const reason = !key ? NO_KEY_REASON : sdk.status === "failed" ? FAILED_REASON : LOADING_REASON;

  return (
    <div
      role="region"
      aria-label={`${shopName(target)}까지 가는 길 지도`}
      className={styles.region}
    >
      {key && sdk.status === "ready" ? (
        <KakaoMapView
          maps={sdk.maps}
          from={from}
          target={target}
          goneShop={goneShop}
          openShops={openShops}
        />
      ) : (
        <>
          <div className={styles.sketch}>
            <SketchMap
              from={from}
              target={target}
              goneShop={goneShop}
              openShops={openShops}
              light={light}
            />
          </div>
        </>
      )}
      <p className={styles.vh}>
        {startLabel(from)}에서 약 {routeMeters(from, target)}m
      </p>
      <div className={styles.notes} data-notes>
        {showsSketch ? <span>{reason}</span> : null}
        <span>가게 위치는 가상이에요</span>
        <span>© OpenStreetMap contributors</span>
      </div>
    </div>
  );
}
