import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type BeamEnd = "owner" | "guest" | "stand";

type Beam = { id: number; path: string; denied: boolean };

const BEAM_MS = 520;
const OWNER_HEADER_REACH = 84;
const ARC_LIFT = 76;

const isShown = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement && element.offsetParent !== null;

export function useBeams(stage: RefObject<HTMLElement | null>, enabled: boolean) {
  const [beams, setBeams] = useState<Beam[]>([]);
  const next = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const fire = useCallback(
    (from: BeamEnd, to: Exclude<BeamEnd, "stand">, denied = false) => {
      const area = stage.current;
      if (!enabled || !area) return;
      const start = area.querySelector(`[data-beam="${from}"]`);
      const end = area.querySelector(`[data-beam="${to}"]`);
      if (!isShown(start) || !isShown(end)) return;
      const box = area.getBoundingClientRect();
      const zoom = parseFloat(area.style.zoom) || 1;
      const a = start.getBoundingClientRect();
      const b = end.getBoundingClientRect();
      const rightward = b.left > a.left;
      const fromStand = from === "stand";
      const x = (value: number) => (value - box.left) / zoom;
      const x0 = x(fromStand ? (a.left + a.right) / 2 : rightward ? a.right : a.left);
      const x1 = x(rightward ? b.left : b.right);
      const y = fromStand
        ? ((a.top + a.bottom) / 2 - box.top) / zoom
        : (b.top - box.top) / zoom + OWNER_HEADER_REACH;
      const lift = fromStand ? 0 : ARC_LIFT;
      const id = next.current++;
      const path = `M${x0.toFixed(1)} ${y.toFixed(1)} Q${((x0 + x1) / 2).toFixed(1)} ${(y - lift).toFixed(1)} ${x1.toFixed(1)} ${y.toFixed(1)}`;
      setBeams((all) => [...all, { id, path, denied }]);
      timers.current.push(
        window.setTimeout(() => setBeams((all) => all.filter((beam) => beam.id !== id)), BEAM_MS),
      );
    },
    [stage, enabled],
  );

  return { beams, fire };
}
