import { AlleySays, GlassCard } from "@/app/_shared/ui";
import type { InfoCopy } from "./copy";
import styles from "./guest.module.css";

export function InfoBody({ copy }: { copy: InfoCopy }) {
  return (
    <>
      <AlleySays mark title={copy.title} sub={copy.sub} focusOnChange />
      <GlassCard>
        <p className={styles.cardTitle}>{copy.cardTitle}</p>
        <p>{copy.cardBody}</p>
      </GlassCard>
    </>
  );
}
