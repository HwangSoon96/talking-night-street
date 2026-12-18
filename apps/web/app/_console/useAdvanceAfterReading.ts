import { useEffect, useEffectEvent, useState, type RefObject } from "react";

const CHECK_MS = 250;
const DIALOG_SELECTOR = '[role="dialog"]';
const ACTIONS = ["click", "keydown"] as const;
const SCROLLS = ["pointerdown", "wheel", "touchmove"] as const;
export const LEFT_AFTER_SCROLL_MS = 1_000;

function isReading(page: Document | null, selector: string): boolean {
  return (
    !document.hidden &&
    !document.querySelector(DIALOG_SELECTOR) &&
    Boolean(page?.querySelector(selector)) &&
    !page?.querySelector(DIALOG_SELECTOR)
  );
}

export function useAdvanceAfterReading({
  stage,
  enabled,
  selector,
  readingMs,
  onAdvance,
}: {
  stage: RefObject<HTMLElement | null>;
  enabled: boolean;
  selector: string;
  readingMs: number;
  onAdvance: () => void;
}): number | null {
  const [progress, setProgress] = useState<number | null>(null);
  const advance = useEffectEvent(onAdvance);

  useEffect(() => {
    if (!enabled) return;
    let readingSince = Date.now();
    let watched: Document | null = null;
    const restart = () => {
      readingSince = Date.now();
    };
    const keepBriefly = () => {
      readingSince = Math.max(readingSince, Date.now() - readingMs + LEFT_AFTER_SCROLL_MS);
    };
    const watch = (page: Document | null) => {
      for (const action of ACTIONS) {
        watched?.removeEventListener(action, restart);
        page?.addEventListener(action, restart, { passive: true });
      }
      for (const scroll of SCROLLS) {
        watched?.removeEventListener(scroll, keepBriefly);
        page?.addEventListener(scroll, keepBriefly, { passive: true });
      }
      watched = page;
      restart();
    };
    const timer = window.setInterval(() => {
      const frame = stage.current?.querySelector<HTMLIFrameElement>(`[data-beam="owner"] iframe`);
      const phonePage = frame?.contentDocument ?? null;
      if (phonePage !== watched) watch(phonePage);
      if (!isReading(phonePage, selector)) {
        restart();
        setProgress(null);
        return;
      }
      const passed = Math.min(1, (Date.now() - readingSince) / readingMs);
      setProgress(passed);
      if (passed < 1) return;
      window.clearInterval(timer);
      advance();
    }, CHECK_MS);
    return () => {
      window.clearInterval(timer);
      watch(null);
      setProgress(null);
    };
  }, [stage, enabled, selector, readingMs]);

  return progress;
}
