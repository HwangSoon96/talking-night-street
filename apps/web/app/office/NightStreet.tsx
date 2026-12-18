import type { Report } from "@/app/_shared/api/types";
import { metricRows } from "./metrics";
import { weekdayOf } from "./night";
import styles from "./office.module.css";
import { Tag } from "./Tag";

function SubwayBars({ weekday, ratio }: { weekday: string; ratio: number }) {
  const longest = Math.max(1, ratio);
  const bars = [
    { key: "usual", label: "하루 평균", value: 1, text: "1배" },
    { key: "night", label: `${weekday}요일`, value: ratio, text: `${ratio}배` },
  ];
  return (
    <dl className={styles.bars}>
      {bars.map((bar) => (
        <div key={bar.key} data-bar={bar.key}>
          <dt>{bar.label}</dt>
          <dd>
            <i style={{ width: `${(bar.value / longest) * 100}%` }} aria-hidden="true" />
            <b>{bar.text}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function NightStreet({ report, night }: { report: Report; night: string }) {
  const crowd = metricRows(report).find((row) => row.key === "crowd");
  const ratio = report.night_crowd_summary?.subway_ratio ?? null;
  const weekday = weekdayOf(night);
  if (!crowd) return null;
  return (
    <section className={styles.sec} aria-labelledby="street-title">
      <h2 id="street-title">그 밤의 거리</h2>
      <p>손님 수는 거리가 얼마나 붐볐는지에 따라서도 달라져요. 다른 밤과 견줄 때 함께 봐요.</p>
      <div className={styles.two}>
        <div className={styles.fact}>
          <h3>야장 혼잡</h3>
          <p className={crowd.empty ? styles.na : styles.big}>{crowd.value}</p>
          <p className={styles.sub}>{crowd.next}</p>
        </div>
        <div className={styles.fact}>
          <h3>
            {weekday}요일 밤 화양동 지하철 승차 <Tag />
          </h3>
          {ratio === null ? (
            <p className={styles.na}>자료 없음</p>
          ) : (
            <SubwayBars weekday={weekday} ratio={ratio} />
          )}
          <p className={styles.sub}>
            밤 9시부터 자정까지, 최근 8주 평균이에요. 그날 하루만 센 값이 아니에요.
          </p>
        </div>
      </div>
    </section>
  );
}
