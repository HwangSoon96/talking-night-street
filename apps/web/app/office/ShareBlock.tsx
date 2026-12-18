"use client";

import { useRef } from "react";
import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import { QrCode, useCopy } from "@/app/_shared/ui";
import styles from "./office.module.css";

export function guestUrl(
  shareUrl: string,
  device: { spaceId: string | null; invite: string | null },
): string | null {
  const parsed = new URL(shareUrl, "http://share.local");
  const spaceId = parsed.searchParams.get("space") ?? device.spaceId;
  const invite = parsed.searchParams.get("invite") ?? device.invite;
  if (spaceId === null || invite === null) return null;
  return joinUrl({
    path: parsed.pathname,
    spaceId,
    invite,
    params: Object.fromEntries(parsed.searchParams),
  });
}

export function ShareBlock({ shareUrl }: { shareUrl: string | null }) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  const { notice, copy } = useCopy();
  const address = useRef<HTMLElement>(null);

  const heading = <h2 id="share-title">손님에게 이 링크를 알려 주세요</h2>;
  if (shareUrl === null)
    return (
      <section className={styles.sec} aria-labelledby="share-title">
        {heading}
        <p>수요일 밤 9시에 조건이 맞으면 당일 공유 링크가 생겨요.</p>
      </section>
    );
  const url = guestUrl(shareUrl, { spaceId, invite });
  if (url === null)
    return (
      <section className={styles.sec} aria-labelledby="share-title">
        {heading}
        <p>링크는 공간을 연 기기의 시연 시작 화면에서 만들어져요.</p>
      </section>
    );

  return (
    <section className={styles.sec} aria-labelledby="share-title">
      {heading}
      <p>단체 채팅방, 야장 안내판, 가게 문에 쓸 수 있어요.</p>
      <div className={styles.share}>
        <div className={styles.qr}>
          <QrCode value={url} label="손님 화면 QR" />
        </div>
        <div>
          <h3>그날 밤 손님이 볼 화면</h3>
          <code ref={address} data-testid="share-url" className={styles.address}>
            {url}
          </code>
          <div className={`${styles.acts} ${styles.noprint}`}>
            <button
              type="button"
              className={`${styles.bt} ${styles.main}`}
              onClick={() => void copy(url, address.current)}
            >
              링크 복사하기
            </button>
            <button type="button" className={styles.bt} onClick={() => window.print()}>
              QR 인쇄하기
            </button>
          </div>
          <p role="status" className={styles.copyNotice}>
            {notice}
          </p>
          <p className={styles.sub}>
            가게가 “만석”이나 “닫았어요”를 눌러도 링크는 그대로이고 안의 내용만 바뀌어요.
          </p>
        </div>
      </div>
    </section>
  );
}
