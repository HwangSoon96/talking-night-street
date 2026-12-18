import type { CSSProperties } from "react";
import type { Timeline } from "@/app/_shared/api/types";
import styles from "./office.module.css";
import type { OpenCountPoint } from "./stair";

const POINTS_PER_HALF_HOUR = 3;
const HALF_HOURS = ["10시", "10시 반", "11시", "11시 반", "자정"];

export function OpenCountChart({
  timeline,
  points,
}: {
  timeline: Timeline;
  points: OpenCountPoint[];
}) {
  const most = Math.max(1, timeline.shops.length);
  return (
    <div className={styles.columns} aria-hidden="true">
      <ol>
        {points.map((point) => (
          <li key={point.at} data-none={!point.count}>
            <b>{point.count ?? ""}</b>
            <i style={{ "--share": (point.count ?? 0) / most } as CSSProperties} />
          </li>
        ))}
      </ol>
      <p>
        {HALF_HOURS.map((label, index) => (
          <span
            key={label}
            style={{ left: `${((index * POINTS_PER_HALF_HOUR) / points.length) * 100}%` }}
          >
            {label}
          </span>
        ))}
      </p>
    </div>
  );
}
