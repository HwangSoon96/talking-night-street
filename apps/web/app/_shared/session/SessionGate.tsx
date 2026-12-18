"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import type { Role } from "@/app/_shared/api/types";
import styles from "./SessionGate.module.css";
import { useRoleSession } from "./useRoleSession";

const subscribeNothing = () => () => undefined;

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

export function SessionGate(props: { role: Role; shopId?: string; children: ReactNode }) {
  const { status, expired, retry } = useRoleSession(props.role, props.shopId);
  const isClient = useIsClient();

  if (!isClient) return <Joining />;

  if (status === "ready") return props.children;

  if (status === "missing") {
    return (
      <section className={styles.gate}>
        <h1 className={styles.title}>시연 시작 화면에서 시작해 주세요</h1>
        <Link className={styles.action} href="/">
          시연 시작 화면으로 가기
        </Link>
      </section>
    );
  }

  if (status === "failed" && expired) {
    return (
      <section className={styles.gate} role="alert">
        <h1 className={styles.title}>QR이 오래됐어요. 시연 화면의 QR을 다시 찍어 주세요</h1>
        <Link className={styles.action} href="/">
          시연 시작 화면으로 가기
        </Link>
      </section>
    );
  }

  if (status === "failed") {
    return (
      <section className={styles.gate} role="alert">
        <h1 className={styles.title}>골목에 들어가지 못했어요</h1>
        <p className={styles.body}>인터넷을 확인하고 다시 시도해 주세요.</p>
        <button className={styles.action} type="button" onClick={retry}>
          다시 시도
        </button>
      </section>
    );
  }

  return <Joining />;
}

function Joining() {
  return (
    <section className={styles.gate} role="status">
      <p className={styles.title}>골목에 들어가고 있어요</p>
    </section>
  );
}
