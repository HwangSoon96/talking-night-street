"use client";

import { parseAsString, useQueryState } from "nuqs";
import { useEffect, useRef } from "react";
import { useEpoch } from "@/app/_shared/api/queries";
import { GuestJourney } from "./GuestJourney";

export default function GuestScreen() {
  const epoch = useEpoch("guest");
  const [, setShopId] = useQueryState("shop", parseAsString);
  const shownEpoch = useRef(epoch);

  useEffect(() => {
    if (shownEpoch.current === epoch) return;
    shownEpoch.current = epoch;
    void setShopId(null);
  }, [epoch, setShopId]);

  return <GuestJourney key={epoch} />;
}
