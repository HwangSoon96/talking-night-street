import type { MetricRow } from "./metrics";
import styles from "./office.module.css";

export function MetricsTable({ title, rows }: { title: string; rows: MetricRow[] }) {
  return (
    <section className={styles.sec} aria-labelledby="metrics-title">
      <h2 id="metrics-title">{title}</h2>
      <table className={styles.metrics}>
        <thead>
          <tr>
            <th>항목</th>
            <th>기록</th>
            <th>다음에 할 일</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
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
