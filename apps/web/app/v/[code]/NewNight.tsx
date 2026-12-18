"use client";

import Link from "next/link";
import { AlleySays, Button, PhoneScreen, skyTimeOf, SpeakPill } from "@/app/_shared/ui";
import styles from "./ArrivalScreen.module.css";

export function NewNight({
  now,
  from,
  onArrive,
}: {
  now: string;
  from: string;
  onArrive: () => void;
}) {
  return (
    <PhoneScreen
      time={skyTimeOf(now)}
      weather="sun"
      now={now}
      label="도착 확인"
      actions={<SpeakPill resetKey="new-night" />}
      dock={
        <Button variant="main" onClick={onArrive}>
          지금 도착했어요
        </Button>
      }
    >
      <AlleySays
        mark
        title="새 밤이 시작됐어요"
        sub="지난 도착은 새 밤에 세지 않아요. 가게에 도착하면 눌러 주세요."
      />
      <Link className={styles.more} href={`/guest?from=${from}`}>
        골목 다른 집 보기
      </Link>
    </PhoneScreen>
  );
}
