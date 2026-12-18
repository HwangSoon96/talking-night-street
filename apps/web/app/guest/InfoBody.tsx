import { AlleySays, GlassCard, ShopLane, SHOP_NAMES } from "@/app/_shared/ui";
import type { InfoCopy } from "./copy";
import styles from "./guest.module.css";

const LANE_ORDER = ["N", "H", "C", "S"];

const DARK_LANE = LANE_ORDER.filter((id) => SHOP_NAMES[id]).map((id) => ({
  id,
  name: SHOP_NAMES[id].name,
  kind: SHOP_NAMES[id].kind,
  lit: false,
}));

export function InfoBody({ copy, showLane = false }: { copy: InfoCopy; showLane?: boolean }) {
  return (
    <>
      <AlleySays mark title={copy.title} sub={copy.sub} focusOnChange />
      <GlassCard>
        <p className={styles.cardTitle}>{copy.cardTitle}</p>
        <p>{copy.cardBody}</p>
      </GlassCard>
      {showLane ? <ShopLane shops={DARK_LANE} /> : null}
    </>
  );
}
