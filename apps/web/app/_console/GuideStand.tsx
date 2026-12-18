import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import { QrCode, SHOP_NAMES, skyVars } from "@/app/_shared/ui";
import { GUEST_FROM, guestJoinAddress } from "./JoinQr";
import { ALTERNATIVE_SHOP, ARRIVAL_PATH, guestAddress } from "./scenes";
import styles from "./GuideStand.module.css";

export function GuideStand({
  arriving,
  inviting,
  phoneOff,
  onScan,
}: {
  arriving: boolean;
  inviting: boolean;
  phoneOff: boolean;
  onScan: (address: string) => void;
}) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  if (!spaceId || !invite) return <div />;

  const shopName = SHOP_NAMES[ALTERNATIVE_SHOP].name;
  const address = arriving
    ? joinUrl({
        path: ARRIVAL_PATH,
        spaceId,
        invite,
        params: { from: GUEST_FROM },
      })
    : guestJoinAddress(spaceId, invite);
  return (
    <section className={styles.column}>
      <h2 className={styles.name}>{arriving ? `${shopName} 계산대 QR` : "야장 식당의 안내 QR"}</h2>
      <div className={styles.stand} style={skyVars("night", "sun")}>
        <p className={styles.lead}>
          {arriving ? (
            <>
              잘 오셨어요,
              <br />
              찍고 혜택 받으세요
            </>
          ) : (
            <>
              2차 가실 곳,
              <br />
              찍으면 나와요
            </>
          )}
        </p>
        <button
          type="button"
          className={`${styles.scan} ${inviting ? styles.inviting : ""}`}
          data-beam="stand"
          disabled={phoneOff}
          aria-label="QR을 찍은 것처럼 손님 화면 열기"
          onClick={() => onScan(guestAddress(arriving ? "arrive" : "hello"))}
        >
          <QrCode value={address} label={arriving ? `${shopName} 도착 QR` : "야장 안내 QR"} />
        </button>
        <p className={styles.more}>
          {arriving ? (
            "찍은 화면을 사장님께 보여 주세요."
          ) : (
            <>
              지금 주문할 수 있는
              <br />옆 골목 집을 보여 드려요.
            </>
          )}
        </p>
        <p className={styles.small}>앱을 깔지 않아도 돼요</p>
      </div>
      <div className={styles.foot} aria-hidden="true" />
    </section>
  );
}
