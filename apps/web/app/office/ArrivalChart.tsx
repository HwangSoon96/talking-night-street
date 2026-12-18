"use client";

import { useReducedMotion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";

export type ArrivalBar = { name: string; count: number };

export default function ArrivalChart({ bars }: { bars: ArrivalBar[] }) {
  const reduced = useReducedMotion();
  return (
    <div
      role="img"
      aria-label="가게별 도착 막대 그래프. 같은 값은 아래 표에 있어요"
      style={{ height: 200 }}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          accessibilityLayer={false}
          data={bars}
          margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
        >
          <CartesianGrid stroke="var(--office-line)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--office-sub)", fontSize: 14 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--office-sub)", fontSize: 14 }} />
          <Bar
            dataKey="count"
            fill="var(--office-act)"
            radius={[6, 6, 0, 0]}
            isAnimationActive={!reduced}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
