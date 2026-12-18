"use client";

import qrcode from "qrcode-generator";
import styles from "./QrCode.module.css";

const EYE_SIZE = 7;

function eyeCorner(x: number, y: number): string {
  return `M${x + 2.2} ${y}h2.6a2.2 2.2 0 012.2 2.2v2.6a2.2 2.2 0 01-2.2 2.2h-2.6a2.2 2.2 0 01-2.2-2.2v-2.6a2.2 2.2 0 012.2-2.2zM${x + 2.2} ${y + 1}a1.2 1.2 0 00-1.2 1.2v2.6a1.2 1.2 0 001.2 1.2h2.6a1.2 1.2 0 001.2-1.2v-2.6a1.2 1.2 0 00-1.2-1.2zM${x + 2} ${y + 2}h3v3h-3z`;
}

function modulesPath(value: string): { size: number; d: string } {
  const code = qrcode(0, "M");
  code.addData(value);
  code.make();
  const size = code.getModuleCount();
  const inEye = (row: number, col: number) =>
    (row < EYE_SIZE && (col < EYE_SIZE || col >= size - EYE_SIZE)) ||
    (row >= size - EYE_SIZE && col < EYE_SIZE);
  const dark = (row: number, col: number) =>
    col < size && code.isDark(row, col) && !inEye(row, col);
  let d = "";
  for (let row = 0; row < size; row++) {
    let col = 0;
    while (col < size) {
      if (!dark(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (dark(row, col)) col++;
      d += `M${start} ${row}h${col - start}v1h-${col - start}z`;
    }
  }
  d += eyeCorner(0, 0) + eyeCorner(size - EYE_SIZE, 0) + eyeCorner(0, size - EYE_SIZE);
  return { size, d };
}

export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, d } = modulesPath(value);
  return (
    <div className={styles.frame}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        fill="#10192B"
        fillRule="evenodd"
        role="img"
        aria-label={label}
      >
        <path d={d} />
      </svg>
    </div>
  );
}
