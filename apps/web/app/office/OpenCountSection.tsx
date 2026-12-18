"use client";

import dynamic from "next/dynamic";
import type { Report } from "@/app/_shared/api/types";
import { Fold } from "./Fold";
import styles from "./office.module.css";
import { openShopCounts } from "./stair";

const OpenCountChart = dynamic(() => import("./OpenCountChart"), {
  ssr: false,
  loading: () => <p className={styles.sub}>그래프를 불러오고 있어요</p>,
});

export function OpenCountSection({ report, now }: { report: Report; now: string }) {
  const heading = <h2 id="open-title">주문할 수 있던 가게 수</h2>;
  if (!report.timeline)
    return (
      <section className={styles.section} aria-labelledby="open-title">
        {heading}
        <p className={styles.na}>자료 없음</p>
        <p className={styles.sub}>시간대별 기록이 아직 오지 않았어요.</p>
      </section>
    );
  const points = openShopCounts(report.timeline, report.phase === "operating" ? now : undefined);
  return (
    <section className={styles.section} aria-labelledby="open-title">
      {heading}
      <p className={styles.sub}>10분마다 몇 곳에서 주문할 수 있었는지 보여 줘요.</p>
      <OpenCountChart points={points} maxShops={Math.max(report.timeline.shops.length, 1)} />
      <Fold summary="주문할 수 있던 가게 수를 표로 보기">
        <table className={styles.plain} aria-label="시간대별 주문할 수 있던 가게 수">
          <thead>
            <tr>
              <th>시각</th>
              <th>가게 수</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.at}>
                <th scope="row">{point.label}</th>
                <td>{point.count === null ? "아직이에요" : `${point.count}곳`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </section>
  );
}
