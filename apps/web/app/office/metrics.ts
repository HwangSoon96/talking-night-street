import { kindLabel, wonRangeLabel } from "@/app/_shared/ui";
import type { Report } from "@/app/_shared/api/types";

export const MIN_SHOPS_FOR_SHOP_COUNTS = 3;

export type MetricRow = {
  key: string;
  label: string;
  value: string;
  detail?: string;
  empty: boolean;
  next: string;
};

const BEFORE_OPEN = "아직 열기 전이에요";
const NO_DATA = "자료 없음";

function counted(
  report: Report,
  key: string,
  label: string,
  count: number,
  next: string,
): MetricRow {
  const open = report.phase === "operating" || report.phase === "finished";
  if (!open)
    return { key, label, value: BEFORE_OPEN, empty: true, next: "열기 전에는 할 일이 없어요" };
  return { key, label, value: `${count}건`, empty: false, next };
}

function recruitAdvice(entries: [string, number][]): string {
  const most = Math.max(...entries.map(([, count]) => count));
  const kinds = entries.filter(([, count]) => count === most).map(([kind]) => kindLabel(kind));
  return `다음 밤에는 ${kinds.join(", ")} 가게를 한 곳 더 모아요`;
}

function unmetRow(report: Report): MetricRow {
  const entries = Object.entries(report.unmet).filter(([, count]) => count > 0);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const row = counted(
    report,
    "unmet",
    "못 찾은 손님",
    total,
    total > 0 ? recruitAdvice(entries) : "지금 가게 구성을 그대로 이어 가요",
  );
  if (row.empty) return row;
  const detail = entries.map(([kind, count]) => `${kindLabel(kind)} ${count}건`).join(", ");
  return { ...row, detail: total > 0 ? detail : "업종별로 없었어요" };
}

function alternativeRow(report: Report): MetricRow {
  const label = "이어진 손님";
  if (report.alternative_rate === null)
    return {
      key: "alternative",
      label,
      value: NO_DATA,
      detail: "놓친 손님이 없어 셀 것이 없어요",
      empty: true,
      next: "할 일이 없어요",
    };
  return {
    key: "alternative",
    label,
    value: `${report.lost_sessions}팀 중 ${report.alternative_arrivals}팀`,
    detail: "놓친 손님 가운데 다른 가게에 도착한 손님",
    empty: false,
    next:
      report.alternative_arrivals > 0
        ? "만석이면 다른 집을 권하는 안내를 이어 가요"
        : "QR 안내판을 계산대 옆에 두었는지 물어봐요",
  };
}

function fulfillmentRow(report: Report): MetricRow {
  const label = "약속을 지킨 가게";
  if (report.fulfillment_rate === null)
    return {
      key: "fulfillment",
      label,
      value: NO_DATA,
      detail: "밤이 끝나면 보여요",
      empty: true,
      next: "밤이 끝난 뒤에 다시 열어 봐요",
    };
  const total = report.confirmed_shops.length;
  const kept = Math.round(report.fulfillment_rate * total);
  return {
    key: "fulfillment",
    label,
    value: `${total}곳 중 ${kept}곳`,
    detail: "열기로 하고 실제로 연 가게",
    empty: false,
    next:
      kept < total ? "못 연 가게에 까닭을 물어요" : "약속을 지킨 가게에 다음 밤도 함께할지 물어요",
  };
}

function salesRow(report: Report): MetricRow {
  const label = "골목 매출 합계";
  const total = report.alley_sales_total;
  if (total === null)
    return {
      key: "sales",
      label,
      value: "3곳부터 보여요",
      detail: "매출 구간을 적은 가게가 3곳보다 적어요",
      empty: true,
      next: "매출 구간을 적어 달라고 부탁해요",
    };
  return {
    key: "sales",
    label,
    value: wonRangeLabel(total),
    detail: "매출 구간을 더했어요",
    empty: false,
    next: "가게별 매출은 보여 드리지 않아요. 합계만 이야기해요",
  };
}

function crowdRow(report: Report): MetricRow {
  const label = "그 밤의 혼잡";
  const crowd = report.night_crowd_summary;
  if (crowd === null)
    return {
      key: "crowd",
      label,
      value: NO_DATA,
      detail: "영업이 시작되면 저장돼요",
      empty: true,
      next: "할 일이 없어요",
    };
  const ratio =
    crowd.subway_ratio === null
      ? "승차 자료는 아직 없어요"
      : `이 요일 밤 지하철 승차는 하루 평균의 ${crowd.subway_ratio}배, 최근 8주 기준`;
  return {
    key: "crowd",
    label,
    value: `야장 ${crowd.crowd_level}`,
    detail: ratio,
    empty: false,
    next: "야장이 붐빈 때와 가게가 열려 있던 때를 견줘 봐요",
  };
}

export function metricRows(report: Report): MetricRow[] {
  return [
    counted(
      report,
      "routes",
      "길 찾기",
      report.routes,
      report.routes > 0
        ? "야장 안내 QR은 지금 자리에 그대로 둬요"
        : "야장 안내 QR이 잘 보이는지 확인해요",
    ),
    counted(
      report,
      "arrivals",
      "도착",
      report.arrivals,
      report.arrivals < report.routes
        ? "도착 기록이 없는 길 찾기가 있어요. 가게 QR이 눈에 띄는지 봐요"
        : "가게 QR은 지금 자리에 그대로 둬요",
    ),
    unmetRow(report),
    counted(
      report,
      "unknown",
      "확인 안 됨",
      report.unknown,
      report.unknown > 0 ? "열었는지 확인되지 않은 가게에 확인을 부탁해요" : "할 일이 없어요",
    ),
    alternativeRow(report),
    fulfillmentRow(report),
    salesRow(report),
    crowdRow(report),
  ];
}

export type Highlight = MetricRow & {
  source: string;
  why: string;
  share?: { filled: number; total: number; tone: "kept" | "missed" };
};

const HIGHLIGHTS = ["alternative", "unmet", "fulfillment", "sales"] as const;

const BACKGROUND: Record<(typeof HIGHLIGHTS)[number], { source: string; why: string }> = {
  alternative: {
    source: "가려던 가게가 더 못 받게 된 손님이 다른 가게에서 QR을 찍으면 세요.",
    why: "한 가게가 놓친 손님을 골목이 이어받았는지 알 수 있어요.",
  },
  unmet: {
    source:
      "찾던 음식을 주문할 수 있는 가게가 없을 때 세요. 다른 음식을 먹으러 간 손님도 들어 있어요.",
    why: "손님은 있는데 골목에 모자란 음식이 무엇인지 알 수 있어요.",
  },
  fulfillment: {
    source: "열기로 한 가게 가운데 사장님이 “열었어요”를 누른 가게를 세요.",
    why: "몇 집이 함께 여는지 보고 열기로 한 사장님들이 있어요. 약속이 지켜져야 믿고 또 모일 수 있어요.",
  },
  sales: {
    source: "밤이 끝난 뒤 사장님들이 고른 구간에서 나와요. 정확한 매출이 아니라 어림한 금액이에요.",
    why: "함께 연 밤에 골목이 얼마쯤 팔았는지 다른 밤과 견줄 수 있어요.",
  },
};

function shareOf(report: Report, row: MetricRow): Highlight["share"] {
  if (row.empty) return undefined;
  if (row.key === "alternative")
    return { filled: report.alternative_arrivals, total: report.lost_sessions, tone: "kept" };
  if (row.key === "unmet") {
    const total = Object.values(report.unmet).reduce((sum, count) => sum + count, 0);
    return { filled: total, total, tone: "missed" };
  }
  if (row.key === "fulfillment") {
    const total = report.confirmed_shops.length;
    return { filled: Math.round((report.fulfillment_rate ?? 0) * total), total, tone: "kept" };
  }
  return undefined;
}

export function highlightRows(report: Report): Highlight[] {
  const rows = metricRows(report);
  return HIGHLIGHTS.flatMap((key) =>
    rows
      .filter((row) => row.key === key)
      .map((row) => ({ ...row, ...BACKGROUND[key], share: shareOf(report, row) })),
  );
}

export function countRows(report: Report): MetricRow[] {
  return metricRows(report).filter(
    (row) => row.key !== "crowd" && !HIGHLIGHTS.some((key) => key === row.key),
  );
}

export type ShopArrivalRow = {
  id: string;
  name: string;
  text: string;
  count: number | null;
  reason?: string;
};

export function shopArrivalRows(report: Report): ShopArrivalRow[] {
  const reason = `확정 가게가 ${MIN_SHOPS_FOR_SHOP_COUNTS}곳보다 적어서 가게별 도착은 숨겨요`;
  return report.confirmed_shops.map((shop) => {
    if (report.by_shop === null)
      return { id: shop.id, name: shop.name, text: "숨김", count: null, reason };
    const count = report.by_shop[shop.id] ?? 0;
    return { id: shop.id, name: shop.name, text: `${count}건`, count };
  });
}
