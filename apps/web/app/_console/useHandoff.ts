import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type Handoff = {
  id: number;
  left: number;
  top: number;
  width: number;
  denied: boolean;
};

const HANDOFF_MS = 1150;
const PHONE_BEZEL_PX = 10;
const NARROWEST_GAP_PX = 24;

const isShown = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement && element.offsetParent !== null;

export function gapBetween(
  stage: DOMRect,
  owner: DOMRect,
  guest: DOMRect,
  zoom: number,
): Pick<Handoff, "left" | "top" | "width"> | null {
  const left = (owner.right - stage.left) / zoom + PHONE_BEZEL_PX;
  const width = (guest.left - stage.left) / zoom - PHONE_BEZEL_PX - left;
  if (width < NARROWEST_GAP_PX) return null;
  const top = ((owner.top + owner.bottom) / 2 - stage.top) / zoom;
  return { left, top, width };
}

export function useHandoff(stage: RefObject<HTMLElement | null>, enabled: boolean) {
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const next = useRef(0);
  const running = handoff?.id;

  useEffect(() => {
    if (running === undefined) return;
    const timer = window.setTimeout(() => setHandoff(null), HANDOFF_MS);
    return () => window.clearTimeout(timer);
  }, [running]);

  const handOver = useCallback(
    (denied: boolean) => {
      const area = stage.current;
      if (!enabled || !area) return;
      const owner = area.querySelector(`[data-beam="owner"]`);
      const guest = area.querySelector(`[data-beam="guest"]`);
      if (!isShown(owner) || !isShown(guest)) return;
      const gap = gapBetween(
        area.getBoundingClientRect(),
        owner.getBoundingClientRect(),
        guest.getBoundingClientRect(),
        parseFloat(area.style.zoom) || 1,
      );
      if (!gap) return;
      const id = next.current++;
      setHandoff((current) => (current?.denied === denied ? current : { id, denied, ...gap }));
    },
    [stage, enabled],
  );

  return { handoff, handOver };
}
