import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import { QrCode, SHOP_NAMES, skyVars } from "@/app/_shared/ui";
import { GUEST_FROM } from "./JoinQr";
import { ALTERNATIVE_SHOP, ARRIVAL_PATH } from "./scenes";
import styles from "./CounterQr.module.css";

export function CounterQr({ onScan }: { onScan: () => void }) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  if (!spaceId || !invite) return null;

  const shopName = SHOP_NAMES[ALTERNATIVE_SHOP].name;
  const address = joinUrl({
    path: ARRIVAL_PATH,
    spaceId,
    invite,
    params: { from: GUEST_FROM },
  });
  return (
    <section
      className={styles.screen}
      style={skyVars("night", "sun")}
      aria-label={`${shopName} 도착`}
    >
      <p className={styles.lead}>
        {shopName}에
        <br />
        도착했어요
      </p>
      <div className={styles.scan}>
        <QrCode
          value={address}
          label={`${shopName} 도착 QR`}
          scanLabel={`${shopName} 도착 QR 누르기`}
          onScan={onScan}
        />
      </div>
      <p className={styles.more}>QR을 눌러 도착을 알려 주세요</p>
      <p className={styles.small}>예약이나 결제가 아니에요</p>
    </section>
  );
}
