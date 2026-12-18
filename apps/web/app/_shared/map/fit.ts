export type Insets = { top: number; right: number; bottom: number; left: number };

export type Size = { width: number; height: number };

type Point = { x: number; y: number };

type Rect = { left: number; top: number; right: number; bottom: number };

const KAKAO_TOP = 186;
const KAKAO_SIDE = 76;
const KAKAO_BOTTOM_GAP = 74;
const KAKAO_MIN_TOP = 110;
const KAKAO_MIN_BOTTOM_GAP = 16;
const KAKAO_MIN_VISIBLE_RATIO = 0.35;
const KAKAO_MIN_SIDE = 28;
const KAKAO_SIDE_RATIO = 0.1;

export function kakaoInsets(box: Size, sheet: number): Insets {
  const fixed: Insets = {
    top: KAKAO_TOP,
    right: KAKAO_SIDE,
    bottom: sheet + KAKAO_BOTTOM_GAP,
    left: KAKAO_SIDE,
  };
  if (box.height <= 0 || box.width <= 0) return fixed;
  const side = Math.min(
    KAKAO_SIDE,
    Math.max(KAKAO_MIN_SIDE, Math.round(box.width * KAKAO_SIDE_RATIO)),
  );
  let top = KAKAO_TOP;
  let bottom = sheet + KAKAO_BOTTOM_GAP;
  let deficit = box.height * KAKAO_MIN_VISIBLE_RATIO - (box.height - top - bottom);
  if (deficit > 0) {
    const topCut = Math.min(deficit, top - KAKAO_MIN_TOP);
    top -= topCut;
    deficit -= topCut;
  }
  if (deficit > 0) {
    bottom -= Math.min(deficit, bottom - (sheet + KAKAO_MIN_BOTTOM_GAP));
  }
  return { top, right: side, bottom, left: side };
}

export const PILL_HEIGHT = 34;
const CHAR_WIDTH = 17;
const START_LABEL_WIDTH = 110;

export const pillWidth = (text: string) => text.length * CHAR_WIDTH + 28;

export type LabelPlacement = { gone: "left" | "below"; start: "right" | "left" };

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export function goalRect(goal: Point, label: string): Rect {
  const half = pillWidth(label) / 2;
  return { left: goal.x - half, right: goal.x + half, top: goal.y - 48, bottom: goal.y - 14 };
}

export function goneRect(gone: Point, label: string, side: LabelPlacement["gone"]): Rect {
  const width = pillWidth(label);
  if (side === "left") {
    return {
      left: gone.x - 20 - width,
      right: gone.x - 20,
      top: gone.y - PILL_HEIGHT / 2,
      bottom: gone.y + PILL_HEIGHT / 2,
    };
  }
  return {
    left: gone.x + 8 - width,
    right: gone.x + 8,
    top: gone.y + 16,
    bottom: gone.y + 16 + PILL_HEIGHT,
  };
}

function startRect(start: Point, side: LabelPlacement["start"]): Rect {
  const near = side === "right" ? start.x + 10 : start.x - 18 - START_LABEL_WIDTH;
  return {
    left: near,
    right: near + START_LABEL_WIDTH + 8,
    top: start.y - 12,
    bottom: start.y + 12,
  };
}

export function placeLabels(input: {
  start: Point;
  goal: Point;
  goalLabel: string;
  gone?: Point;
  goneLabel?: string;
}): LabelPlacement {
  const target = goalRect(input.goal, input.goalLabel);
  const goneSide: LabelPlacement["gone"] =
    input.gone && input.goneLabel && overlaps(goneRect(input.gone, input.goneLabel, "left"), target)
      ? "below"
      : "left";
  const obstacles = [
    target,
    ...(input.gone && input.goneLabel ? [goneRect(input.gone, input.goneLabel, goneSide)] : []),
  ];
  const startSide: LabelPlacement["start"] = obstacles.some((rect) =>
    overlaps(startRect(input.start, "right"), rect),
  )
    ? "left"
    : "right";
  return { gone: goneSide, start: startSide };
}

export function sketchInsets(
  size: Size,
  input: { goneLabel?: string; goneBelow: boolean },
): Insets {
  const right = Math.min(120, Math.round(size.width * 0.35));
  const left =
    input.goneLabel && !input.goneBelow
      ? Math.min(pillWidth(input.goneLabel) + 28, Math.round(size.width * 0.45))
      : 24;
  const bottom = input.goneLabel && input.goneBelow ? 56 : 24;
  return { top: 56, right, bottom, left };
}
