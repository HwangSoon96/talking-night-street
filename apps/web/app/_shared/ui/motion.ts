export const ENTER = { duration: 0.25, ease: [0.2, 0, 0, 1] } as const;
export const LEAVE = { duration: 0.12, ease: "linear" } as const;

const SOFT_STOPS = [
  [0, 0],
  [0.08, 0.22],
  [0.17, 0.5],
  [0.3, 0.78],
  [0.44, 0.92],
  [0.62, 0.98],
  [1, 1],
] as const;

export function soft(progress: number): number {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  const next = SOFT_STOPS.findIndex(([at]) => at >= progress);
  const [fromAt, fromValue] = SOFT_STOPS[next - 1];
  const [toAt, toValue] = SOFT_STOPS[next];
  return fromValue + ((progress - fromAt) / (toAt - fromAt)) * (toValue - fromValue);
}

export const TEXT_SWAP_VT_SECONDS = 0.22;
export const SKY_SWAP_VT_SECONDS = 0.35;

export const SWAP_EXIT = { duration: 0.1, ease: "easeOut" } as const;

export function swapEnter(skyChanged: boolean) {
  const vt = skyChanged ? SKY_SWAP_VT_SECONDS : TEXT_SWAP_VT_SECONDS;
  return { duration: 0.2, delay: vt * 0.4, ease: "easeOut" } as const;
}

export const SKY_FADE = { duration: SKY_SWAP_VT_SECONDS, ease: "easeOut" } as const;

export const SHARED_ELEMENT = {
  pick: { layoutId: "pick", transition: { duration: 0.38, ease: soft } },
  me: { layoutId: "me", transition: { duration: 0.42, ease: soft } },
  mk: { layoutId: "mk", transition: { duration: 0.45, ease: soft } },
} as const;

export type Entrance =
  | ""
  | "page"
  | "list"
  | "here"
  | "way"
  | "back"
  | "told"
  | "act"
  | "open"
  | "reopen"
  | "off"
  | "qr";
