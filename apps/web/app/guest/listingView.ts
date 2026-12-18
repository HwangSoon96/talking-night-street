import type { Item, Reply, SearchResult } from "@/app/_shared/api/types";
import { josa, kindLabel } from "@/app/_shared/ui";
import { countWord, isNearAlley, kindWord, wantedText } from "./copy";

export type Listing =
  | { source: "all" }
  | { source: "kind"; kind: string; result: SearchResult }
  | { source: "wish"; text: string; reply: Reply }
  | {
      source: "alternative";
      items: Item[];
      walkMin: number;
      label: string;
      closed: ClosedShop | null;
    };

export type ClosedShop = { kind: string; name: string; status: string };

export type WishChip = { key: string; label: string; kind: "tag" | "rejected"; value: string };

export type ListingView = {
  me: string | null;
  title: string;
  sub: string | null;
  chips: WishChip[];
  hits: Item[];
  restHeading: string | null;
  rest: Item[];
  footnote: string | null;
  closed: ClosedShop | null;
  focusId?: string | null;
  insteadId?: string | null;
};

const REST_HEADING = "다른 집도 열려 있어요";
const SHOW_ALL_HINT = "“아무거나”를 누르면 열려 있는 집을 모두 볼 수 있어요.";

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}

export function intentOf(reply: Reply): { tags: string[]; rejectedKinds: string[] } {
  return {
    tags: strings(reply.extracted_intent.preferred_tags),
    rejectedKinds: strings(reply.extracted_intent.rejected_kinds),
  };
}

export function chipsOf(reply: Reply): WishChip[] {
  const { tags, rejectedKinds } = intentOf(reply);
  return [
    ...tags.map((tag) => ({ key: `tag:${tag}`, label: tag, kind: "tag" as const, value: tag })),
    ...rejectedKinds.map((kind) => ({
      key: `rejected:${kind}`,
      label: `${kindLabel(kind)} 빼고`,
      kind: "rejected" as const,
      value: kind,
    })),
  ];
}

export function wasHeard(reply: Reply): boolean {
  if ((reply.guide_items?.length ?? 0) > 0 || chipsOf(reply).length > 0) return true;
  const readAsWish = Array.isArray(reply.extracted_intent.preferred_tags);
  return readAsWish && (!reply.fallback || Boolean(reply.focus_id));
}

function liveCopies(wanted: readonly { id: string }[], live: Item[]): Item[] {
  return wanted.flatMap((entry) => live.filter((item) => item.id === entry.id));
}

function without(live: Item[], hits: Item[], rejectedKinds: string[] = []): Item[] {
  return live.filter(
    (item) => !hits.some((hit) => hit.id === item.id) && !rejectedKinds.includes(item.kind),
  );
}

function walkSentence(from: string, walkMin: number): string {
  return isNearAlley(from) ? `걸어서 ${walkMin}분이에요.` : "";
}

function allView(live: Item[], from: string, walkMin: number): ListingView {
  const near = isNearAlley(from);
  const count = countWord(live.length);
  return {
    me: null,
    title: near
      ? `옆 골목에 ${count} 집이\n열려 있어요`
      : `이 골목에 ${count} 집이\n더 열려 있어요`,
    sub: near ? `${walkMin}분만 걸으면 돼요.` : "모두 이 골목 안에 있어요.",
    chips: [],
    hits: live,
    restHeading: null,
    rest: [],
    footnote: null,
    closed: null,
  };
}

function kindView(
  listing: Extract<Listing, { source: "kind" }>,
  live: Item[],
  from: string,
  walkMin: number,
): ListingView {
  const { kind, result } = listing;
  const word = kindWord(kind);
  const hits = liveCopies(result.items, live);
  const rest = without(live, hits);
  const base = { me: wantedText(kind), chips: [], hits, rest, footnote: null, closed: null };
  if (hits.length > 0) {
    const amount = hits.length === 1 ? "한" : String(hits.length);
    return {
      ...base,
      title: `${word} ${amount} 곳이\n열려 있어요`,
      sub: walkSentence(from, walkMin) || null,
      restHeading: rest.length > 0 ? REST_HEADING : null,
    };
  }
  const instead =
    `대신 ${countWord(live.length)} 집이 열려 있어요. ${walkSentence(from, walkMin)}`.trim();
  if (result.result === "unknown") {
    return {
      ...base,
      title: `${josa(word, "이", "가")} 문을 열었는지\n아직 확인하지 못했어요`,
      sub: instead,
      restHeading: null,
    };
  }
  return {
    ...base,
    title: `지금은 주문할 수 있는\n${josa(word, "이", "가")} 없어요`,
    sub: instead,
    restHeading: null,
    footnote: `${josa(kindLabel(kind), "을", "를")} 찾으신 것만 이름 없이 골목에 알려요.`,
  };
}

function wishView(
  listing: Extract<Listing, { source: "wish" }>,
  live: Item[],
  from: string,
  walkMin: number,
): ListingView {
  const { reply, text } = listing;
  if (!wasHeard(reply)) {
    return {
      me: text,
      title: "말씀을 다시 들려 주세요",
      sub: reply.text,
      chips: [],
      hits: live,
      restHeading: null,
      rest: [],
      footnote: null,
      closed: null,
    };
  }
  const { rejectedKinds } = intentOf(reply);
  const hits = liveCopies(reply.guide_items ?? [], live);
  const others = without(live, hits, rejectedKinds);
  const focusId = live.find((item) => item.id === reply.focus_id)?.id ?? hits[0]?.id ?? null;
  const instead = hits.length === 0 ? others.filter((item) => item.id === focusId) : [];
  const rest = [...instead, ...without(others, instead)];
  const less =
    rejectedKinds.length > 0
      ? `${josa(rejectedKinds.map(kindWord).join(", "), "은", "는")} 뺐어요.`
      : "";
  const base = {
    me: text,
    chips: chipsOf(reply),
    hits,
    rest,
    footnote: null,
    closed: null,
    focusId,
    insteadId: instead[0]?.id ?? null,
  };
  const showsEverything = base.chips.length === 0 && live.length > 1 && hits.length === live.length;
  if (hits.length === 0) {
    return {
      ...base,
      title: "말씀에 맞는 집이\n지금은 없어요",
      sub:
        base.chips.length > 0
          ? "아래 말을 지우면 다시 찾아 드려요."
          : "다른 말로도 찾아보실 수 있어요.",
      restHeading: rest.length > 0 ? REST_HEADING : null,
    };
  }
  return {
    ...base,
    rest: [],
    footnote: rest.length > 0 ? SHOW_ALL_HINT : null,
    title: `${showsEverything ? "지금 갈 수 있는 곳은" : "말씀하신 곳은"}\n${countWord(hits.length)} 집이에요`,
    sub: `${walkSentence(from, walkMin)} ${less}`.trim() || null,
    restHeading: null,
  };
}

function alternativeView(
  listing: Extract<Listing, { source: "alternative" }>,
  live: Item[],
): ListingView {
  const hits = liveCopies(listing.items, live);
  return {
    me: `${listing.label} 보기`,
    title:
      hits.length > 0
        ? `대신 갈 수 있는\n${countWord(hits.length)} 집이에요`
        : "지금은 대신\n갈 집이 없어요",
    sub: `걸어서 ${listing.walkMin}분이에요.`,
    chips: [],
    hits,
    restHeading: null,
    rest: [],
    footnote: null,
    closed: listing.closed,
  };
}

export function describeListing(
  listing: Listing,
  live: Item[],
  where: { from: string; walkMin: number },
): ListingView {
  if (listing.source === "kind") return kindView(listing, live, where.from, where.walkMin);
  if (listing.source === "wish") return wishView(listing, live, where.from, where.walkMin);
  if (listing.source === "alternative") return alternativeView(listing, live);
  return allView(live, where.from, where.walkMin);
}
