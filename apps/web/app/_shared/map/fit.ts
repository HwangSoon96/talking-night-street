export type Insets = { top: number; right: number; bottom: number; left: number };

export type Size = { width: number; height: number };

const KAKAO_TOP = 186;
const KAKAO_SIDE = 76;
const KAKAO_BOTTOM_GAP = 58;
const SKETCH_TOP = 200;
const SKETCH_BOTTOM_GAP = 68;
const SKETCH_MAX_WIDTH = 190;
const WIDE_BOTTOM = 96;
const WIDE_SKETCH_BOTTOM = 84;
const WIDE_LEFT = 520;
const WIDE_SKETCH_CENTER_SHIFT = 224;
const MIN_TOP = 160;
const MIN_BOTTOM_GAP = 16;
const MIN_VISIBLE_RATIO = 0.28;
const MIN_SIDE = 28;
const SIDE_RATIO = 0.1;

function verticalInsets(
  box: Size,
  sheet: number,
  wantedTop: number,
  bottomGap: number,
): Pick<Insets, "top" | "bottom"> {
  let top = wantedTop;
  let bottom = sheet + bottomGap;
  let deficit = box.height * MIN_VISIBLE_RATIO - (box.height - top - bottom);
  if (deficit > 0) {
    const topCut = Math.min(deficit, top - MIN_TOP);
    top -= topCut;
    deficit -= topCut;
  }
  if (deficit > 0) {
    bottom -= Math.min(deficit, bottom - (sheet + MIN_BOTTOM_GAP));
  }
  return { top, bottom };
}

export function kakaoInsets(box: Size, sheet: number, wide = false): Insets {
  if (wide) {
    return {
      top: KAKAO_TOP,
      right: KAKAO_SIDE,
      bottom: WIDE_BOTTOM,
      left: Math.min(WIDE_LEFT, Math.round(box.width / 2)),
    };
  }
  const fixed: Insets = {
    top: KAKAO_TOP,
    right: KAKAO_SIDE,
    bottom: sheet + KAKAO_BOTTOM_GAP,
    left: KAKAO_SIDE,
  };
  if (box.height <= 0 || box.width <= 0) return fixed;
  const side = Math.min(KAKAO_SIDE, Math.max(MIN_SIDE, Math.round(box.width * SIDE_RATIO)));
  return {
    ...verticalInsets(box, sheet, KAKAO_TOP, KAKAO_BOTTOM_GAP),
    right: side,
    left: side,
  };
}

export function sketchInsets(box: Size, sheet: number, wide = false): Insets {
  if (wide) {
    const center = box.width / 2 + WIDE_SKETCH_CENTER_SHIFT;
    const half = SKETCH_MAX_WIDTH / 2;
    return {
      top: SKETCH_TOP,
      right: Math.max(0, box.width - center - half),
      bottom: WIDE_SKETCH_BOTTOM,
      left: Math.max(0, center - half),
    };
  }
  const side = Math.max(0, (box.width - SKETCH_MAX_WIDTH) / 2);
  return {
    ...verticalInsets(box, sheet, SKETCH_TOP, SKETCH_BOTTOM_GAP),
    right: side,
    left: side,
  };
}
