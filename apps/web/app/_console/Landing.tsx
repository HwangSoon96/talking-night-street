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

const subscribeNothing = () => () => undefined;

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

const TOGETHER_HREF = "/?view=together";

const hasSpaceNow = () => Boolean(useSession.getState().spaceId);

export function Landing() {
  const isClient = useIsClient();
  const start = useCreateSpace();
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

  const hrefOf = (visitor: Visitor) =>
    desktop && visitor !== "office" ? TOGETHER_HREF : VISITOR_HREF[visitor];

  const createSpace = () =>
    start.mutate(undefined, {
      onSuccess: () => {
        if (entering.current) router.push(hrefOf(entering.current));
      },
    });

  const prepareSpace = () => {
    if (!hasSpaceNow() && !start.isPending) createSpace();
  };

  const enter = (visitor: Visitor) => {
    entering.current = visitor;
    setWaitingToEnter(true);
    if (hasSpaceNow()) router.push(hrefOf(visitor));
    else if (!start.isPending) createSpace();
  };

  const startFailed = start.isError && !hasSpaceNow();

  return (
    <Console
      door={({ night, time, weather, now }) => (
        <DoorTalk
          key={visit}
          night={night}
          time={time}
          weather={weather}
          now={now}
          notice={
            startFailed && waitingToEnter ? (
              <RetryNotice
                message="골목을 열지 못했어요. 인터넷을 확인해 주세요."
                onRetry={createSpace}
                pending={start.isPending}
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
      onNewSpace={(done) => start.mutate(undefined, { onSuccess: done })}
    />
  );
}
