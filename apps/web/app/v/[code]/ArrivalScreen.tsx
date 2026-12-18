"use client";

import { useQueryState } from "nuqs";
import { useGuide } from "@/app/_shared/api/queries";
import { LoadingScreen, RetryNotice } from "@/app/_shared/ui";
import { ArrivalResult } from "./ArrivalResult";
import { arrivalShop } from "./arrivalShop";
import { NewNight } from "./NewNight";
import { UnknownCode } from "./UnknownCode";
import { useArrival } from "./useArrival";

const UNKNOWN_ORIGIN = "unknown";

function KnownArrival({ shopId }: { shopId: string }) {
  const [fromParam] = useQueryState("from");
  const from = fromParam ?? UNKNOWN_ORIGIN;
  const guide = useGuide({ from });
  const arrival = useArrival({
    shopId,
    from,
    ready: guide.isSuccess,
    epoch: guide.data?.epoch ?? 0,
  });

  if (arrival.status === "failed") {
    return (
      <RetryNotice message="도착을 적지 못했어요. 다시 보내 주세요." onRetry={arrival.retry} />
    );
  }
  if (guide.isError && !guide.data) {
    return (
      <RetryNotice
        message="골목 소식을 받지 못했어요. 다시 받아 볼게요."
        onRetry={() => void guide.refetch()}
        pending={guide.isFetching}
      />
    );
  }
  if (arrival.status === "last-night" && guide.data) {
    return <NewNight now={guide.data.now} from={shopId} onArrive={arrival.arriveNow} />;
  }
  if (arrival.status !== "done" || !guide.data) {
    return <LoadingScreen label="도착을 적고 있어요" />;
  }
  return (
    <ArrivalResult
      shopId={shopId}
      linked={arrival.linked}
      guide={guide.data}
      stale={guide.isError}
    />
  );
}

export function ArrivalScreen({ code }: { code: string }) {
  const shopId = arrivalShop(code);
  return shopId ? <KnownArrival shopId={shopId} /> : <UnknownCode />;
}
