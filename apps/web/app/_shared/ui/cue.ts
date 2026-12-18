export type Cue =
  | "accept"
  | "apply"
  | "look"
  | "save"
  | "acknowledge"
  | "open"
  | "full"
  | "alternative"
  | "route"
  | "routed"
  | "receive"
  | "confirm"
  | `shop-${string}`;

export const CUE_ATTRIBUTE = "data-cue";

export const cueMark = (cue: Cue) => ({ [CUE_ATTRIBUTE]: cue });
