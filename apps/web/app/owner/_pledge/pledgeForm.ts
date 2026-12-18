import type { Owner, Pledge } from "@/app/_shared/api/types";
import type { PledgeInput } from "@/app/_shared/api/mutations";

export const PERK_LIMIT = 20;
export const NEED_RANGE = { min: 2, max: 4 } as const;
export const LAST_ORDERS = ["23:00", "23:30", "23:40"] as const;
export const CLOSE_HOURS = ["21", "22", "23"] as const;
export const STAFF_COUNTS = ["0", "1", "2", "3"] as const;
export const FIVE_PREMIUM_BP = 5000;

export type PerkKind = "none" | "drink" | "egg" | "custom";

const PERK_TEXT: Record<Exclude<PerkKind, "none" | "custom">, string> = {
  drink: "음료 1잔",
  egg: "계란찜 1개",
};

export type PledgeFormValues = {
  need: number;
  lastOrder: string;
  staff: number;
  close: string;
  wage: string;
  foodPercent: string;
  five: "0" | "1";
  ticket: string;
  perkKind: PerkKind;
  perkText: string;
};

export function percentToBp(percent: string): number {
  return Math.round(Number(percent) * 100);
}

export function bpToPercent(bp: number): string {
  return String(bp / 100);
}

function perkKindOf(perk: string | null | undefined): { kind: PerkKind; text: string } {
  if (!perk) return { kind: "none", text: "" };
  if (perk === PERK_TEXT.drink) return { kind: "drink", text: "" };
  if (perk === PERK_TEXT.egg) return { kind: "egg", text: "" };
  return { kind: "custom", text: perk };
}

export function perkOf(values: Pick<PledgeFormValues, "perkKind" | "perkText">): string | null {
  if (values.perkKind === "none") return null;
  if (values.perkKind === "custom") return values.perkText.trim() || null;
  return PERK_TEXT[values.perkKind];
}

function valuesFromPledge(pledge: Pledge): PledgeFormValues {
  const perk = perkKindOf(pledge.perk);
  return {
    need: pledge.need,
    lastOrder: pledge.last_order,
    staff: pledge.cost.staff,
    close: String(Number(pledge.cost.close.split(":")[0])),
    wage: String(pledge.cost.wage),
    foodPercent: bpToPercent(pledge.cost.food_bp),
    five: pledge.cost.premium_bp > 0 ? "1" : "0",
    ticket: pledge.cost.ticket === null ? "" : String(pledge.cost.ticket),
    perkKind: perk.kind,
    perkText: perk.text,
  };
}

export function defaultValues(owner: Owner): PledgeFormValues {
  if (owner.pledge) return valuesFromPledge(owner.pledge);
  return valuesFromPledge({
    need: owner.shop.need,
    last_order: owner.shop.last_order,
    cost: owner.cost,
    perk: owner.shop.perk,
    expected_version: 0,
  });
}

export function toPledgeInput(values: PledgeFormValues): PledgeInput {
  return {
    need: values.need,
    last_order: values.lastOrder,
    cost: {
      close: `${values.close.padStart(2, "0")}:00`,
      staff: values.staff,
      wage: Number(values.wage),
      premium_bp: values.five === "1" ? FIVE_PREMIUM_BP : 0,
      food_bp: percentToBp(values.foodPercent),
      ticket: values.ticket.trim() === "" ? null : Number(values.ticket),
    },
    perk: perkOf(values),
  };
}

type Range = { label: string; min: number; max: number };

export function validateWholeNumber(raw: string, range: Range): true | string {
  const text = raw.trim();
  if (text === "") return `${range.label}을 적어 주세요`;
  if (!/^\d+$/.test(text)) return `${range.label}은 숫자만 적어 주세요`;
  const value = Number(text);
  if (value < range.min || value > range.max)
    return `${range.label}은 ${range.min.toLocaleString("ko-KR")}에서 ${range.max.toLocaleString("ko-KR")} 사이로 적어 주세요`;
  return true;
}

export function validatePercent(raw: string): true | string {
  const text = raw.trim();
  if (text === "") return "재료비를 적어 주세요";
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text)) return "재료비는 숫자로 적어 주세요 (예: 40.7)";
  const value = Number(text);
  if (value < 0 || value > 90) return "재료비는 0에서 90 사이로 적어 주세요";
  return true;
}

export function validateOptionalWholeNumber(raw: string, range: Range): true | string {
  return raw.trim() === "" ? true : validateWholeNumber(raw, range);
}

export function validatePerk(
  values: Pick<PledgeFormValues, "perkKind" | "perkText">,
): true | string {
  if (values.perkKind !== "custom") return true;
  const text = values.perkText.trim();
  if (text === "") return "혜택을 적어 주세요";
  if (text.length > PERK_LIMIT) return `혜택은 ${PERK_LIMIT}자까지 적을 수 있어요`;
  return true;
}
