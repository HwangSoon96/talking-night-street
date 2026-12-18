import { useEffect, useRef, useState } from "react";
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
import { PILL_HEIGHT, pillWidth, placeLabels, sketchInsets, type Size } from "./fit";

const FALLBACK_SIZE: Size = { width: 336, height: 300 };
const DRAW_SECONDS = 0.8;

function useMeasuredSize() {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<Size>(FALLBACK_SIZE);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const box = node.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setSize((current) =>
          Math.round(current.width) === Math.round(box.width) &&
          Math.round(current.height) === Math.round(box.height)
            ? current
            : { width: Math.round(box.width), height: Math.round(box.height) },
        );
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

type Props = {
  from: string;
  target: ShopId;
  goneShop?: ShopId;
  openShops: ShopId[];
  light?: boolean;
};

export function SketchMap({ from, target, goneShop, openShops, light }: Props) {
  const reduced = useReducedMotion();
  const { ref, size } = useMeasuredSize();
  const path = smooth(routePath(from, target));
  const fitted = [...path, shopPoint(target), ...(goneShop ? [shopPoint(goneShop)] : [])];
  const targetLabel = shopName(target);
  const goneLabel = goneShop ? `${shopName(goneShop)} 지금 못 가요` : "";
  const placementOf = (project: ReturnType<typeof projectInto>) =>
    placeLabels({
      start: project(startPoint(from)),
      goal: project(shopPoint(target)),
      goalLabel: targetLabel,
      gone: goneShop ? project(shopPoint(goneShop)) : undefined,
      goneLabel: goneShop ? goneLabel : undefined,
    });
  const firstPass = projectInto(fitted, {
    ...size,
    padding: sketchInsets(size, { goneBelow: true }),
  });
  const project = projectInto(fitted, {
    ...size,
    padding: sketchInsets(size, {
      goneLabel: goneShop ? goneLabel : undefined,
      goneBelow: placementOf(firstPass).gone === "below",
    }),
  });
  const placement = placementOf(project);
  const points = path.map(project);
  const d = "M" + points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
  const first = points[0];
  const last = points[points.length - 1];
  const start = project(startPoint(from));
  const goal = project(shopPoint(target));
  const gone = goneShop ? project(shopPoint(goneShop)) : null;
  const lamps = openShops.filter((id) => id !== target && id !== goneShop);

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${size.width} ${size.height}`}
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
          x={placement.start === "right" ? 18 : -18}
          y={6}
          textAnchor={placement.start === "right" ? "start" : "end"}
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
          {placement.gone === "left" ? (
            <line
              x1={-8}
              y1={0}
              x2={-20}
              y2={0}
              stroke="#fff"
              strokeOpacity={0.55}
              strokeWidth={2}
            />
          ) : null}
          <rect
            x={(placement.gone === "left" ? -20 : 8) - pillWidth(goneLabel)}
            y={placement.gone === "left" ? -PILL_HEIGHT / 2 : 16}
            width={pillWidth(goneLabel)}
            height={PILL_HEIGHT}
            rx={PILL_HEIGHT / 2}
            fill="#0E1536"
            fillOpacity={0.94}
            stroke="#fff"
            strokeOpacity={0.4}
          />
          <text
            x={(placement.gone === "left" ? -20 : 8) - pillWidth(goneLabel) / 2}
            y={placement.gone === "left" ? 6 : 39}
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
          height={PILL_HEIGHT}
          rx={PILL_HEIGHT / 2}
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
