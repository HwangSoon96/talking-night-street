export const DRAW_MS = 500;
export const PIN_LEAD_MS = 150;
export const LAMP_STAGGER_MS = 100;
export const LAMP_AFTER_MS = 100;
export const TRACE_SETTLE_MS = 120;

export const holdCss = (extraMs: number) => `calc(var(--hg, 0ms) + ${Math.round(extraMs)}ms)`;

export function holdMs(element: Element | null): number {
  if (!element) return 0;
  return parseFloat(getComputedStyle(element).getPropertyValue("--hg")) || 0;
}
