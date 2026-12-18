import { useState } from "react";
import type { ShopState } from "@/app/_shared/api/types";
import type { Entrance } from "@/app/_shared/ui";
import type { OwnerView } from "./resolveOwnerView";

export type OwnerSnap = { view: OwnerView; state: ShopState; qr: boolean; late: boolean };

const UNAVAILABLE: readonly ShopState[] = ["full", "soldout"];

const isUnavailable = (snap: OwnerSnap) =>
  snap.view === "operating" && UNAVAILABLE.includes(snap.state);

export function entranceFor(was: OwnerSnap, next: OwnerSnap): Entrance {
  if (next.view !== "operating") return "page";
  if (UNAVAILABLE.includes(next.state)) {
    if (next.late) return "page";
    if (next.qr) return "qr";
    return isUnavailable(was) ? "" : "off";
  }
  if (next.state === "open") return isUnavailable(was) ? "reopen" : "open";
  return "page";
}

const same = (a: OwnerSnap, b: OwnerSnap) =>
  a.view === b.view && a.state === b.state && a.qr === b.qr && a.late === b.late;

export function useOwnerEntrance(snap: OwnerSnap | null): Entrance {
  const [track, setTrack] = useState<{ snap: OwnerSnap | null; entrance: Entrance }>({
    snap: null,
    entrance: "",
  });
  if (snap && (!track.snap || !same(track.snap, snap))) {
    setTrack({ snap, entrance: track.snap ? entranceFor(track.snap, snap) : "" });
  }
  return track.entrance;
}
