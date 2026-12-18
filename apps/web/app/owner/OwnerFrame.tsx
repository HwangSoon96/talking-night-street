"use client";

import type { ReactNode } from "react";
import type { Owner } from "@/app/_shared/api/types";
import {
  PhoneScreen,
  RetryNotice,
  StaleNotice,
  skyTimeOf,
  type DockTone,
  type Entrance,
} from "@/app/_shared/ui";
import { OwnerMessage } from "./OwnerMessage";
import { NETWORK_MESSAGE, type ShopStateChange } from "./useShopStateChange";

export function OwnerFrame({
  owner,
  now,
  actions,
  dock,
  dockTone = "bare",
  entrance = "",
  lead,
  change,
  failing = false,
  contentKey,
  children,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  dock?: ReactNode;
  dockTone?: DockTone;
  entrance?: Entrance;
  lead?: ReactNode;
  change?: ShopStateChange;
  failing?: boolean;
  contentKey: string;
  children: ReactNode;
}) {
  return (
    <PhoneScreen
      time={skyTimeOf(now)}
      weather={owner.rainy ? "rain" : "sun"}
      now={now}
      role="owner"
      fill
      actions={actions}
      dock={dock}
      dockTone={dockTone}
      entrance={entrance}
      lead={lead}
      label="사장님 화면"
      contentKey={contentKey}
    >
      <StaleNotice failing={failing} at={now} />
      {children}
      {change?.networkFailure ? (
        <RetryNotice message={NETWORK_MESSAGE} onRetry={change.retry} pending={change.busy} />
      ) : null}
      <OwnerMessage />
    </PhoneScreen>
  );
}
