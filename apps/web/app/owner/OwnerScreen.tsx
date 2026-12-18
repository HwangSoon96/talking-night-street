"use client";

import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { useRef, useState } from "react";
import { PledgeFlow } from "@/app/owner/_pledge/PledgeFlow";
import { useOwner } from "@/app/_shared/api/queries";
import { AskAlley, type AskHandle, type PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { LoadingScreen, RetryNotice, ScreenSwap } from "@/app/_shared/ui";
import { AnsweredMessageProvider } from "./AnsweredMessage";
import { AskQuestionProvider } from "./AskQuestion";
import { OwnerConfirmed } from "./OwnerConfirmed";
import { OwnerFinished } from "./OwnerFinished";
import { OwnerNotTogether } from "./OwnerNotTogether";
import { OwnerOperating } from "./OwnerOperating";
import { resolveOwnerView, stageOf } from "./resolveOwnerView";
import { minutesBetween } from "./clock";
import { useOwnerEntrance } from "./useOwnerEntrance";
import { useShopStateChange } from "./useShopStateChange";

const LATE_CHECK_MINUTES = 30;
const FIRST_PAGE = "/";

export function OwnerScreen() {
  const shownEpoch = useOwner().data?.epoch;
  return (
    <AnsweredMessageProvider key={shownEpoch}>
      <OwnerScreenBody />
    </AnsweredMessageProvider>
  );
}

function OwnerScreenBody() {
  const router = useRouter();
  const query = useOwner();
  const change = useShopStateChange();
  const [suggestion, setSuggestion] = useState<PledgeSuggestion>();
  const askOfStage = useRef<Record<string, AskHandle | null>>({});
  const [greetFirst] = useQueryState("first", parseAsString);
  const [rainAnswered, setRainAnswered] = useState(false);
  const [showingQr, setShowingQr] = useState(false);
  const loaded = query.data?.data;
  const view = loaded
    ? resolveOwnerView({
        phase: loaded.phase,
        shopId: loaded.shop.id,
        shopState: loaded.shop.state,
        rainy: loaded.rainy ?? false,
        confirmedIds: loaded.confirmed_ids,
        rainAnswered,
      })
    : null;
  const qr = showingQr && (loaded?.shop.state === "full" || loaded?.shop.state === "soldout");
  const [heldSince, setHeldSince] = useState<string | null>(null);
  const shownNow = query.data?.now;
  const holdingFull = view === "operating" && loaded?.shop.state === "full";
  if (holdingFull && heldSince === null && shownNow) setHeldSince(shownNow);
  if (!holdingFull && heldSince !== null) setHeldSince(null);
  const late =
    holdingFull && heldSince !== null && shownNow !== undefined
      ? minutesBetween(heldSince, shownNow) >= LATE_CHECK_MINUTES
      : false;
  const entrance = useOwnerEntrance(
    loaded && view ? { view, state: loaded.shop.state, qr, late } : null,
  );

  if (query.isError && !query.data) {
    return (
      <RetryNotice
        message="사장님 화면을 불러오지 못했어요"
        pending={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data || !view) return <LoadingScreen />;

  const { data: owner, now } = query.data;
  const failing = query.isError;
  const stage = stageOf(view);
  const askAlley = (question: string) => askOfStage.current[stage]?.ask(question);
  const actions = (
    <AskAlley
      ref={(handle) => {
        askOfStage.current[stage] = handle;
      }}
      owner={owner}
      onApplyPledge={setSuggestion}
      onMarkFull={() => {
        if (owner.shop.state === "open") change.request("full");
      }}
    />
  );

  const screenOf = () => {
    if (view === "pledge") {
      return (
        <PledgeFlow
          owner={owner}
          now={now}
          actions={actions}
          entrance={entrance}
          suggestion={suggestion}
          failing={failing}
          greetFirst={greetFirst !== null}
          onAsk={askAlley}
          onRestedAtGreeting={() => router.push(FIRST_PAGE)}
        />
      );
    }
    if (view === "operating") {
      return (
        <OwnerOperating
          owner={owner}
          now={now}
          actions={actions}
          change={change}
          failing={failing}
          entrance={entrance}
          showingQr={qr}
          late={late}
          onStillFull={() => setHeldSince(now)}
          onShowQr={() => setShowingQr(true)}
          onHideQr={() => setShowingQr(false)}
        />
      );
    }
    if (view === "finished-short") {
      return (
        <OwnerNotTogether
          owner={owner}
          now={now}
          actions={actions}
          failing={failing}
          entrance={entrance}
        />
      );
    }
    if (view === "finished") {
      return (
        <OwnerFinished
          owner={owner}
          now={now}
          actions={actions}
          failing={failing}
          entrance={entrance}
        />
      );
    }
    return (
      <OwnerConfirmed
        view={view}
        owner={owner}
        now={now}
        actions={actions}
        change={change}
        failing={failing}
        entrance={entrance}
        onKeepOpen={() => setRainAnswered(true)}
        onAsk={askAlley}
      />
    );
  };

  return (
    <AskQuestionProvider value={askAlley}>
      <ScreenSwap screenKey={stage}>{screenOf()}</ScreenSwap>
    </AskQuestionProvider>
  );
}
