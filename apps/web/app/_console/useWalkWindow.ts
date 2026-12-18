"use client";

import { useEffect, type RefObject } from "react";
import { onWalkRequest } from "@/app/_shared/map/walkWindow";
import { DEMO_OWNER_SHOP } from "@/app/_shared/session/store";
import type { Turn } from "./guidance";

const WINDOW_SIZE = { widest: 800, narrowest: 640, height: 640 } as const;
const GAP_PX = 12;

export type Span = { left: number; right: number };

export function besidePhone(
  phone: Span,
  screen: Span,
  next: Turn,
): { left: number; width: number } {
  const room =
    next === "owner" ? screen.right - phone.right - GAP_PX : phone.left - GAP_PX - screen.left;
  const width = Math.max(WINDOW_SIZE.narrowest, Math.min(WINDOW_SIZE.widest, room));
  const left = next === "owner" ? phone.right + GAP_PX : phone.left - GAP_PX - width;
  return {
    left: Math.round(Math.max(screen.left, Math.min(left, screen.right - width))),
    width: Math.round(width),
  };
}

function featuresBeside(stage: HTMLElement, next: Turn): string | null {
  const phone = stage.querySelector(`[data-beam="${next}"]`)?.getBoundingClientRect();
  if (!phone) return null;
  const toolbar = window.outerHeight - window.innerHeight;
  const { left, width } = besidePhone(
    { left: window.screenX + phone.left, right: window.screenX + phone.right },
    { left: window.screenX, right: window.screenX + window.outerWidth },
    next,
  );
  const top = Math.round(window.screenY + toolbar + Math.max(0, phone.top));
  return `popup,left=${left},top=${top},width=${width},height=${WINDOW_SIZE.height}`;
}

export function useWalkWindow(stageRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enabled) return;
    let opened: Window | null = null;
    return onWalkRequest(stage, ({ href, shopId }) => {
      const features = featuresBeside(stage, shopId === DEMO_OWNER_SHOP ? "owner" : "guest");
      if (!features) return false;
      opened?.close();
      opened = window.open(href, "_blank", features);
      return opened !== null;
    });
  }, [stageRef, enabled]);
}
