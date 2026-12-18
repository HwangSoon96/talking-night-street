import type { ShopId } from "@/app/_shared/api/types";

const WALK_REQUEST = "nightstreet:walk";

type WalkRequest = { href: string; shopId: ShopId };

export function openedByConsole(request: WalkRequest): boolean {
  const asked = new CustomEvent<WalkRequest>(WALK_REQUEST, {
    detail: request,
    bubbles: true,
    cancelable: true,
  });
  return window.frameElement?.dispatchEvent(asked) === false;
}

export function onWalkRequest(
  stage: HTMLElement,
  open: (request: WalkRequest) => boolean,
): () => void {
  const answer = (event: Event) => {
    if (open((event as CustomEvent<WalkRequest>).detail)) event.preventDefault();
  };
  stage.addEventListener(WALK_REQUEST, answer);
  return () => stage.removeEventListener(WALK_REQUEST, answer);
}
