"use client";

import { useMemo, type ReactNode } from "react";
import qrcode from "qrcode-generator";
import styles from "./QrCode.module.css";

const EYE_SIZE = 7;

type Module = { row: number; col: number; wide: boolean };

function modulesOf(value: string): { size: number; modules: Module[] } {
  const code = qrcode(0, "M");
  code.addData(value);
  code.make();
  const size = code.getModuleCount();
  const inEye = (row: number, col: number) =>
    (row < EYE_SIZE && (col < EYE_SIZE || col >= size - EYE_SIZE)) ||
    (row >= size - EYE_SIZE && col < EYE_SIZE);
  const dark = (row: number, col: number) =>
    col < size && code.isDark(row, col) && !inEye(row, col);
  const modules: Module[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (dark(row, col)) modules.push({ row, col, wide: dark(row, col + 1) });
    }
  }
  return { size, modules };
}

function eyePath(x: number, y: number): string {
  return `M${x + 2.2} ${y}h2.6a2.2 2.2 0 012.2 2.2v2.6a2.2 2.2 0 01-2.2 2.2h-2.6a2.2 2.2 0 01-2.2-2.2v-2.6a2.2 2.2 0 012.2-2.2zM${x + 2.2} ${y + 1}a1.2 1.2 0 00-1.2 1.2v2.6a1.2 1.2 0 001.2 1.2h2.6a1.2 1.2 0 001.2-1.2v-2.6a1.2 1.2 0 00-1.2-1.2z`;
}

export function QrCode({
  value,
  label,
  onScan,
  scanLabel,
}: {
  value: string;
  label: string;
  onScan?: () => void;
  scanLabel?: string;
}) {
  const { size, modules } = useMemo(() => modulesOf(value), [value]);
  const eyes = [
    [0, 0],
    [size - EYE_SIZE, 0],
    [0, size - EYE_SIZE],
  ] as const;
  const drawing = (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      fill="#10192B"
      fillRule="evenodd"
      role={onScan ? undefined : "img"}
      aria-label={onScan ? undefined : label}
      aria-hidden={onScan ? true : undefined}
    >
      {modules.map(({ row, col, wide }) => (
        <rect key={`${row}-${col}`} x={col} y={row} width={wide ? 1.5 : 1} height={1} rx={0.34} />
      ))}
      {eyes.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <path d={eyePath(x, y)} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} />
        </g>
      ))}
    </svg>
  );
  return onScan ? (
    <button type="button" className={styles.frame} aria-label={scanLabel ?? label} onClick={onScan}>
      {drawing}
    </button>
  ) : (
    <div className={styles.frame}>{drawing}</div>
  );
}

export function QrBox({ children }: { children: ReactNode }) {
  return <div className={styles.box}>{children}</div>;
}
