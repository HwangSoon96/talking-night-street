import type { OfficeTab } from "./headline";
import styles from "./office.module.css";

const LABELS: Record<OfficeTab, string> = {
  plan: "수요일, 약속 확정",
  live: "금요일 밤, 영업 중",
  morning: "토요일 아침, 하룻밤",
};

export function Tabs({
  current,
  onSelect,
}: {
  current: OfficeTab;
  onSelect: (tab: OfficeTab) => void;
}) {
  return (
    <div className={`${styles.tabs} ${styles.noprint}`} role="group" aria-label="볼 화면 고르기">
      {(Object.keys(LABELS) as OfficeTab[]).map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={tab === current}
          onClick={() => onSelect(tab)}
        >
          {LABELS[tab]}
        </button>
      ))}
    </div>
  );
}
