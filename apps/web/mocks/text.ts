import { withCommas } from "./clock";

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const FINAL_CONSONANT_CYCLE = 28;

function hasFinalConsonant(word: string): boolean {
  const code = word.charCodeAt(word.length - 1);
  if (code < HANGUL_START || code > HANGUL_END) return false;
  return (code - HANGUL_START) % FINAL_CONSONANT_CYCLE !== 0;
}

export function eulReul(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "을" : "를"}`;
}

export function eunNeun(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "은" : "는"}`;
}

export function iGa(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "이" : "가"}`;
}

export function won(amount: number): string {
  return `${withCommas(amount)}원`;
}

export function copula(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "이에요" : "예요"}`;
}
