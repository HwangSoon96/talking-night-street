"use client";

import { useReducedMotion } from "motion/react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { OpenCountPoint } from "./stair";

export default function OpenCountChart({
  points,
  maxShops,
}: {
  points: OpenCountPoint[];
  maxShops: number;
}) {
  const reduced = useReducedMotion();
  return (
    <div
      role="img"
      aria-label="시간대별 주문할 수 있는 가게 수 그래프. 같은 값은 아래 표에 있어요"
      style={{ height: 220 }}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          accessibilityLayer={false}
          data={points}
          margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
        >
          <CartesianGrid stroke="var(--office-line)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--office-sub)", fontSize: 14 }} interval={2} />
          <YAxis
            allowDecimals={false}
            domain={[0, maxShops]}
            tick={{ fill: "var(--office-sub)", fontSize: 14 }}
          />
          <Area
            type="stepAfter"
            dataKey="count"
            stroke="var(--office-act)"
            strokeWidth={2.5}
            fill="var(--office-lit)"
            fillOpacity={0.8}
            isAnimationActive={!reduced}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
