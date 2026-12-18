import { useRef, useState } from "react";
import type { Snapshot } from "@/app/_shared/api/types";
import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import { Button, QrCode, Segmented, useCopy } from "@/app/_shared/ui";
import styles from "./JoinQr.module.css";

type Audience = "guest" | "owner" | "arrival";

const AUDIENCES: readonly { id: Audience; label: string; qrLabel: string }[] = [
  { id: "guest", label: "손님용", qrLabel: "손님용 참여 QR" },
  { id: "owner", label: "사장님용", qrLabel: "사장님용 참여 QR" },
  { id: "arrival", label: "도착용", qrLabel: "도착용 QR" },
];

export const GUEST_FROM = "Y01";

export function guestJoinAddress(spaceId: string, invite: string): string {
  return joinUrl({ path: "/guest", spaceId, invite, params: { from: GUEST_FROM } });
}

export function JoinQr({ snapshot }: { snapshot: Snapshot }) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  const [audience, setAudience] = useState<Audience>("guest");
  const [shopId, setShopId] = useState(snapshot.shops[0]?.id ?? "");
  const { notice, copy, clear } = useCopy();
  const addressRef = useRef<HTMLParagraphElement>(null);

  if (!spaceId || !invite) return null;

  const arrivalCode = snapshot.arrival_codes[shopId];
  const address =
    audience === "guest"
      ? guestJoinAddress(spaceId, invite)
      : audience === "owner"
        ? joinUrl({ path: "/owner", spaceId, invite })
        : arrivalCode
          ? joinUrl({ path: `/v/${arrivalCode}`, spaceId, invite })
          : "";
  const current = AUDIENCES.find((entry) => entry.id === audience) ?? AUDIENCES[0];

  const openAsScanned = () => {
    const url = new URL(address);
    window.open(`${url.pathname}${url.search}`, "_blank");
  };
  const choose = (next: Audience) => {
    setAudience(next);
    clear();
  };

  return (
    <section className={styles.join}>
      <h3 className={styles.heading}>참여 QR</h3>
      <div role="tablist" aria-label="누가 쓸 QR인가요" className={styles.tabs}>
        {AUDIENCES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={entry.id === audience}
            className={styles.tab}
            onClick={() => choose(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={current.label} className={styles.panel}>
        {audience === "arrival" ? (
          <div className={styles.picker}>
            <Segmented
              label="가게 고르기"
              name="arrival-shop"
              options={snapshot.shops.map((shop) => ({ value: shop.id, label: shop.name }))}
              value={shopId}
              onChange={(next) => {
                setShopId(next);
                clear();
              }}
            />
          </div>
        ) : null}
        {address ? (
          <div className={styles.qr}>
            <QrCode value={address} label={current.qrLabel} />
          </div>
        ) : null}
        <div className={styles.details}>
          <p ref={addressRef} className={styles.address} data-testid="join-address">
            {address}
          </p>
          <Button onClick={() => void copy(address, addressRef.current)}>주소 복사</Button>
          <p role="status" className={styles.copied}>
            {notice}
          </p>
          {audience === "arrival" ? (
            <Button onClick={openAsScanned}>도착 QR 찍은 것처럼 열기</Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
