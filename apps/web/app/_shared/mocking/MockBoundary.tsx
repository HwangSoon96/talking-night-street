"use client";

import { useEffect, useState, type ReactNode } from "react";
import { API_MODE } from "@/app/_shared/api/client";
import styles from "./MockBoundary.module.css";

let workerStart: Promise<void> | undefined;

function startWorker(): Promise<void> {
  workerStart ??= import("#mock-worker")
    .then(({ worker }) => worker.start({ onUnhandledFrame: "bypass" }))
    .then(() => undefined)
    .catch((error: unknown) => {
      workerStart = undefined;
      throw error;
    });
  return workerStart;
}

type Phase = "starting" | "ready" | "failed";

export function MockBoundary({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(API_MODE === "mock" ? "starting" : "ready");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (API_MODE !== "mock") return;
    let cancelled = false;
    startWorker().then(
      () => !cancelled && setPhase("ready"),
      () => !cancelled && setPhase("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (phase === "ready") return children;

  if (phase === "failed") {
    return (
      <section className={styles.boundary} role="alert">
        <p className={styles.message}>
          시연용 자료를 준비하지 못했어요. 인터넷이 없어도 다시 시도하면 돼요.
        </p>
        <button
          className={styles.retry}
          type="button"
          onClick={() => {
            setPhase("starting");
            setAttempt((count) => count + 1);
          }}
        >
          다시 시도
        </button>
      </section>
    );
  }

  return (
    <section className={styles.boundary} role="status">
      <p className={styles.message}>골목을 준비하고 있어요</p>
    </section>
  );
}
