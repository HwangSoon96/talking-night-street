import { useEffect, useState, type RefObject } from "react";
import { CUE_ATTRIBUTE, type Cue } from "@/app/_shared/ui";
import type { BeamEnd } from "./useBeams";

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

function lookAt(stage: HTMLElement | null, role: Exclude<BeamEnd, "stand">): PageView | null {
  const frame = stage?.querySelector<HTMLIFrameElement>(`[data-beam="${role}"] iframe`);
  const page = frame?.contentDocument;
  if (!frame || !page || page.URL === BLANK_PAGE) return null;
  const spots: PageView["spots"] = {};
  for (const target of page.querySelectorAll(`[${CUE_ATTRIBUTE}]`)) {
    if (target.closest("[inert]")) continue;
    spots[target.getAttribute(CUE_ATTRIBUTE) as Cue] = spotOf(target, frame, page);
  }
  const address = new URL(page.URL);
  return { path: address.pathname, shop: address.searchParams.get("shop"), spots };
}

export function useStageView(stage: RefObject<HTMLElement | null>, visit: number): StageView {
  const [seen, setSeen] = useState({ visit, view: NOTHING_SEEN });

  useEffect(() => {
    let last = "";
    const timer = window.setInterval(() => {
      const view = { owner: lookAt(stage.current, "owner"), guest: lookAt(stage.current, "guest") };
      const now = JSON.stringify(view);
      if (now === last) return;
      last = now;
      setSeen({ visit, view });
    }, LOOK_MS);
    return () => window.clearInterval(timer);
  }, [stage, visit]);

  return seen.visit === visit ? seen.view : NOTHING_SEEN;
}
