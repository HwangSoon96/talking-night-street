export type KakaoLatLng = object;

export type KakaoOverlay = { setMap(map: KakaoMap | null): void };

export type KakaoPolyline = KakaoOverlay & { setPath(path: KakaoLatLng[]): void };

export type KakaoMap = {
  setBounds(
    bounds: object,
    paddingTop: number,
    paddingRight: number,
    paddingBottom: number,
    paddingLeft: number,
  ): void;
  relayout(): void;
};

export type KakaoMapsApi = {
  load(callback: () => void): void;
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  LatLngBounds: new () => { extend(point: KakaoLatLng): void };
  Polyline: new (options: {
    path: KakaoLatLng[];
    strokeColor: string;
    strokeWeight: number;
    strokeOpacity: number;
  }) => KakaoPolyline;
  CustomOverlay: new (options: {
    position: KakaoLatLng;
    content: HTMLElement;
    xAnchor: number;
    yAnchor: number;
    zIndex: number;
  }) => KakaoOverlay;
};

declare global {
  interface Window {
    kakao?: { maps: KakaoMapsApi };
  }
}

export const KAKAO_SDK_TIMEOUT_MS = 8000;

let loading: Promise<KakaoMapsApi> | null = null;

export function resetKakaoSdk(): void {
  loading = null;
}

function startLoading(key: string): Promise<KakaoMapsApi> {
  return new Promise<KakaoMapsApi>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("kakao sdk timeout")), KAKAO_SDK_TIMEOUT_MS);
    const ready = () => {
      const maps = window.kakao?.maps;
      if (!maps) return reject(new Error("kakao sdk missing"));
      maps.load(() => {
        clearTimeout(timer);
        resolve(maps);
      });
    };
    if (window.kakao?.maps) return ready();
    const script = document.createElement("script");
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    script.addEventListener("load", ready);
    script.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("kakao sdk failed"));
    });
    document.head.append(script);
  });
}

export function loadKakaoSdk(key: string): Promise<KakaoMapsApi> {
  loading ??= startLoading(key);
  return loading;
}
