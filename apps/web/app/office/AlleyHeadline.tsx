import { AlleyIcon } from "@/app/_shared/ui";
import styles from "./office.module.css";

export function AlleyHeadline({ title, sub }: { title: string; sub: string }) {
  return (
    <div className={styles.say} aria-live="polite">
      <AlleyIcon
        key={title}
        speaking={{ delaySeconds: 0.25, words: `${title} ${sub}`.split(/\s+/).length }}
      />
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
