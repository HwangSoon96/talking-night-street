import type { Report } from "@/app/_shared/api/types";
import { metricRows } from "./metrics";
import styles from "./office.module.css";
import { Tag } from "./Tag";

export function MetricsTable({ report }: { report: Report }) {
  return (
    <section className={styles.section} aria-labelledby="metrics-title">
      <h2 id="metrics-title">
        숫자와 다음에 할 일 <Tag kind="fake" />
      </h2>
      <table className={styles.metrics}>
        <thead>
          <tr>
            <th>항목</th>
            <th>이번 밤</th>
            <th>다음에 할 일</th>
          </tr>
        </thead>
        <tbody>
          {metricRows(report).map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>
                <b className={row.empty ? styles.na : undefined}>{row.value}</b>
                {row.detail ? <small>{row.detail}</small> : null}
              </td>
              <td>{row.next}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
