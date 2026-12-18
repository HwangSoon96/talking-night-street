import styles from "./office.module.css";

export function Tag({ kind }: { kind: "fake" | "public" }) {
  return (
    <span className={kind === "public" ? `${styles.tag} ${styles.real}` : styles.tag}>
      {kind === "public" ? "공공데이터" : "가상"}
    </span>
  );
}
