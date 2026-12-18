import { useEffect, useEffectEvent, type RefObject } from "react";
import { SAVED_PLEDGE_SELECTOR } from "@/app/owner/_pledge/savedPledgeMark";

export const READING_MS = 10_000;
const CHECK_MS = 250;
const OWNER_FRAME_SELECTOR = '[data-beam="owner"] iframe';
const DIALOG_SELECTOR = '[role="dialog"]';
const TOUCHES = ["pointerdown", "keydown", "wheel", "touchmove"] as const;

function isReadingSavedPledge(ownerPage: Document | null): boolean {
  return (
    !document.hidden &&
    !document.querySelector(DIALOG_SELECTOR) &&
    Boolean(ownerPage?.querySelector(SAVED_PLEDGE_SELECTOR)) &&
    !ownerPage?.querySelector(DIALOG_SELECTOR)
  );
}

export function useAdvanceAfterReading({
  stage,
  enabled,
  onAdvance,
}: {
  stage: RefObject<HTMLElement | null>;
  enabled: boolean;
  onAdvance: () => void;
}) {
  const advance = useEffectEvent(onAdvance);

  useEffect(() => {
    if (!enabled) return;
    let readingSince = Date.now();
    let watched: Document | null = null;
    const restart = () => {
      readingSince = Date.now();
    };
    const watch = (page: Document | null) => {
      for (const touch of TOUCHES) {
        watched?.removeEventListener(touch, restart);
        page?.addEventListener(touch, restart, { passive: true });
      }
      watched = page;
      restart();
    };
    const timer = window.setInterval(() => {
      const frame = stage.current?.querySelector<HTMLIFrameElement>(OWNER_FRAME_SELECTOR);
      const ownerPage = frame?.contentDocument ?? null;
      if (ownerPage !== watched) watch(ownerPage);
      if (!isReadingSavedPledge(ownerPage)) restart();
      if (Date.now() - readingSince < READING_MS) return;
      window.clearInterval(timer);
      advance();
    }, CHECK_MS);
    return () => {
      window.clearInterval(timer);
      watch(null);
    };
  }, [stage, enabled]);
}
