"use client";

import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import styles from "./office.module.css";

export function Fold({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    const openBeforeCapture = () => flushSync(() => setPrinting(true));
    const restore = () => setPrinting(false);
    window.addEventListener("beforeprint", openBeforeCapture);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", openBeforeCapture);
      window.removeEventListener("afterprint", restore);
    };
  }, []);

  return (
    <details
      className={styles.fold}
      open={open || printing}
      onToggle={(event) => {
        if (!printing) setOpen(event.currentTarget.open);
      }}
    >
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
