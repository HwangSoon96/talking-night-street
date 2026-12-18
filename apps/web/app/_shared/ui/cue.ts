export type Cue =
  | "accept"
  | "apply"
  | "look"
  | "save"
  | "open"
  | "full"
  | "alternative"
  | `shop-${string}`;

export const CUE_ATTRIBUTE = "data-cue";

export const cueMark = (cue: Cue) => ({ [CUE_ATTRIBUTE]: cue });
