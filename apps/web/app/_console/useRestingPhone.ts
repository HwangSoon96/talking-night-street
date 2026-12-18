import { useEffect, useState } from "react";
import type { Turn } from "./guidance";

export const BOTH_LIT_MS = 1_300;

const OTHER: Record<Turn, Turn> = { owner: "guest", guest: "owner" };

export function useRestingPhone(turn: Turn | null, targetShown: boolean) {
  const [settled, setSettled] = useState<Turn | null>(null);

  useEffect(() => {
    if (!targetShown) return;
    const timer = window.setTimeout(() => setSettled(turn), BOTH_LIT_MS);
    return () => window.clearTimeout(timer);
  }, [turn, targetShown]);

  const blocked = turn ? OTHER[turn] : null;
  const ready = turn !== null && settled === turn;
  return { blocked, resting: ready ? blocked : null, ready };
}
