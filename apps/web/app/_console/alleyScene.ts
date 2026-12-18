import { SCENES } from "./scenes";

const LAST = SCENES.length - 1;
const HEIGHT = 280;
const GROUND_PX = 25;
const ROAD_Y = HEIGHT - GROUND_PX;
const SKY = [
  [1, "#7a4652"],
  [2, "#1c2f73"],
  [5, "#0b1a4a"],
  [9, "#1c2f73"],
  [10, "#2f6299"],
] as const;
const SKY_SPREAD = 0.14;
const MOON_ROOM_PX = 1000;
const STOPS_PX = [0, 66, 120, 168];
const FOLDED_STEPS = LAST - STOPS_PX.length + 1;
const FLOOR_PX = 20;
const HEADER_PX = 110;
const NAMED_STEPS = 2;
const RAIL_PX = 230;
const RAIL_EDGE_PX = 28;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function distanceOf(steps: number, height: number): number {
  const room = height / 2 - (steps < 0 ? HEADER_PX : FLOOR_PX);
  const named = STOPS_PX[STOPS_PX.length - 1];
  const fold = Math.max(0, room - named) / FOLDED_STEPS;
  const stop = (index: number) =>
    index < STOPS_PX.length ? STOPS_PX[index] : named + fold * (index - STOPS_PX.length + 1);
  const far = Math.abs(steps);
  const at = Math.floor(far);
  return Math.sign(steps) * (stop(at) + (stop(at + 1) - stop(at)) * (far - at));
}

function noise(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

type Row = { lot: number; speed: number; low: number; high: number; gabled: boolean };

const TOWN: Row = { lot: 46, speed: 18, low: 34, high: 84, gabled: false };
const ROOFS: Row = { lot: 78, speed: 36, low: 20, high: 46, gabled: true };

function skyline(width: number, camera: number, { lot, speed, low, high, gabled }: Row) {
  const drift = camera * speed;
  let shape = `M-120 ${ROAD_Y + 6}`;
  let panes = "";
  for (let house = Math.floor(drift / lot) - 1; house * lot - drift < width + lot; house++) {
    const left = house * lot - drift;
    const right = left + lot * (0.72 + 0.28 * noise(house + 5));
    const top = ROAD_Y - low - (high - low) * noise(house);
    const peak = gabled && noise(house + 9) > 0.45 ? 9 : 0;
    const gap = ROAD_Y - low * 0.5;
    shape += `L${left} ${gap}L${left} ${top}L${(left + right) / 2} ${top - peak}L${right} ${top}L${right} ${gap}`;
    if (gabled && noise(house + 3) > 0.35)
      panes += `M${left + 12} ${top + 8}h7v7h-7ZM${left + 25} ${top + 8}h7v7h-7Z`;
  }
  return { shape: `${shape}L${width + 120} ${ROAD_Y + 6}Z`, panes };
}

function ridge(width: number, camera: number): string {
  let path = `M-20 ${ROAD_Y + 4}`;
  for (let px = -20; px <= width + 24; px += 12) {
    const at = px + camera * 8;
    path += `L${px} ${ROAD_Y - 78 - 22 * Math.sin(at / 210) - 10 * Math.sin(at / 83 + 1)}`;
  }
  return `${path}L${width + 24} ${ROAD_Y + 4}Z`;
}

function stars(width: number, camera: number): string {
  const span = width + 80;
  let path = "";
  for (let seed = 1; seed < 70; seed++) {
    const px = (((noise(seed) * span - camera * 5) % span) + span) % span;
    path += disc(px - 40, 70 + noise(seed + 50) * 100, 0.5 + noise(seed + 90) * 0.7);
  }
  return path;
}

export const SCENERY_PARTS = [
  "stars",
  "sunset",
  "moon",
  "sunrise",
  "ridge",
  "town",
  "roofs",
  "panes",
  "ground",
] as const;

export function paintAlley(alley: HTMLElement, camera: number, clearance: number) {
  const width = alley.clientWidth;
  const height = alley.clientHeight;
  const rail = Math.max(RAIL_EDGE_PX, width / 2 - clearance - RAIL_PX);
  const y = (index: number) => height / 2 + distanceOf(index - camera, height);
  const x = (py: number) => rail + 7 * Math.sin((py - height / 2) / 62);
  const draw = (part: string, path: string, opacity?: number) => {
    const element = alley.querySelector<SVGPathElement>(`[data-part="${part}"]`);
    element?.setAttribute("d", path);
    if (element && opacity !== undefined) element.style.opacity = String(opacity);
  };

  const sky = alley.querySelector<HTMLElement>('[data-part="sky"]');
  const skyX = (index: number) => width / 2 + (index - camera) * Math.max(width, 700) * SKY_SPREAD;
  if (sky)
    sky.style.background = `linear-gradient(90deg in oklab, ${SKY.map(([index, color]) => `${color} ${skyX(index)}px`).join(", ")})`;

  const night = clamp(Math.min(camera - 0.8, LAST - camera), 0, 1);
  draw("stars", stars(width, camera), night * 0.8);
  draw("moon", disc(width * 0.93 - camera * 6, 138, 13), width < MOON_ROOM_PX ? 0 : night);
  draw("sunset", disc(width * 0.2, 172 + camera * 40, 22), clamp(1.6 - camera, 0, 0.95));
  draw(
    "sunrise",
    disc(width * 0.92, 168 + (LAST - camera) * 60, 22),
    clamp(camera - LAST + 1.2, 0, 0.95),
  );
  draw("ridge", ridge(width, camera));
  draw("town", skyline(width, camera, TOWN).shape);
  const roofs = skyline(width, camera, ROOFS);
  draw("roofs", roofs.shape);
  draw("panes", roofs.panes);

  draw("ground", `M0 ${ROAD_Y}H${width}V${HEIGHT}H0Z`);
  const roadTo = (end: number) => {
    const start = y(0);
    let path = `M${x(start)} ${start}`;
    for (let py = start + 8; py < end; py += 8) path += `L${x(py)} ${py}`;
    return `${path}L${x(end)} ${end}`;
  };
  draw("road", roadTo(height));
  draw("walked", roadTo(y(camera)));

  alley.querySelectorAll<HTMLElement>("[data-step]").forEach((post, index) => {
    const away = Math.abs(index - camera);
    const beside = Math.min(away, 1);
    const beyond = clamp(away - 1, 0, 1);
    const at = y(index);
    const values = {
      "--near": 1 - beside,
      "--walked": clamp(camera - index + 1, 0, 1),
      "--size": 0.44 + 0.56 * (1 - beside) - 0.1 * beyond,
      "--clear": 1 - 0.35 * beside - 0.12 * clamp(away - 1, 0, 2),
      "--legible": clamp((NAMED_STEPS + 0.6 - away) * 2, 0, 1) * (1 - 0.3 * beside - 0.25 * beyond),
      "--shrink": 1 - 0.25 * beside - 0.08 * beyond,
      "--soft": `${0.4 * clamp((away - 0.4) / 0.6, 0, 1) + 0.5 * beyond}px`,
    };
    for (const [name, value] of Object.entries(values)) post.style.setProperty(name, String(value));
    post.style.transform = `translate(${x(at)}px, ${at}px)`;
    post.style.zIndex = String(20 - Math.round(away));
  });

  const day = alley.querySelector<HTMLElement>('[data-part="day"]');
  const seen = clamp(Math.round(camera), 0, LAST);
  if (day) {
    day.style.left = `${rail + 32}px`;
    day.textContent = SCENES[seen].when;
    day.style.opacity = String(clamp(1.3 - Math.abs(camera - seen) * 2.4, 0, 1));
  }
}
