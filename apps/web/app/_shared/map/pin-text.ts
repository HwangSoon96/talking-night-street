const GONE_WORDS: Record<string, string> = {
  full: "만석",
  soldout: "재료 소진",
  closed: "영업 끝",
};

export function lastOrderNote(lastOrder: string | undefined): string {
  const match = lastOrder ? /^(\d{1,2}):(\d{2})/.exec(lastOrder) : null;
  if (!match) return "";
  return `${((Number(match[1]) + 11) % 12) + 1}:${match[2]}까지`;
}

export function goneWord(reason: string | undefined): string {
  return (reason && GONE_WORDS[reason]) || "지금 못 가요";
}
