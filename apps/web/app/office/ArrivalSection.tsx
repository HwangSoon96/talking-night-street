"use client";

import dynamic from "next/dynamic";
import type { Report } from "@/app/_shared/api/types";
import { Fold } from "./Fold";
import { shopArrivalRows } from "./metrics";
import styles from "./office.module.css";

const ArrivalChart = dynamic(() => import("./ArrivalChart"), {
  ssr: false,
  loading: () => <p className={styles.sub}>그래프를 불러오고 있어요</p>,
});

export function ArrivalSection({ report }: { report: Report }) {
  const rows = shopArrivalRows(report);
  const hidden = report.by_shop === null;
  return (
    <section className={styles.section} aria-labelledby="arrival-title">
      <h2 id="arrival-title">가게별 도착</h2>
      {hidden ? (
        <p>
          <b>숨김</b>
          <span className={styles.sub}> {rows[0]?.reason ?? "가게별 도착은 숨겨요"}</span>
        </p>
      ) : (
        <ArrivalChart bars={rows.map((row) => ({ name: row.name, count: row.count ?? 0 }))} />
      )}
      <Fold summary="가게별 도착을 표로 보기">
        <table className={styles.plain} aria-label="가게별 도착">
          <thead>
            <tr>
              <th>가게</th>
              <th>도착 확인</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.name}</th>
                <td>{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </section>
  );
}
