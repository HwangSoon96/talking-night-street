"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/_shared/session/store";
import { LoadingScreen, RetryNotice } from "@/app/_shared/ui";
import { useCreateSpace } from "@/app/_shared/session/useCreateSpace";
import { Console } from "./Console";
import { DoorTalk } from "./DoorTalk";
import { VISITOR_HREF, type Visitor } from "./doorScript";
import { DESKTOP_QUERY, useMediaQuery } from "./useMediaQuery";
import { START_OVER_FAILED } from "./FreshShow";
import { openShowInTab } from "./showInTab";
import { useStartOver } from "./useStartOver";

const subscribeNothing = () => () => undefined;

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

const hasSpaceNow = () => Boolean(useSession.getState().spaceId);
const isHostNow = () => hasSpaceNow() && Boolean(useSession.getState().sessions.host);

function canEnterNow(visitor: Exclude<Visitor, "together">): boolean {
  const { sessions, guestInvite, ownerInvites } = useSession.getState();
  if (!hasSpaceNow()) return false;
  if (visitor === "owner") return Boolean(sessions.owner ?? ownerInvites);
  return Boolean(sessions.guest ?? guestInvite);
}

export function Landing() {
  const isClient = useIsClient();
  const start = useCreateSpace();
  const over = useStartOver();
  const router = useRouter();
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const entering = useRef<Visitor | null>(null);
  const [waitingToEnter, setWaitingToEnter] = useState(false);
  const [visit, setVisit] = useState(0);

  useLayoutEffect(
    () => () => {
      entering.current = null;
      setWaitingToEnter(false);
      setVisit((count) => count + 1);
    },
    [],
  );

  if (!isClient) return <LoadingScreen />;

  const goWhereAsked = () => {
    if (entering.current) router.push(VISITOR_HREF[entering.current]);
  };

  const showFreshNight = () => {
    openShowInTab();
    goWhereAsked();
  };

  const createSpace = () => start.mutate(undefined, { onSuccess: showFreshNight });

  const startOver = () =>
    over.mutate(undefined, {
      onSuccess: showFreshNight,
      onError: () => {
        if (!isHostNow()) createSpace();
      },
    });

  const prepareSpace = () => {
    if (!hasSpaceNow() && !start.isPending) createSpace();
  };

  const enter = (visitor: Visitor) => {
    entering.current = visitor;
    setWaitingToEnter(true);
    if (start.isPending || over.isPending) return;
    if (visitor === "together" && isHostNow()) startOver();
    else if (visitor !== "together" && canEnterNow(visitor)) goWhereAsked();
    else createSpace();
  };

  const startFailed = start.isError && !hasSpaceNow();
  const startOverFailed = over.isError && isHostNow();

  return (
    <Console
      door={({ night, time, weather, now }) => (
        <DoorTalk
          key={visit}
          night={night}
          time={time}
          weather={weather}
          now={now}
          sideBySide={desktop}
          notice={
            startFailed && waitingToEnter ? (
              <RetryNotice
                message="골목을 열지 못했어요. 인터넷을 확인해 주세요."
                onRetry={createSpace}
                pending={start.isPending}
              />
            ) : startOverFailed && waitingToEnter ? (
              <RetryNotice
                message={START_OVER_FAILED}
                onRetry={startOver}
                pending={over.isPending}
              />
            ) : undefined
          }
          onChoose={prepareSpace}
          onEnter={enter}
        />
      )}
      creatingSpace={start.isPending}
      startFailed={startFailed}
      onStart={createSpace}
      startingOver={over.isPending}
      startOverFailed={startOverFailed}
      onStartOver={startOver}
      onNewSpace={(done) => start.mutate(undefined, { onSuccess: done })}
    />
  );
}
