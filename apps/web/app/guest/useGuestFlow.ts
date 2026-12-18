"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiError } from "@/app/_shared/api/client";
import { useChat, useLink, useRespond, useSearch } from "@/app/_shared/api/mutations";
import type { Message, Reply } from "@/app/_shared/api/types";
import { acceptKindWish, ALTERNATIVE_ACTION, ignoreTagWish, RESTART_WISH } from "./copy";
import { chipsOf, wasHeard, type ClosedShop, type Listing, type WishChip } from "./listingView";

const UNORDERABLE_CODES: readonly string[] = ["SHOP_UNAVAILABLE", "GUIDE_STOPPED"];

function isUnorderable(error: ApiError | null): boolean {
  return error !== null && UNORDERABLE_CODES.includes(error.code);
}

type Said = { text: string; onReply: (reply: Reply) => void };

export function useGuestFlow(args: {
  from: string;
  walkMin: number;
  shopId: string | null;
  setShopId: (shopId: string | null) => void;
}) {
  const { from, walkMin, shopId: placeShopId, setShopId } = args;
  const [listing, setListing] = useState<Listing>({ source: "all" });
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [conditionCount, setConditionCount] = useState(0);
  const lastSaid = useRef<Said | null>(null);
  const select = useLink();
  const route = useLink();
  const search = useSearch();
  const chat = useChat("guest");
  const showAlternative = useRespond("guest");
  const forgetRoute = route.reset;

  useEffect(() => forgetRoute, [placeShopId, forgetRoute]);

  function choose(shopId: string) {
    select.mutate(
      { step: "select", from, to_shop: shopId },
      { onSuccess: () => setShopId(shopId) },
    );
  }

  function say(said: Said, done?: () => void) {
    lastSaid.current = said;
    chat.mutate(said.text, {
      onSuccess: (envelope) => {
        if (wasHeard(envelope.data)) setConditionCount(chipsOf(envelope.data).length);
        said.onReply(envelope.data);
        done?.();
      },
    });
  }

  function showAll() {
    setConditionCount(0);
    setListing({ source: "all" });
  }

  function chooseKind(kind: string) {
    if (kind === "any") {
      if (conditionCount === 0) setListing({ source: "all" });
      else say({ text: RESTART_WISH, onReply: showAll });
      return;
    }
    search.mutate(
      { from, kind },
      { onSuccess: (envelope) => setListing({ source: "kind", kind, result: envelope.data }) },
    );
  }

  function sendWish(text: string, done?: () => void) {
    say({ text, onReply: (reply) => setListing({ source: "wish", text, reply }) }, done);
  }

  function dropChip(chip: WishChip) {
    if (listing.source !== "wish") return;
    const remaining = chipsOf(listing.reply).filter((other) => other.key !== chip.key);
    const text = chip.kind === "rejected" ? acceptKindWish(chip.value) : ignoreTagWish(chip.value);
    say({
      text,
      onReply:
        remaining.length === 0 ? showAll : (reply) => setListing({ source: "wish", text, reply }),
    });
  }

  function showAlternativeOf(message: Message, label: string, closed: ClosedShop | null) {
    showAlternative.mutate(
      { message_id: message.message_id, action: ALTERNATIVE_ACTION },
      {
        onSuccess: (envelope) => {
          const guide = envelope.data.guide;
          setListing({
            source: "alternative",
            items: guide?.items ?? [],
            walkMin: guide?.walk_min ?? walkMin,
            label,
            closed,
          });
          setShopId(null);
        },
      },
    );
  }

  function keepWaiting(message: Message) {
    setDismissedId(message.message_id);
  }

  function retrySelect() {
    if (select.variables) choose(select.variables.to_shop);
  }

  function retrySearch() {
    if (search.variables) chooseKind(search.variables.kind);
  }

  function retryChat() {
    if (lastSaid.current) say(lastSaid.current);
  }

  function recordRoute(shopId: string) {
    route.mutate({ step: "route", from, to_shop: shopId });
  }

  return {
    listing,
    dismissedId,
    select,
    route,
    selectUnorderable: isUnorderable(select.error),
    routeUnorderable: isUnorderable(route.error),
    search,
    chat,
    showAlternative,
    choose,
    chooseKind,
    sendWish,
    dropChip,
    showAlternativeOf,
    keepWaiting,
    recordRoute,
    retrySelect,
    retrySearch,
    retryChat,
  };
}
