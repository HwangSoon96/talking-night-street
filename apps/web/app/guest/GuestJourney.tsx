"use client";

import { parseAsString, useQueryState } from "nuqs";
import { useGuide, useMessages } from "@/app/_shared/api/queries";
import { useSession } from "@/app/_shared/session/store";
import {
  LoadingScreen,
  Notice,
  PhoneScreen,
  RetryNotice,
  skyTimeOf,
  StaleNotice,
} from "@/app/_shared/ui";
import {
  CROWDED_LEVELS,
  DEFAULT_FROM,
  EXAMPLE_WISH,
  IDLE_COPY,
  isNearAlley,
  NONE_COPY,
  SHOP_UNAVAILABLE_COPY,
  STOPPED_COPY,
} from "./copy";
import { InfoBody } from "./InfoBody";
import { ListBody } from "./ListBody";
import { ListDock } from "./ListDock";
import { describeListing } from "./listingView";
import { resolveGuestView } from "./resolveGuestView";
import { routeSlots } from "./routeSlots";
import { useGuestFlow } from "./useGuestFlow";

export function GuestJourney() {
  const [from] = useQueryState("from", parseAsString.withDefault(DEFAULT_FROM));
  const [shopId, setShopId] = useQueryState("shop", parseAsString.withOptions({ history: "push" }));
  const guideQuery = useGuide({ from });
  const { latest } = useMessages("guest");
  const light = useSession((state) => state.light);
  const guide = guideQuery.data?.data;
  const now = guideQuery.data?.now ?? "";
  const flow = useGuestFlow({
    from,
    walkMin: guide?.walk_min ?? 0,
    setShopId: (id) => void setShopId(id),
  });
  const view = resolveGuestView({ guide, now, shopId });
  const stale = <StaleNotice failing={guideQuery.isError} at={now} />;

  if (!guide || view.kind === "loading") {
    return guideQuery.isError ? (
      <PhoneScreen time="night" weather="sun" now="" label="손님 안내">
        <RetryNotice
          message="안내를 불러오지 못했어요"
          onRetry={() => void guideQuery.refetch()}
          pending={guideQuery.isFetching}
        />
      </PhoneScreen>
    ) : (
      <LoadingScreen />
    );
  }

  const frame = { time: skyTimeOf(now), weather: "sun" as const, now, label: "손님 안내" };

  if (view.kind === "stopped") {
    return (
      <PhoneScreen {...frame} contentKey="stopped">
        <InfoBody copy={STOPPED_COPY} />
      </PhoneScreen>
    );
  }
  if (view.kind === "idle") {
    return (
      <PhoneScreen {...frame} contentKey="idle">
        <InfoBody copy={IDLE_COPY[view.reason]} />
      </PhoneScreen>
    );
  }
  if (view.kind === "none") {
    return (
      <PhoneScreen {...frame} contentKey="none">
        <InfoBody copy={NONE_COPY} />
      </PhoneScreen>
    );
  }
  if (view.kind === "way" || view.kind === "gone") {
    const slots = routeSlots({
      view,
      items: guide.items,
      latest,
      flow,
      from,
      now,
      walkMin: guide.walk_min,
      light,
      onBack: () => void setShopId(null),
    });
    return (
      <PhoneScreen
        {...frame}
        contentKey="route"
        map={slots.map}
        dock={
          <>
            {stale}
            {slots.dock}
          </>
        }
      >
        {null}
      </PhoneScreen>
    );
  }

  const listing = describeListing(flow.listing, guide.items, { from, walkMin: guide.walk_min });
  const crowded = CROWDED_LEVELS.includes(guide.crowd) && isNearAlley(from);
  const notices = (
    <>
      {stale}
      {crowded ? (
        <Notice
          tone="crowd"
          title="야장 쪽에 사람이 많아요"
          body={`걸어서 ${guide.walk_min}분, 화양사거리 ${guide.items.length}곳이 열려 있어요`}
        />
      ) : null}
      {flow.selectUnorderable ? (
        <Notice title={SHOP_UNAVAILABLE_COPY.title} body={SHOP_UNAVAILABLE_COPY.body} />
      ) : flow.select.isError ? (
        <RetryNotice
          message="가게를 골랐다고 전하지 못했어요"
          pending={flow.select.isPending}
          onRetry={flow.retrySelect}
        />
      ) : null}
      {flow.search.isError ? (
        <RetryNotice
          message="업종으로 찾지 못했어요"
          pending={flow.search.isPending}
          onRetry={flow.retrySearch}
        />
      ) : null}
      {flow.chat.isError ? (
        <RetryNotice
          message="말씀을 전하지 못했어요"
          pending={flow.chat.isPending}
          onRetry={flow.retryChat}
        />
      ) : null}
    </>
  );

  return (
    <PhoneScreen
      {...frame}
      contentKey="list"
      dock={
        <ListDock
          selectedKind={
            flow.listing.source === "kind"
              ? flow.listing.kind
              : flow.listing.source === "all"
                ? "any"
                : ""
          }
          searching={flow.search.isPending || flow.chat.isPending}
          chatting={flow.chat.isPending}
          hasWish={flow.listing.source === "wish"}
          onKind={flow.chooseKind}
          onSend={flow.sendWish}
        />
      }
    >
      <ListBody
        view={listing}
        notices={notices}
        showExample={flow.listing.source === "all"}
        onSelect={flow.choose}
        onDropChip={flow.dropChip}
        onExample={() => flow.sendWish(EXAMPLE_WISH)}
      />
    </PhoneScreen>
  );
}
