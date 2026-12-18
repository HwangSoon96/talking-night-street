import { josa } from "@/app/_shared/ui";
import type { Phase, Report } from "@/app/_shared/api/types";

export type OfficeTab = "plan" | "live" | "morning";

export const OFFICE_TABS: OfficeTab[] = ["plan", "live", "morning"];

export function defaultTab(phase: Phase): OfficeTab {
  if (phase === "operating") return "live";
  return phase === "finished" ? "morning" : "plan";
}

type Says = { title: string; sub: string };

function nameOf(report: Report, shopId: string): string {
  return report.confirmed_shops.find((shop) => shop.id === shopId)?.name ?? "가게";
}

function handedOver(report: Report): Says | null {
  const events = report.timeline?.events ?? [];
  const lost = events.find((event) => event.type === "unmet");
  const taken = events.find((event) => event.type === "alternative_arrive");
  if (!lost || !taken) return null;
  const minutes = Math.round((Date.parse(taken.at) - Date.parse(lost.at)) / 60_000);
  return {
    title: `${josa(nameOf(report, lost.shop_id), "이", "가")} 놓친 손님을 ${josa(nameOf(report, taken.shop_id), "이", "가")} 이어받았어요`,
    sub: `그 손님은 ${minutes}분 뒤 ${nameOf(report, taken.shop_id)}에 도착했어요. 도착은 가게 QR로 확인했고, 결제했는지는 몰라요.`,
  };
}

function fromTotals(report: Report): Says {
  const lost = Object.values(report.unmet).reduce((sum, count) => sum + count, 0);
  if (report.alternative_arrivals > 0)
    return {
      title: `놓친 손님 ${report.alternative_arrivals}팀이 다른 가게에 도착했어요`,
      sub: "도착은 가게 QR로 확인했고, 결제했는지는 몰라요.",
    };
  if (lost > 0)
    return {
      title: `놓친 손님이 ${lost}팀 있었어요`,
      sub: "그 손님이 다른 집에 도착한 기록은 없어요.",
    };
  if (report.arrivals > 0)
    return {
      title: `손님 ${report.arrivals}팀이 도착했어요`,
      sub: "놓친 손님은 없었어요.",
    };
  return {
    title: "도착한 손님이 없었어요",
    sub: "길을 찾은 손님이 있어도 가게 QR을 찍은 손님은 0팀이에요.",
  };
}

export function alleySays(report: Report): Says {
  const shops = report.confirmed_shops.length;
  if (report.phase === "collecting")
    return {
      title: "아직 함께 열 가게를 모으고 있어요",
      sub: "조건이 맞으면 수요일 밤 9시에 알려 드려요.",
    };
  if (report.phase === "confirmed")
    return {
      title: `${shops}곳이 함께 열기로 했어요`,
      sub: "수요일 밤 9시에 조건이 모두 맞았어요. 이제 손님에게 알릴 차례예요.",
    };
  const carried = handedOver(report);
  if (carried) return carried;
  if (report.phase === "operating" && report.arrivals === 0 && report.routes === 0)
    return {
      title: `지금 ${shops}곳이 함께 열고 있어요`,
      sub: "손님이 길을 찾으면 여기에 쌓여요.",
    };
  return fromTotals(report);
}
