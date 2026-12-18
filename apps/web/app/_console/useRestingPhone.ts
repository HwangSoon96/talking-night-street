import { useEffect, useState } from "react";
import type { Turn } from "./guidance";

export const BOTH_LIT_MS = 1_300;

const OTHER: Record<Turn, Turn> = { owner: "guest", guest: "owner" };

export function useRestingPhone(turn: Turn | null, targetShown: boolean) {
  const [settled, setSettled] = useState<Turn | null>(null);
  const [peeked, setPeeked] = useState<{ phone: Turn; during: Turn | null } | null>(null);

  useEffect(() => {
    if (!targetShown) return;
    const timer = window.setTimeout(() => setSettled(turn), BOTH_LIT_MS);
    return () => window.clearTimeout(timer);
  }, [turn, targetShown]);

  const candidate = turn && targetShown && settled === turn ? OTHER[turn] : null;
  const peeking = peeked?.during === turn && peeked.phone === candidate;
  return {
    resting: peeking ? null : candidate,
    ready: candidate !== null,
    peek: (phone: Turn) => setPeeked({ phone, during: turn }),
    leave: () => setPeeked(null),
  };
}
