import { useEffect, useEffectEvent, useState, type RefObject } from "react";

const CHECK_MS = 250;
const DIALOG_SELECTOR = '[role="dialog"]';
const TOUCHES = ["pointerdown", "keydown", "wheel", "touchmove"] as const;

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
    const watch = (page: Document | null) => {
      for (const touch of TOUCHES) {
        watched?.removeEventListener(touch, restart);
        page?.addEventListener(touch, restart, { passive: true });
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
