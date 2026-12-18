import type { Report } from "@/app/_shared/api/types";
import { highlightRows, type Highlight } from "./metrics";
import styles from "./office.module.css";

const MOST_BLOCKS = 12;

function Blocks({ share }: { share: Highlight["share"] }) {
  if (!share || share.total === 0 || share.total > MOST_BLOCKS) return null;
  return (
    <span className={styles.blocks} data-tone={share.tone} aria-hidden="true">
      {Array.from({ length: share.total }, (_, index) => (
        <i key={index} data-filled={index < share.filled} />
      ))}
    </span>
  );
}

export function KeyNumbers({ report }: { report: Report }) {
  return (
    <section className={styles.keySec} aria-labelledby="key-title">
      <h2 id="key-title" className={styles.srOnly}>
        먼저 볼 숫자와 다음에 할 일
      </h2>
      <ul className={styles.keys}>
        {highlightRows(report).map((row) => (
          <li key={row.key} data-testid={`key-${row.key}`}>
            <h3>{row.label}</h3>
            <p className={row.empty ? styles.keyEmpty : styles.keyValue}>{row.value}</p>
            <Blocks share={row.share} />
            {row.detail ? <p className={styles.keyDetail}>{row.detail}</p> : null}
            <p className={styles.keySource}>
              <b>어디서 나왔나요</b>
              {row.source}
            </p>
            <p className={styles.keyWhy}>
              <b>왜 중요한가요</b>
              {row.why}
            </p>
            <p className={styles.keyNext}>
              <b>다음에 할 일</b>
              {row.next}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
