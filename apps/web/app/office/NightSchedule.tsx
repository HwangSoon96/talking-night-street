import { clockLabel, lastOrderLabel, SHOP_NAMES } from "@/app/_shared/ui";
import type { Report, Timeline } from "@/app/_shared/api/types";
import { Fold } from "./Fold";
import { NIGHT_LABEL } from "./night";
import styles from "./office.module.css";
import { shopOpenWindows, windowIndex } from "./stair";
import { Tag } from "./Tag";

const AXIS = ["10시", "10시 반", "11시", "11시 반", "자정"];
const WINDOWS_PER_HALF_HOUR = 3;

function nameOf(report: Report, shopId: string): string {
  return (
    report.confirmed_shops.find((shop) => shop.id === shopId)?.name ??
    SHOP_NAMES[shopId]?.name ??
    "가게"
  );
}

function spansText(shop: Timeline["shops"][number]): string {
  if (shop.open_spans.length === 0) return "열지 않았어요";
  return shop.open_spans
    .map(
      (span) =>
        `${clockLabel(span.from)}부터 ${span.to === null ? "지금까지" : `${clockLabel(span.to)}까지`}`,
    )
    .join(", ");
}

function ScheduleRow({
  report,
  timeline,
  shopId,
}: {
  report: Report;
  timeline: Timeline;
  shopId: string;
}) {
  const shop = timeline.shops.find((row) => row.id === shopId);
  const windows = shopOpenWindows(timeline).find((row) => row.id === shopId)?.windows ?? [];
  if (!shop) return null;
  const events = timeline.events.filter((event) => event.shop_id === shopId);
  return (
    <li className={styles.lane}>
      <div className={styles.laneName}>
        <b>{nameOf(report, shopId)}</b>
        <small>{lastOrderLabel(shop.last_order)}</small>
      </div>
      <div className={styles.cells} aria-hidden="true">
        {windows.map((on, index) => (
          <i key={index} className={on ? styles.cellOn : styles.cellOff} />
        ))}
      </div>
      {events.map((event) => {
        const index = windowIndex(timeline, event.at);
        if (index === null || (event.type !== "unmet" && event.type !== "alternative_arrive"))
          return null;
        const missed = event.type === "unmet";
        return (
          <span
            key={`${event.type}-${event.at}`}
            className={missed ? styles.dotMiss : styles.dotCame}
            style={{
              left: `calc(var(--lane-name) + (100% - var(--lane-name)) * ${(index + 0.5) / windows.length})`,
            }}
            role="img"
            aria-label={`${clockLabel(event.at)} ${missed ? "놓친 손님" : "이어받은 손님"}`}
          />
        );
      })}
      <p className={styles.srOnly}>{spansText(shop)}</p>
    </li>
  );
}

export function NightSchedule({ report, timeline }: { report: Report; timeline: Timeline }) {
  return (
    <section className={styles.section} aria-labelledby="night-title">
      <h2 id="night-title">
        {NIGHT_LABEL} <Tag kind="fake" />
      </h2>
      <p className={styles.sub}>밤 10시부터 자정까지. 창 하나가 10분이에요.</p>
      <div
        className={styles.scroller}
        role="region"
        aria-label="가게별 주문 시간표 그림"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 가로로 움직이는 영역은 키보드로 닿아야 한다
        tabIndex={0}
      >
        <div className={styles.schedule}>
          <div className={styles.axis} aria-hidden="true">
            {AXIS.map((label, index) => (
              <span
                key={label}
                style={{
                  left: `calc(var(--lane-name) + (100% - var(--lane-name)) * ${(index * WINDOWS_PER_HALF_HOUR) / 12})`,
                }}
              >
                {label}
              </span>
            ))}
          </div>
          <ul>
            {timeline.shops.map((shop) => (
              <ScheduleRow key={shop.id} report={report} timeline={timeline} shopId={shop.id} />
            ))}
          </ul>
        </div>
      </div>
      <ul className={styles.key}>
        <li>
          <i className={styles.keyOn} />
          주문할 수 있던 시간
        </li>
        <li>
          <i className={styles.dotMiss} />
          놓친 손님
        </li>
        <li>
          <i className={styles.dotCame} />
          이어받은 손님
        </li>
      </ul>
      <Fold summary="시간표를 표로 보기">
        <table className={styles.plain} aria-label="가게별 주문 시간표">
          <thead>
            <tr>
              <th>가게</th>
              <th>주문할 수 있던 때</th>
              <th>마지막 주문</th>
            </tr>
          </thead>
          <tbody>
            {timeline.shops.map((shop) => (
              <tr key={shop.id}>
                <th scope="row">{nameOf(report, shop.id)}</th>
                <td>{spansText(shop)}</td>
                <td>{clockLabel(shop.last_order)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </section>
  );
}
