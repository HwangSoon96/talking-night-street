"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

export type ScreenKind = "phone" | "tall" | "wide";

const SOLO_MAX_WIDTH = 821;
const SOLO_COARSE_MAX_WIDTH = 1400;
const TABLET_MIN_WIDTH = 700;
const TABLET_MIN_HEIGHT = 560;
const WIDE_MIN_WIDTH = 900;

function subscribe(notify: () => void) {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
}

function tabletKind(width: number, height: number): ScreenKind {
  if (width < TABLET_MIN_WIDTH || height < TABLET_MIN_HEIGHT) return "phone";
  return width >= WIDE_MIN_WIDTH && width > height ? "wide" : "tall";
}

function isSolo(width: number): boolean {
  return (
    width < SOLO_MAX_WIDTH ||
    (width < SOLO_COARSE_MAX_WIDTH && window.matchMedia("(pointer:coarse)").matches)
  );
}

function snapshot(): string {
  return `${tabletKind(window.innerWidth, window.innerHeight)}|${isSolo(window.innerWidth) ? 1 : 0}|${window.innerHeight}`;
}

export function useScreenLayout(framed: boolean): { kind: ScreenKind; zoom: number } {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "phone|1|0");
  const [tablet, solo, height] = raw.split("|");
  const kind = framed && solo === "0" ? "phone" : (tablet as ScreenKind);
  const zoom =
    framed && solo === "0" && Number(height) > 500
      ? Math.max(0.62, Math.min(1, (Number(height) - 24) / 812))
      : 1;
  return { kind, zoom };
}

export const ScreenKindContext = createContext<ScreenKind>("phone");

export function useScreenKind(): ScreenKind {
  return useContext(ScreenKindContext);
}
