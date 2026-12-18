import type { Phase } from "@/app/_shared/api/types";
import { ABILITIES, LIMITS } from "./abilities";
import styles from "./AskAlley.module.css";

export function AbilityList({ phase }: { phase: Phase }) {
  return (
    <section className={styles.abilities} aria-label="이런 걸 도와드려요">
      <h3>이런 걸 도와드려요</h3>
      <dl>
        {ABILITIES[phase].map(({ title, detail }) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
      <p>{LIMITS}</p>
    </section>
  );
}
