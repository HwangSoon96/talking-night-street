import { originForOtherDevices } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import { QrCode } from "@/app/_shared/ui";
import { guestJoinAddress } from "./JoinQr";
import styles from "./DoorJoin.module.css";

export function DoorJoin() {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  const intoSpace = Boolean(spaceId && invite);
  const address =
    spaceId && invite ? guestJoinAddress(spaceId, invite) : `${originForOtherDevices()}/`;
  const sameNetwork = Boolean(process.env.NEXT_PUBLIC_LAN_HOST);
  return (
    <aside className={styles.join} aria-label="휴대폰으로 함께 보기">
      <p className={styles.title}>휴대폰으로 함께 보기</p>
      <div className={styles.code}>
        <QrCode value={address} label="휴대폰으로 함께 보기 QR" />
      </div>
      <p>
        {sameNetwork ? "같은 와이파이에서 찍으면" : "휴대폰 카메라로 찍으면"}
        <br />
        {intoSpace ? "손님 화면이 열려요" : "첫 화면이 열려요"}
      </p>
    </aside>
  );
}
