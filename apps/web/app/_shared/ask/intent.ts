export type PledgeSuggestion = { need?: number; staff?: number };

const NEED_RANGE = { min: 2, max: 4 };
const STAFF_RANGE = { min: 0, max: 3 };

function inRange(value: unknown, range: { min: number; max: number }): value is number {
  return (
    Number.isInteger(value) && (value as number) >= range.min && (value as number) <= range.max
  );
}

export function parsePledgeIntent(raw: unknown): PledgeSuggestion | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const suggestion: PledgeSuggestion = {};
  if (inRange(record.need, NEED_RANGE)) suggestion.need = record.need;
  if (inRange(record.staff, STAFF_RANGE)) suggestion.staff = record.staff;
  return suggestion.need === undefined && suggestion.staff === undefined ? null : suggestion;
}
