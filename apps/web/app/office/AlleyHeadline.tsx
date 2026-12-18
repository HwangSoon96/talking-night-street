import { Icon } from "@/app/_shared/ui";
import styles from "./office.module.css";

export function AlleyHeadline({ title, sub }: { title: string; sub: string }) {
  return (
    <div className={styles.say} aria-live="polite">
      <Icon name="듣기" />
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
