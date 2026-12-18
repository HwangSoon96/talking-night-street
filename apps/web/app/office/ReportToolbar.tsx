"use client";

import { useReportArchive } from "@/app/_shared/api/queries";
import type { FinishedNight } from "@/app/_shared/api/types";
import { isSameReport, pastReportParser, reportLabel } from "./night";
import styles from "./office.module.css";

const CURRENT = "";

function withSelected(items: FinishedNight[], selected: FinishedNight | null): FinishedNight[] {
  if (!selected || items.some((item) => isSameReport(item, selected))) return items;
  return [selected, ...items];
}

export function ReportToolbar({
  selected,
  onSelect,
  printable,
}: {
  selected: FinishedNight | null;
  onSelect: (past: FinishedNight | null) => void;
  printable: boolean;
}) {
  const archive = useReportArchive();
  const past = archive.data?.data.items.filter((item) => item.epoch !== archive.data.epoch) ?? [];
  const options = withSelected(past, selected);

  let note = "PDF는 인쇄 창의 대상에서 “PDF로 저장”을 고르면 만들어져요.";
  if (archive.isError && !archive.data) note = "지난 보고서 목록을 불러오지 못했어요";
  else if (archive.data && options.length === 0)
    note = "아직 지난 보고서가 없어요. 밤을 끝내고 처음부터 다시 하면 여기에 남아요.";

  return (
    <div className={`${styles.toolbar} ${styles.noprint}`}>
      <label>
        <span>보고서 고르기</span>
        <select
          value={selected ? pastReportParser.serialize(selected) : CURRENT}
          onChange={(event) => onSelect(pastReportParser.parse(event.target.value))}
        >
          <option value={CURRENT}>지금 회차</option>
          {options.map((item) => {
            const value = pastReportParser.serialize(item);
            return (
              <option key={value} value={value}>
                {reportLabel(item)}
              </option>
            );
          })}
        </select>
      </label>
      <button
        type="button"
        className={`${styles.bt} ${styles.main}`}
        disabled={!printable}
        onClick={() => window.print()}
      >
        PDF로 저장
      </button>
      <p className={styles.sub}>{note}</p>
    </div>
  );
}
