import type { Phase } from "@/app/_shared/api/types";
import { ABILITIES, LIMITS } from "@/app/_shared/ask/abilities";
import { GlassCard } from "@/app/_shared/ui";
import styles from "./AskCard.module.css";

export function AskCard({ phase, onAsk }: { phase: Phase; onAsk: (question: string) => void }) {
  return (
    <section aria-label="골목에게 물어보세요">
      <GlassCard>
        <h2 className={styles.title}>골목에게 물어보세요</h2>
        <p>눌러서 바로 묻거나, 위의 “묻기”에서 편하게 말씀하세요.</p>
        <ul className={styles.list}>
          {ABILITIES[phase].map(({ title, question }) => (
            <li key={title}>
              <button type="button" className={styles.row} onClick={() => onAsk(question)}>
                <span className={styles.kind}>{title}</span>
                <span className={styles.question}>{question}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.limits}>{LIMITS}</p>
      </GlassCard>
    </section>
  );
}
