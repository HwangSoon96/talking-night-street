import type { Report } from "@/app/_shared/api/types";
import styles from "./office.module.css";
import { openShopCountAt } from "./stair";

function openNow(report: Report, now: string): string | null {
  if (!report.timeline) return null;
  const limit = Math.min(Date.parse(report.timeline.to), Date.parse(now));
  const count = openShopCountAt(report.timeline, limit, limit);
  return count === null ? null : `${count}곳`;
}

export function LiveNumbers({ report, now }: { report: Report; now: string }) {
  const open = openNow(report, now);
  const items = [
    {
      key: "open",
      term: "주문할 수 있는 가게",
      value: open ?? "자료 없음",
      note: `약속한 가게는 ${report.confirmed_shops.length}곳`,
    },
    {
      key: "miss",
      term: "놓친 손님",
      value: `${report.lost_sessions}건`,
      note: "찾는 음식이 없었어요",
    },
    { key: "route", term: "길 찾기", value: `${report.routes}건`, note: "가게로 길을 찾았어요" },
    { key: "come", term: "도착", value: `${report.arrivals}건`, note: "가게 QR로 확인했어요" },
  ];
  return (
    <dl className={styles.nums}>
      {items.map((item) => (
        <div key={item.key}>
          <dt>{item.term}</dt>
          <dd>
            {item.value}
            <small>{item.note}</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}
