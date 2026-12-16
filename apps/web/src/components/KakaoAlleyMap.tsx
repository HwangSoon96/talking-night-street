"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CrowdLevel,
  HWAYANG_CENTER,
  LOCAL_CENTER,
  SEOUL_CENTER,
  SEOUL_SPIKES,
  StoreItem,
  WALKING_ROUTE_PATH,
  YAJANG_POS,
} from "@/data/hwayang";

declare global {
  interface Window {
    kakao?: {
      maps: any;
    };
  }
}

export interface RealPlacePin {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  placeUrl: string;
}

interface KakaoAlleyMapProps {
  mode: "merchant" | "customer";
  zoomView: "seoul" | "local";
  crowd: CrowdLevel;
  late: boolean;
  lit: boolean;
  wishCount: number;
  qrCount: number;
  bestCount: number;
  selectedSpike: string;
  onSelectSpike: (id: string) => void;
  onRequestLocalZoom: () => void;
  confirmedStores: StoreItem[];
  filteredIds: Set<string>;
  selectedStoreId: string;
  onSelectStore: (id: string) => void;
  qrDoneStoreId: string | null;
  relayTargetId: string | null;
  opened: boolean;
  onRealPlacesLoaded?: (places: RealPlacePin[]) => void;
}

let kakaoSdkPromise: Promise<void> | null = null;

function loadKakaoSdk(appKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.kakao?.maps?.Map) return Promise.resolve();
  if (kakaoSdkPromise) return kakaoSdkPromise;

  kakaoSdkPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById("kakao-map-sdk");
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = "kakao-map-sdk";
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
      appKey
    )}&libraries=services&autoload=false`;

    script.onload = () => {
      if (!window.kakao?.maps) {
        reject(new Error("Kakao Maps 객체를 찾을 수 없습니다."));
        return;
      }
      window.kakao.maps.load(() => resolve());
    };
    script.onerror = () => {
      kakaoSdkPromise = null;
      reject(
        new Error(
          `카카오맵 SDK 로드 실패 — Kakao Developers > 플랫폼 > Web 도메인에 ${window.location.origin} 등록 여부를 확인해 주세요.`
        )
      );
    };
    document.head.appendChild(script);
  });

  return kakaoSdkPromise;
}

export default function KakaoAlleyMap(props: KakaoAlleyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const shapesRef = useRef<any[]>([]);
  const realPlaceOverlaysRef = useRef<any[]>([]);

  const [sdkState, setSdkState] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [realPlaces, setRealPlaces] = useState<RealPlacePin[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [showRealPlaces, setShowRealPlaces] = useState(false);

  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ?? "";

  // 1. Initialize real Kakao Map once
  useEffect(() => {
    if (!appKey) {
      setSdkState("error");
      setErrorMsg(
        "NEXT_PUBLIC_KAKAO_MAP_KEY 환경변수가 비어 있습니다. .env.local에 Kakao JavaScript 키를 설정해 주세요."
      );
      return;
    }

    let cancelled = false;
    loadKakaoSdk(appKey)
      .then(() => {
        if (cancelled || !containerRef.current || !window.kakao?.maps) return;
        const maps = window.kakao.maps;
        const map = new maps.Map(containerRef.current, {
          center: new maps.LatLng(LOCAL_CENTER.lat, LOCAL_CENTER.lng),
          level: 4,
        });
        const zoomControl = new maps.ZoomControl();
        map.addControl(zoomControl, maps.ControlPosition.RIGHT);
        mapRef.current = map;
        setSdkState("ready");
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setSdkState("error");
        setErrorMsg(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [appKey]);

  // 2. Smooth zoom/pan when zoomView or mode changes
  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current || !window.kakao?.maps) return;
    const maps = window.kakao.maps;
    const map = mapRef.current;

    if (props.zoomView === "seoul") {
      map.setLevel(8, { animate: { duration: 320 } });
      map.panTo(new maps.LatLng(SEOUL_CENTER.lat, SEOUL_CENTER.lng));
    } else {
      map.setLevel(4, { animate: { duration: 320 } });
      map.panTo(new maps.LatLng(LOCAL_CENTER.lat, LOCAL_CENTER.lng));
    }
  }, [sdkState, props.zoomView, props.mode]);

  // 3. Render CustomOverlays (Spikes / Streetlight Store Nodes) & Polylines / Circles
  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current || !window.kakao?.maps) return;
    const maps = window.kakao.maps;
    const map = mapRef.current;

    // Clear previous overlays and vector shapes
    overlaysRef.current.forEach((ov) => ov.setMap(null));
    overlaysRef.current = [];
    shapesRef.current.forEach((sh) => sh.setMap(null));
    shapesRef.current = [];

    const addOverlay = (lat: number, lng: number, el: HTMLElement, yAnchor = 1, zIndex = 3) => {
      const ov = new maps.CustomOverlay({
        position: new maps.LatLng(lat, lng),
        content: el,
        yAnchor,
        zIndex,
      });
      ov.setMap(map);
      overlaysRef.current.push(ov);
    };

    const addCircle = (
      lat: number,
      lng: number,
      radius: number,
      fillColor: string,
      fillOpacity: number,
      strokeColor: string
    ) => {
      const circle = new maps.Circle({
        center: new maps.LatLng(lat, lng),
        radius,
        strokeWeight: 2,
        strokeColor,
        strokeOpacity: 0.75,
        strokeStyle: "solid",
        fillColor,
        fillOpacity,
      });
      circle.setMap(map);
      shapesRef.current.push(circle);
    };

    const addPolyline = (
      points: Array<{ lat: number; lng: number }>,
      strokeColor: string,
      strokeWeight: number,
      strokeStyle: "solid" | "shortdash" | "dash" = "solid"
    ) => {
      const line = new maps.Polyline({
        path: points.map((p) => new maps.LatLng(p.lat, p.lng)),
        strokeWeight,
        strokeColor,
        strokeOpacity: 0.92,
        strokeStyle,
      });
      line.setMap(map);
      shapesRef.current.push(line);
    };

    // --- MERCHANT MODE: Spike Map ---
    if (props.mode === "merchant") {
      if (props.zoomView === "seoul") {
        SEOUL_SPIKES.forEach((hub) => {
          const isAlley = hub.id === "hwayang";
          const h = isAlley && props.lit ? 82 : hub.heightPx;
          const color = isAlley
            ? props.lit
              ? "#FFB547"
              : "#64748B"
            : hub.type === "yajang"
              ? "#FF6B57"
              : "#E07A5F";
          const isSel = props.selectedSpike === hub.id;

          const wrap = document.createElement("div");
          wrap.style.cssText =
            "display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;";
          wrap.innerHTML = `
            <svg width="26" height="${h + 4}" viewBox="0 0 26 ${h + 4}" style="overflow:visible;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.55))">
              <path d="M 3,${h + 2} L 13,2 L 23,${h + 2} Z" fill="${color}" fill-opacity="${
            isSel ? 0.92 : 0.72
          }" stroke="${isSel ? "#FFFFFF" : color}" stroke-width="${isSel ? 2 : 1.2}"/>
            </svg>
            <div style="margin-top:-2px;padding:3px 8px;border-radius:999px;background:#0D1424;border:1.5px solid ${
              isSel ? "#FFFFFF" : color
            };color:${isAlley && props.lit ? "#FFB547" : "#F8FAFC"};font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45)">
              ${hub.name}${isAlley && props.lit ? " 💡" : ""}
            </div>
          `;
          wrap.onclick = () => {
            if (hub.id === "hwayang" && props.selectedSpike === "hwayang") {
              props.onRequestLocalZoom();
            } else {
              props.onSelectSpike(hub.id);
            }
          };
          addOverlay(hub.lat, hub.lng, wrap, 0.88, isSel || isAlley ? 10 : 4);
        });
      } else {
        // Local Zoom-in Spike Map: 건대 달빛야장 vs 화양사거리 580m 격차
        addCircle(YAJANG_POS.lat, YAJANG_POS.lng, 115, "#FF6B57", 0.22, "#FF6B57");
        addCircle(
          HWAYANG_CENTER.lat,
          HWAYANG_CENTER.lng,
          125,
          props.lit ? "#FFB547" : "#64748B",
          props.lit ? 0.25 : 0.14,
          props.lit ? "#FFB547" : "#64748B"
        );
        addPolyline(
          WALKING_ROUTE_PATH,
          props.lit ? "#FFB547" : "#64748B",
          props.lit ? 6 : 4,
          "shortdash"
        );

        const yajangH =
          props.crowd === "busy" ? 118 : props.crowd === "normal" ? 96 : 72;
        const yajangEl = document.createElement("div");
        yajangEl.style.cssText =
          "display:flex;flex-direction:column;align-items:center;pointer-events:auto;";
        yajangEl.innerHTML = `
          <svg width="42" height="${yajangH + 6}" viewBox="0 0 42 ${yajangH + 6}" style="filter:drop-shadow(0 4px 10px rgba(0,0,0,0.5))">
            <path d="M 4,${yajangH + 3} L 21,3 L 38,${yajangH + 3} Z" fill="#FF6B57" fill-opacity="0.82" stroke="#FFE4DF" stroke-width="1.5"/>
          </svg>
          <div style="margin-top:-2px;padding:5px 10px;border-radius:10px;background:#0D1424;border:1.5px solid #FF6B57;color:#FFF;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.45)">
            건대 달빛야장 · <span style="color:#FF8A75">${
              props.crowd === "busy" ? "붐빔" : props.crowd === "normal" ? "보통" : "여유"
            }</span>
          </div>
        `;
        addOverlay(YAJANG_POS.lat, YAJANG_POS.lng, yajangEl, 0.88, 6);

        // Route midpoint pill
        const mid = WALKING_ROUTE_PATH[3];
        const midEl = document.createElement("div");
        midEl.innerHTML = `
          <div style="padding:4px 10px;border-radius:999px;background:#0D1424;border:1.5px solid ${
            props.lit ? "#FFB547" : "#475569"
          };color:${props.lit ? "#FFB547" : "#CBD5E1"};font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.4)">
            능동로13길 · 도보 7분 (580m)
          </div>
        `;
        addOverlay(mid.lat, mid.lng, midEl, 0.5, 5);

        // Hwayang Alley Spike + Wish Count Badge
        const alleyH = props.lit ? 92 : 26;
        const alleyEl = document.createElement("div");
        alleyEl.style.cssText =
          "display:flex;flex-direction:column;align-items:center;cursor:pointer;";
        alleyEl.innerHTML = `
          <div style="margin-bottom:5px;padding:4px 10px;border-radius:999px;background:${
            props.lit ? "#FFB547" : "#1E3A8A"
          };color:${props.lit ? "#1A1203" : "#FFF"};font-size:11.5px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45)">
            🔥 손님 찜 ${props.wishCount}팀 대기
          </div>
          <svg width="42" height="${alleyH + 6}" viewBox="0 0 42 ${alleyH + 6}" style="filter:drop-shadow(0 4px 12px rgba(0,0,0,0.55))">
            <path d="M 4,${alleyH + 3} L 21,3 L 38,${alleyH + 3} Z" fill="${
          props.lit ? "#FFB547" : "#64748B"
        }" fill-opacity="${props.lit ? 0.88 : 0.65}" stroke="${
          props.lit ? "#FFF3D6" : "#CBD5E1"
        }" stroke-width="1.6"/>
          </svg>
          <div style="margin-top:-2px;padding:5px 11px;border-radius:10px;background:#0D1424;border:1.5px solid ${
            props.lit ? "#FFB547" : "#64748B"
          };color:${props.lit ? "#FFB547" : "#FFF"};font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,0.5)">
            화양사거리 골목 · ${
              props.lit
                ? `${props.bestCount}곳 점등! (QR ${props.qrCount}팀)`
                : "22시 꺼짐 (−37%)"
            }
          </div>
        `;
        addOverlay(HWAYANG_CENTER.lat, HWAYANG_CENTER.lng, alleyEl, 0.88, 12);
      }
      return;
    }

    // --- CUSTOMER MODE: Alley Light Corridor & Relay Map ---
    if (props.zoomView === "seoul") {
      const spots = [
        { name: "강남역", lat: 37.4981, lng: 127.0276, kind: "crowd", label: "혼잡 · 대기" },
        { name: "홍대입구", lat: 37.5563, lng: 126.9236, kind: "crowd", label: "혼잡 · 대기" },
        { name: "을지로 골목", lat: 37.566, lng: 126.991, kind: "lit", label: "4곳 점등" },
        { name: "건대 달빛야장", lat: YAJANG_POS.lat, lng: YAJANG_POS.lng, kind: "crowd", label: "야장 혼잡" },
        {
          name: "화양사거리 골목",
          lat: HWAYANG_CENTER.lat + 0.004,
          lng: HWAYANG_CENTER.lng + 0.006,
          kind: props.lit ? "lit" : "idle",
          label: props.lit ? `${props.bestCount}곳 점등 · 찜 ${props.wishCount}` : "약속 대기 중",
          clickable: true,
        },
      ];
      spots.forEach((sp) => {
        const c =
          sp.kind === "lit" ? "#FFB547" : sp.kind === "crowd" ? "#FF6B57" : "#64748B";
        const el = document.createElement("div");
        el.style.cssText = `display:flex;flex-direction:column;align-items:center;cursor:${
          sp.clickable ? "pointer" : "default"
        };`;
        el.innerHTML = `
          <div style="width:16px;height:16px;border-radius:50%;background:${c};border:2.5px solid #FFF;box-shadow:0 0 18px ${c}"></div>
          <div style="margin-top:4px;padding:4px 9px;border-radius:9px;background:#0D1424;border:1.5px solid ${c};color:#FFF;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45)">
            ${sp.name} · <span style="color:${c}">${sp.label}</span>
          </div>
        `;
        if (sp.clickable) el.onclick = () => props.onRequestLocalZoom();
        addOverlay(sp.lat, sp.lng, el, 0.4, sp.clickable ? 10 : 5);
      });
      return;
    }

    // Customer Micro Corridor & 2nd-Round Relay Map on real Hwayang streets
    addCircle(YAJANG_POS.lat, YAJANG_POS.lng, 105, "#FF6B57", 0.22, "#FF6B57");
    const yajangBadge = document.createElement("div");
    yajangBadge.innerHTML = `
      <div style="padding:5px 10px;border-radius:999px;background:#0D1424;border:1.5px solid #FF6B57;color:#FFF;font-size:11.5px;font-weight:800;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.45)">
        🏮 건대 달빛야장 · <span style="color:#FF8A75">${
          props.crowd === "busy" ? "붐빔(대기)" : props.crowd === "normal" ? "보통" : "여유"
        }</span>
      </div>
    `;
    addOverlay(YAJANG_POS.lat, YAJANG_POS.lng, yajangBadge, 0.5, 5);

    if (props.lit && !props.late) {
      addPolyline(WALKING_ROUTE_PATH, "#FFB547", 6, "shortdash");
      const mid = WALKING_ROUTE_PATH[2];
      const flowPill = document.createElement("div");
      flowPill.innerHTML = `
        <div style="padding:4px 10px;border-radius:999px;background:#FFB547;color:#1A1203;font-size:11px;font-weight:900;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,0.45)">
          도보 7분 · 능동로13길 →
        </div>
      `;
      addOverlay(mid.lat, mid.lng, flowPill, 0.5, 7);
    }

    if (props.lit) {
      // 2nd-Round Relay Polyline between 1st QR store and neighbor
      const fromSt = props.qrDoneStoreId
        ? props.confirmedStores.find((s) => s.id === props.qrDoneStoreId)
        : null;
      const toSt = props.relayTargetId
        ? props.confirmedStores.find((s) => s.id === props.relayTargetId)
        : null;
      if (fromSt && toSt) {
        addPolyline(
          [
            { lat: fromSt.lat, lng: fromSt.lng },
            { lat: toSt.lat, lng: toSt.lng },
          ],
          "#10B981",
          6,
          "dash"
        );
        const relayMid = document.createElement("div");
        relayMid.innerHTML = `
          <div style="padding:4px 10px;border-radius:999px;background:#064E3B;border:1.5px solid #34D399;color:#34D399;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.5)">
            ⚡ 걸어서 1분 · 2차 릴레이
          </div>
        `;
        addOverlay(
          (fromSt.lat + toSt.lat) / 2,
          (fromSt.lng + toSt.lng) / 2,
          relayMid,
          1.35,
          14
        );
      }

      // 5 glowing streetlight store markers
      props.confirmedStores.forEach((store) => {
        const matched = props.filteredIds.has(store.id);
        const isSel = props.selectedStoreId === store.id;
        const isRelay = props.relayTargetId === store.id;
        const openNow = store.id !== "me" || props.opened;
        const pinColor = isRelay ? "#34D399" : "#FFB547";

        const el = document.createElement("div");
        el.style.cssText = `display:flex;flex-direction:column;align-items:center;cursor:pointer;opacity:${
          matched ? 1 : 0.3
        };transform:scale(${isSel ? 1.08 : 1});transition:transform 0.15s ease, opacity 0.15s ease;`;
        el.innerHTML = `
          <div style="width:26px;height:26px;border-radius:50%;background:${pinColor};color:#1A1203;border:2.5px solid ${
          isSel ? "#FFFFFF" : "#1A1203"
        };display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;box-shadow:0 0 ${
          isSel ? "22px" : "12px"
        } ${pinColor}">
            ${store.mood === "soup" ? "국" : store.mood === "beer" ? "맥" : "잔"}
          </div>
          <div style="margin-top:3px;padding:3px 8px;border-radius:8px;background:#0D1424;border:1.5px solid ${
            isSel ? "#FFFFFF" : pinColor
          };color:${isSel ? "#FFB547" : "#F8FAFC"};font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.5)">
            ${openNow ? "🟢 " : ""}${store.name}
          </div>
        `;
        el.onclick = () => {
          props.onSelectStore(store.id);
          map.panTo(new maps.LatLng(store.lat, store.lng));
        };
        addOverlay(store.lat, store.lng, el, 0.5, isSel ? 15 : isRelay ? 12 : 8);
      });
    }
  }, [
    sdkState,
    props.mode,
    props.zoomView,
    props.crowd,
    props.late,
    props.lit,
    props.wishCount,
    props.qrCount,
    props.bestCount,
    props.selectedSpike,
    props.confirmedStores,
    props.filteredIds,
    props.selectedStoreId,
    props.qrDoneStoreId,
    props.relayTargetId,
    props.opened,
  ]);

  // 4. Optional real Kakao Places SDK lookup around Hwayang-dong
  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current || !window.kakao?.maps) return;
    realPlaceOverlaysRef.current.forEach((ov) => ov.setMap(null));
    realPlaceOverlaysRef.current = [];
    if (!showRealPlaces) return;

    const maps = window.kakao.maps;
    realPlaces.forEach((pl) => {
      const el = document.createElement("div");
      el.innerHTML = `
        <a href="${pl.placeUrl}" target="_blank" rel="noreferrer"
           style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;background:rgba(15,23,42,0.92);border:1px solid #60A5FA;color:#93C5FD;font-size:10.5px;font-weight:700;text-decoration:none;white-space:nowrap;">
          📍 ${pl.name}
        </a>
      `;
      const ov = new maps.CustomOverlay({
        position: new maps.LatLng(pl.lat, pl.lng),
        content: el,
        yAnchor: 1.2,
        zIndex: 2,
      });
      ov.setMap(mapRef.current);
      realPlaceOverlaysRef.current.push(ov);
    });
  }, [sdkState, showRealPlaces, realPlaces]);

  const handleFetchRealPlaces = () => {
    if (showRealPlaces && realPlaces.length > 0) {
      setShowRealPlaces(false);
      return;
    }
    if (!window.kakao?.maps?.services) return;
    setLoadingPlaces(true);
    const ps = new window.kakao.maps.services.Places();
    ps.categorySearch(
      "FD6",
      (data: any[], status: string) => {
        setLoadingPlaces(false);
        if (status === window.kakao.maps.services.Status.OK && Array.isArray(data)) {
          const parsed: RealPlacePin[] = data.slice(0, 10).map((d) => ({
            id: d.id,
            name: d.place_name,
            category: d.category_name,
            address: d.road_address_name || d.address_name,
            lat: parseFloat(d.y),
            lng: parseFloat(d.x),
            placeUrl: d.place_url,
          }));
          setRealPlaces(parsed);
          setShowRealPlaces(true);
          props.onRealPlacesLoaded?.(parsed);
        }
      },
      {
        location: new window.kakao.maps.LatLng(
          HWAYANG_CENTER.lat,
          HWAYANG_CENTER.lng
        ),
        radius: 220,
      }
    );
  };

  return (
    <div className="relative w-full h-[540px] lg:h-[610px] bg-[#0b101d]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top floating Kakao Places real-data toggle */}
      {sdkState === "ready" && props.zoomView === "local" && (
        <div className="absolute top-3 left-3 z-20 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleFetchRealPlaces}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border shadow-lg transition ${
              showRealPlaces
                ? "bg-[#1d4ed8] text-white border-[#60a5fa]"
                : "bg-[#0d1424]/90 text-[#e2e8f0] border-[#334155] hover:border-[#60a5fa]"
            }`}
          >
            {loadingPlaces
              ? "카카오 로컬 조회 중..."
              : showRealPlaces
                ? `📍 실제 화양동 음식점 ${realPlaces.length}곳 숨기기`
                : "🔍 카카오 실제 주변 음식점 겹쳐 보기 (Places API)"}
          </button>
        </div>
      )}

      {/* Loading overlay */}
      {sdkState === "loading" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0b101d]/90 text-sm text-[#cbd5e1] gap-2">
          <div className="w-7 h-7 rounded-full border-2 border-[#ffb547] border-t-transparent animate-spin" />
          <div>실제 카카오맵 SDK(화양사거리 · 건대입구) 불러오는 중...</div>
        </div>
      )}

      {/* Error overlay (e.g. domain whitelist guidance) */}
      {sdkState === "error" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-[#0b101d]/95">
          <div className="max-w-md p-5 rounded-2xl bg-[#141c2f] border border-[#ef4444]/50 flex flex-col gap-3">
            <div className="text-sm font-extrabold text-[#f87171]">
              카카오맵 SDK를 불러오지 못했습니다
            </div>
            <div className="text-xs text-[#cbd5e1] leading-relaxed">
              {errorMsg}
            </div>
            <div className="text-xs text-[#94a3b8] bg-[#0b101d] p-3 rounded-xl text-left leading-relaxed">
              1. Kakao Developers → 내 애플리케이션 → 플랫폼 → Web 도메인에 현재 주소를 등록하세요.<br />
              2. 카카오맵 사용 설정(제품 설정 → 카카오맵 활성화)이 ON인지 확인하세요.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
