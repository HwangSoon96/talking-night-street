"use client";

import { useState } from "react";
import { PledgeFlow } from "@/app/owner/_pledge/PledgeFlow";
import { useOwner } from "@/app/_shared/api/queries";
import { AskAlley, type PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { LoadingScreen, RetryNotice, ScreenSwap } from "@/app/_shared/ui";
import { AnsweredMessageProvider } from "./AnsweredMessage";
import { OwnerConfirmed } from "./OwnerConfirmed";
import { OwnerFinished } from "./OwnerFinished";
import { OwnerNotTogether } from "./OwnerNotTogether";
import { OwnerOperating } from "./OwnerOperating";
import { resolveOwnerView, stageOf } from "./resolveOwnerView";
import { useShopStateChange } from "./useShopStateChange";

export function OwnerScreen() {
  const shownEpoch = useOwner().data?.epoch;
  return (
    <AnsweredMessageProvider key={shownEpoch}>
      <OwnerScreenBody />
    </AnsweredMessageProvider>
  );
}

function OwnerScreenBody() {
  const query = useOwner();
  const change = useShopStateChange();
  const [suggestion, setSuggestion] = useState<PledgeSuggestion>();
  const [rainAnswered, setRainAnswered] = useState(false);

  if (query.isError && !query.data) {
    return (
      <RetryNotice
        message="사장님 화면을 불러오지 못했어요"
        pending={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data) return <LoadingScreen />;

  const { data: owner, now } = query.data;
  const failing = query.isError;
  const view = resolveOwnerView({
    phase: owner.phase,
    shopId: owner.shop.id,
    shopState: owner.shop.state,
    rainy: owner.rainy ?? false,
    confirmedIds: owner.confirmed_ids,
    rainAnswered,
  });
  const actions = (
    <AskAlley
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
          suggestion={suggestion}
          failing={failing}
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
        />
      );
    }
    if (view === "finished-short") {
      return <OwnerNotTogether owner={owner} now={now} actions={actions} failing={failing} />;
    }
    if (view === "finished") {
      return <OwnerFinished owner={owner} now={now} actions={actions} failing={failing} />;
    }
    return (
      <OwnerConfirmed
        view={view}
        owner={owner}
        now={now}
        actions={actions}
        change={change}
        failing={failing}
        onKeepOpen={() => setRainAnswered(true)}
      />
    );
  };

  return <ScreenSwap screenKey={stageOf(view)}>{screenOf()}</ScreenSwap>;
}
