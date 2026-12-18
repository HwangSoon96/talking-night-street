import styles from "./OfficeFrame.module.css";

export const OFFICE_HOME = "/office?tab=morning";

export function OfficeFrame({ visit }: { visit: number }) {
  return (
    <section className={styles.column}>
      <h2 className={styles.name}>화양사거리 상인회</h2>
      <iframe key={visit} title="상인회 화면" src={OFFICE_HOME} className={styles.frame} />
    </section>
  );
}
