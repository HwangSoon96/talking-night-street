import { useEffect, useState, type RefObject } from "react";
import { CUE_ATTRIBUTE, FOUND_ATTRIBUTE, LOADING_ATTRIBUTE, type Cue } from "@/app/_shared/ui";

export type Spot = {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: string;
  uncovered: boolean;
};

export type PageView = {
  path: string;
  shop: string | null;
  spots: Partial<Record<Cue, Spot>>;
  found?: Cue | null;
};

export type StageView = { owner: PageView | null; guest: PageView | null };

export const NOTHING_SEEN: StageView = { owner: null, guest: null };

const LOOK_MS = 100;
const BLANK_PAGE = "about:blank";

function spotOf(target: Element, frame: HTMLIFrameElement, page: Document): Spot {
  const box = target.getBoundingClientRect();
  const hit = page.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return {
    top: Math.round(box.top + frame.offsetTop),
    left: Math.round(box.left + frame.offsetLeft),
    width: Math.round(box.width),
    height: Math.round(box.height),
    radius: frame.contentWindow?.getComputedStyle(target).borderTopLeftRadius || "0px",
    uncovered: hit !== null && target.contains(hit),
  };
}

function isStillLoading(page: Document): boolean {
  return page.readyState === "loading" || page.querySelector(`[${LOADING_ATTRIBUTE}]`) !== null;
}

function frameOf(stage: HTMLElement | null, role: "owner" | "guest"): HTMLIFrameElement | null {
  return stage?.querySelector<HTMLIFrameElement>(`[data-beam="${role}"] iframe`) ?? null;
}

function lookAt(stage: HTMLElement | null, role: "owner" | "guest"): PageView | null {
  const frame = frameOf(stage, role);
  const page = frame?.contentDocument;
  if (!frame || !page || page.URL === BLANK_PAGE) return null;
  const spots: PageView["spots"] = {};
  let found: Cue | null = null;
  for (const target of page.querySelectorAll(`[${CUE_ATTRIBUTE}]`)) {
    if (target.closest("[inert]")) continue;
    const cue = target.getAttribute(CUE_ATTRIBUTE) as Cue;
    spots[cue] = spotOf(target, frame, page);
    if (target.hasAttribute(FOUND_ATTRIBUTE)) found = cue;
  }
  const address = new URL(page.URL);
  return { path: address.pathname, shop: address.searchParams.get("shop"), spots, found };
}

function watchOnceSettled(role: "owner" | "guest") {
  let settled = false;
  let cuesBefore: string | null = null;
  return (stage: HTMLElement | null): PageView | null => {
    const view = lookAt(stage, role);
    if (settled || !view) return view;
    const page = frameOf(stage, role)?.contentDocument;
    const cues = page && !isStillLoading(page) ? Object.keys(view.spots).join() : null;
    settled = cues !== null && cues === cuesBefore;
    cuesBefore = cues;
    return settled ? view : null;
  };
}

export function useStageView(stage: RefObject<HTMLElement | null>, visit: number): StageView {
  const [seen, setSeen] = useState({ visit, view: NOTHING_SEEN });

  useEffect(() => {
    let last = "";
    const watchOwner = watchOnceSettled("owner");
    const watchGuest = watchOnceSettled("guest");
    const timer = window.setInterval(() => {
      const view = { owner: watchOwner(stage.current), guest: watchGuest(stage.current) };
      const now = JSON.stringify(view);
      if (now === last) return;
      last = now;
      setSeen({ visit, view });
    }, LOOK_MS);
    return () => window.clearInterval(timer);
  }, [stage, visit]);

  return seen.visit === visit ? seen.view : NOTHING_SEEN;
}
