import type { CSSProperties } from "react";
import type { Handoff } from "./useHandoff";
import styles from "./HandoffStream.module.css";

const PACKETS = [0, 1, 2, 3];

export function HandoffStream({ handoff }: { handoff: Handoff }) {
  const { left, top, width, denied } = handoff;
  return (
    <div
      className={styles.gap}
      data-denied={denied ? "true" : undefined}
      style={{ left, top, width, "--gap": `${width}px` } as CSSProperties}
      aria-hidden="true"
    >
      <i className={styles.wire} />
      {PACKETS.map((order) => (
        <i key={order} className={styles.packet} style={{ "--order": order } as CSSProperties} />
      ))}
    </div>
  );
}
