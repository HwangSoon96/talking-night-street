"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { AlleySays, PhoneScreen, SpeakPill } from "@/app/_shared/ui";
import styles from "./ArrivalScreen.module.css";

const FIXED_EVENING = "2026-12-18T21:00:00+09:00";

const subscribeNothing = () => () => undefined;

function currentMinute(): string {
  return `${new Date().toISOString().slice(0, 16)}:00Z`;
}

export function UnknownCode() {
  const now = useSyncExternalStore(subscribeNothing, currentMinute, () => FIXED_EVENING);
  return (
    <PhoneScreen
      time="night"
      weather="sun"
      now={now}
      label="도착 확인"
      actions={<SpeakPill resetKey="unknown" />}
    >
      <AlleySays
        mark
        title="이 QR은 우리 골목 것이 아니에요"
        sub="가게 계산대에 있는 QR을 다시 찍어 주세요."
      />
      <Link className={styles.more} href="/guest">
        골목 다른 집 보기
      </Link>
    </PhoneScreen>
  );
}
