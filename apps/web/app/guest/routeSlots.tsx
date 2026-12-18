"use client";

import type { ReactNode } from "react";
import type { Item, Message } from "@/app/_shared/api/types";
import { WalkMap } from "@/app/_shared/map/WalkMap";
import { SHOP_NAMES } from "@/app/_shared/ui";
import { ALTERNATIVE_ACTION, OTHER_HOUSES_NAME, REOPENED_ACTION } from "./copy";
import { GoneDock } from "./GoneDock";
import type { Alternative } from "./goneCard";
import type { useGuestFlow } from "./useGuestFlow";
import { WayDock } from "./WayDock";

type Flow = ReturnType<typeof useGuestFlow>;

type RouteArgs = {
  view: { kind: "way" | "gone"; shopId: string };
  items: Item[];
  latest: Message | undefined;
  flow: Flow;
  from: string;
  now: string;
  walkMin: number;
  light: boolean;
  onBack: () => void;
};

function aboutShop(message: Message | undefined, shopId: string): Message | undefined {
  return message?.facts.some((fact) => fact.startsWith(`${shopId}.`)) ? message : undefined;
}

function alternativeOf(message: Message | undefined, shopId: string, items: Item[]) {
  if (!message?.actions.includes(ALTERNATIVE_ACTION)) return undefined;
  const alternativeId = message.facts
    .map((fact) => /^(.+)\.open$/.exec(fact)?.[1])
    .find((id) => id !== undefined && id !== shopId);
  const item = items.find((candidate) => candidate.id === alternativeId);
  const name = item?.name ?? OTHER_HOUSES_NAME;
  return { message, item, name } satisfies Alternative;
}

function reasonOf(message: Message | undefined, shopId: string): string | undefined {
  const fact = message?.facts.find(
    (entry) => entry.startsWith(`${shopId}.`) && !entry.endsWith(".open"),
  );
  return fact?.slice(shopId.length + 1);
}

function failedFor(
  mutation: { isError: boolean; variables: { message_id: string } | undefined },
  alternative: Alternative | undefined,
): boolean {
  return (
    mutation.isError &&
    alternative !== undefined &&
    mutation.variables?.message_id === alternative.message.message_id
  );
}

export function routeSlots(args: RouteArgs): { map: ReactNode; dock: ReactNode } {
  const { view, items, latest, flow, from, now, walkMin, light, onBack } = args;
  const openShops = items.map((item) => item.id);
  const message = aboutShop(latest, view.shopId);
  const item = items.find((candidate) => candidate.id === view.shopId);

  if (view.kind === "way" && item) {
    const reopened = message?.actions.includes(REOPENED_ACTION) ? message.text : null;
    return {
      map: <WalkMap from={from} target={item.id} openShops={openShops} light={light} />,
      dock: (
        <WayDock
          item={item}
          from={from}
          now={now}
          walkMin={walkMin}
          reopenedText={reopened}
          routeFailed={flow.route.isError}
          onBack={onBack}
          onRoute={() => flow.recordRoute(item.id)}
          onRetryRoute={() => flow.recordRoute(item.id)}
        />
      ),
    };
  }

  const alternative = alternativeOf(message, view.shopId, items);
  return {
    map: (
      <WalkMap
        from={from}
        target={alternative?.item?.id ?? view.shopId}
        goneShop={view.shopId}
        openShops={openShops}
        light={light}
      />
    ),
    dock: (
      <GoneDock
        shopId={view.shopId}
        goneKind={SHOP_NAMES[view.shopId]?.kind ?? "any"}
        reason={reasonOf(message, view.shopId)}
        alternative={alternative}
        othersOpen={items.length > 0}
        dismissed={alternative !== undefined && flow.dismissedId === alternative.message.message_id}
        from={from}
        now={now}
        walkMin={walkMin}
        dismissing={flow.dismiss.isPending}
        showing={flow.showAlternative.isPending}
        dismissFailed={failedFor(flow.dismiss, alternative)}
        showFailed={failedFor(flow.showAlternative, alternative)}
        onBack={onBack}
        onKeepWaiting={() => alternative && flow.keepWaiting(alternative.message)}
        onShow={() => alternative && flow.showAlternativeOf(alternative.message, alternative.name)}
      />
    ),
  };
}
