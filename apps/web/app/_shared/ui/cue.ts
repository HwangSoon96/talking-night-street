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
  | `shop-${string}`;

export const CUE_ATTRIBUTE = "data-cue";

export const FOUND_ATTRIBUTE = "data-found";

export const LOADING_ATTRIBUTE = "data-loading-screen";

export const cueMark = (cue: Cue) => ({ [CUE_ATTRIBUTE]: cue });
