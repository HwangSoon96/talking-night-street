import { useState } from "react";
import type { Entrance } from "@/app/_shared/ui";
import type { GuestView } from "./resolveGuestView";

export type EntranceSnapshot = {
  kind: GuestView["kind"];
  shopId: string | null;
  listing: string;
  dismissed: string | null;
};

function isRoute(kind: GuestView["kind"]): boolean {
  return kind === "way" || kind === "gone";
}

export function nextEntrance(
  previous: EntranceSnapshot | null,
  next: EntranceSnapshot,
  current: Entrance,
): Entrance {
  const samePlace =
    previous !== null && previous.kind === next.kind && previous.shopId === next.shopId;
  if (!samePlace) {
    if (isRoute(next.kind)) return "way";
    if (next.kind === "list") return previous !== null && isRoute(previous.kind) ? "back" : "list";
    return "page";
  }
  if (previous.listing !== next.listing) return "told";
  if (previous.dismissed !== next.dismissed) return "act";
  return current;
}

function same(left: EntranceSnapshot, right: EntranceSnapshot): boolean {
  return (
    left.kind === right.kind &&
    left.shopId === right.shopId &&
    left.listing === right.listing &&
    left.dismissed === right.dismissed
  );
}

export function useEntrance(snapshot: EntranceSnapshot): Entrance {
  const [track, setTrack] = useState<{ snapshot: EntranceSnapshot | null; entrance: Entrance }>({
    snapshot: null,
    entrance: "",
  });
  if (track.snapshot !== null && same(track.snapshot, snapshot)) return track.entrance;
  const entrance = nextEntrance(track.snapshot, snapshot, track.entrance);
  setTrack({ snapshot, entrance });
  return entrance;
}
