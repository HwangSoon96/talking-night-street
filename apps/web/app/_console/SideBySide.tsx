import { useSession } from "@/app/_shared/session/store";
import { QrCode } from "@/app/_shared/ui";
import { GUEST_FROM, guestJoinAddress } from "./JoinQr";
import styles from "./SideBySide.module.css";

const OWNER_SRC = "/owner";
const GUEST_SRC = `/guest?from=${GUEST_FROM}`;

export function SideBySide() {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  return (
    <section className={styles.side}>
      <h3 className={styles.heading}>사장님과 손님, 한 번에 보기</h3>
      <div className={styles.row}>
        <figure className={styles.phone}>
          <iframe title="사장님 화면" src={OWNER_SRC} className={styles.frame} />
          <figcaption>사장님</figcaption>
        </figure>
        {spaceId && invite ? (
          <div className={styles.qr}>
            <p>
              2차 가실 곳,
              <br />
              찍으면 나와요
            </p>
            <QrCode value={guestJoinAddress(spaceId, invite)} label="야장 안내 QR 손님 화면" />
          </div>
        ) : null}
        <figure className={styles.phone}>
          <iframe title="손님 화면" src={GUEST_SRC} className={styles.frame} />
          <figcaption>손님</figcaption>
        </figure>
      </div>
    </section>
  );
}
