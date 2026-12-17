import { FROM, TO } from "./record";
import { PIC } from "./icons";

export const hm = (t) => (t >= 1440 ? "자정" : `${Math.floor(t / 60) - 12}시${t % 60 ? ` ${t % 60}분` : ""}`);

export const x = (t) => ((t - FROM) / (TO - FROM)) * 100 + "%";

export const pic = (f) => `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${PIC[f]}</svg>`;

export const bl = (n, c = "") =>
  n ? `<span class="bl ${c}" aria-hidden="true">${"<i></i>".repeat(n)}</span>` : "";

export const MARK =
  '<svg viewBox="0 0 52 52" fill="none" aria-hidden="true"><path d="M12 4h28a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H24l-11 8v-8h-1a8 8 0 0 1-8-8V12a8 8 0 0 1 8-8Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M16 16h7v13h-7zM29 16h7v13h-7z" fill="currentColor"/></svg>';

export const FAKE = '<span class="tag">가상</span>';

export const REAL = '<span class="tag real">공공데이터</span>';
