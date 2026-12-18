export type Cue =
  | "accept"
  | "apply"
  | "look"
  | "reconsider"
  | "save"
  | "acknowledge"
  | "open"
  | "full"
  | "alternative"
  | "route"
  | "routed"
  | "receive"
  | `shop-${string}`;

export const CUE_ATTRIBUTE = "data-cue";

export const FOUND_ATTRIBUTE = "data-found";

export const cueMark = (cue: Cue) => ({ [CUE_ATTRIBUTE]: cue });
