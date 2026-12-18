import type { Snapshot } from "@/app/_shared/api/types";
import { SHOP_STATE_WORDS } from "./phase";
import styles from "./Operations.module.css";

export function ShopStatus({ snapshot }: { snapshot: Snapshot }) {
  const confirmed = snapshot.shops.filter((shop) => snapshot.confirmed_ids.includes(shop.id));
  if (confirmed.length === 0) {
    return <p className={styles.quiet}>아직 확정된 가게가 없어요</p>;
  }
  return (
    <section>
      <h2 className={styles.heading}>함께 여는 가게</h2>
      <ul className={styles.shops} aria-label="가게별 상태">
        {confirmed.map((shop) => (
          <li key={shop.id}>
            <strong>{shop.name}</strong>
            <span>{SHOP_STATE_WORDS[shop.state]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
