import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import type { ShopId } from "@/app/_shared/api/types";
import {
  GLOW_END,
  GLOW_MIDDLE,
  GLOW_START,
  projectInto,
  routePath,
  shopName,
  shopPoint,
  smooth,
  startPoint,
} from "./geometry";

const VIEW = { width: 360, height: 560, padding: 56 };
const DRAW_SECONDS = 0.8;
const CHAR_WIDTH = 17;

type Props = {
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  openShops: ShopId[];
  light?: boolean;
};

const pillWidth = (text: string) => text.length * CHAR_WIDTH + 28;

export function SketchMap({ from, target, goneShop, openShops, light }: Props) {
  const reduced = useReducedMotion();
  const path = smooth(routePath(from, target));
  const project = projectInto(
    [...path, shopPoint(target), ...(goneShop ? [shopPoint(goneShop)] : [])],
    VIEW,
  );
  const points = path.map(project);
  const d = "M" + points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
  const first = points[0];
  const last = points[points.length - 1];
  const start = project(startPoint(from));
  const goal = project(shopPoint(target));
  const targetLabel = shopName(target);
  const goneLabel = goneShop ? `${shopName(goneShop)} 지금 못 가요` : "";
  const gone = goneShop ? project(shopPoint(goneShop)) : null;
  const lamps = openShops.filter((id) => id !== target && id !== goneShop);

  return (
    <svg
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="walk-glow"
          gradientUnits="userSpaceOnUse"
          x1={first.x}
          y1={first.y}
          x2={last.x}
          y2={last.y}
        >
          <stop offset="0" stopColor={GLOW_START} />
          <stop offset="0.55" stopColor={GLOW_MIDDLE} />
          <stop offset="1" stopColor={GLOW_END} />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {light ? <path d={d} stroke="#0E1746" strokeWidth={13} /> : null}
        <m.path
          key={`${from}>${target}`}
          data-testid="walk-route"
          d={d}
          stroke="url(#walk-glow)"
          strokeWidth={7}
          initial={{ pathLength: reduced ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : DRAW_SECONDS, ease: "easeOut" }}
        />
      </g>
      {lamps.map((id) => {
        const p = project(shopPoint(id));
        return (
          <circle
            key={id}
            cx={p.x}
            cy={p.y}
            r={5}
            fill="#FFD98A"
            stroke="#0E1536"
            strokeWidth={2}
          />
        );
      })}
      <g transform={`translate(${start.x} ${start.y})`}>
        <circle r={10} fill="#4B7BFF" stroke="#fff" strokeWidth={4} />
        <text
          x={18}
          y={6}
          fill="#fff"
          fontSize={16}
          fontWeight={600}
          stroke="#0B122E"
          strokeWidth={3}
          paintOrder="stroke"
        >
          지금 계신 곳
        </text>
      </g>
      {gone ? (
        <g transform={`translate(${gone.x} ${gone.y})`}>
          <circle r={7} fill="#0E1536" stroke="#C9D2F2" strokeWidth={2.5} />
          <line x1={-8} y1={0} x2={-20} y2={0} stroke="#fff" strokeOpacity={0.55} strokeWidth={2} />
          <rect
            x={-20 - pillWidth(goneLabel)}
            y={-17}
            width={pillWidth(goneLabel)}
            height={34}
            rx={17}
            fill="#0E1536"
            fillOpacity={0.94}
            stroke="#fff"
            strokeOpacity={0.4}
          />
          <text
            x={-20 - pillWidth(goneLabel) / 2}
            y={6}
            textAnchor="middle"
            fill="#fff"
            fontSize={16}
            fontWeight={700}
          >
            {goneLabel}
          </text>
        </g>
      ) : null}
      <g transform={`translate(${goal.x} ${goal.y})`}>
        <line x1={0} y1={0} x2={0} y2={-14} stroke="#FFDE9B" strokeOpacity={0.8} strokeWidth={2} />
        <rect
          x={-pillWidth(targetLabel) / 2}
          y={-48}
          width={pillWidth(targetLabel)}
          height={34}
          rx={17}
          fill="#0E1536"
          fillOpacity={0.94}
          stroke="#FFDE9B"
          strokeOpacity={0.5}
        />
        <text y={-25} textAnchor="middle" fill="#fff" fontSize={17} fontWeight={700}>
          {targetLabel}
        </text>
        <circle r={8} fill="#FFD98A" stroke="#0E1536" strokeWidth={4} />
      </g>
    </svg>
  );
}
