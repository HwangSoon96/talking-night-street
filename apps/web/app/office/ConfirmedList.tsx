import { clockLabel, kindLabel, SHOP_NAMES } from "@/app/_shared/ui";
import type { Report } from "@/app/_shared/api/types";
import { isNotTogether } from "./headline";
import styles from "./office.module.css";

function lastOrderOf(report: Report, shopId: string): string | null {
  const shop = report.timeline?.shops.find((row) => row.id === shopId);
  return shop ? `마지막 주문 ${clockLabel(shop.last_order)}` : null;
}

export function ConfirmedList({ report }: { report: Report }) {
  if (report.confirmed_shops.length === 0)
    return (
      <section className={styles.sec} aria-labelledby="confirmed-title">
        <h2 id="confirmed-title">함께 열기로 한 가게</h2>
        <p>
          {isNotTogether(report)
            ? "조건이 맞는 가게가 모자라 함께 여는 가게가 없어요."
            : "아직 확정된 가게가 없어요. 조건이 맞으면 수요일 밤 9시에 정해져요."}
        </p>
      </section>
    );
  return (
    <section className={styles.sec} aria-labelledby="confirmed-title">
      <h2 id="confirmed-title">함께 열기로 한 가게</h2>
      <ul className={styles.roster} aria-label="확정 명단">
        {report.confirmed_shops.map((shop) => {
          const lastOrder = lastOrderOf(report, shop.id);
          const kind = SHOP_NAMES[shop.id]?.kind;
          return (
            <li key={shop.id}>
              <b>{shop.name}</b>
              <small>{[kind ? kindLabel(kind) : null, lastOrder].filter(Boolean).join(", ")}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
