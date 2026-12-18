import styles from "./office.module.css";

function Mark() {
  return (
    <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
      <path
        d="M12 4h28a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H24l-11 8v-8h-1a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Z"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M16 16h7v13h-7zM29 16h7v13h-7z" fill="currentColor" />
    </svg>
  );
}

export function AlleyHeadline({ title, sub }: { title: string; sub: string }) {
  return (
    <div className={styles.say} aria-live="polite">
      <Mark />
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
