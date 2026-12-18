"use client";

import { useState, useSyncExternalStore } from "react";
import { useSession } from "@/app/_shared/session/store";
import { LoadingScreen } from "@/app/_shared/ui";
import { Console } from "./Console";
import { Door } from "./Door";
import { useCreateSpace } from "@/app/_shared/session/useCreateSpace";

const subscribeNothing = () => () => undefined;

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

export function Landing() {
  const isClient = useIsClient();
  const spaceId = useSession((state) => state.spaceId);
  const [entered, setEntered] = useState(false);
  const start = useCreateSpace();

  if (!isClient) return <LoadingScreen />;

  const startSpace = () => start.mutate(undefined, { onSuccess: () => setEntered(true) });

  if (entered && spaceId) {
    return (
      <Console
        creatingSpace={start.isPending}
        onNewSpace={(done) => start.mutate(undefined, { onSuccess: done })}
      />
    );
  }

  return (
    <Door
      hasSpace={Boolean(spaceId)}
      pending={start.isPending}
      failed={start.isError}
      onStart={startSpace}
      onContinue={() => setEntered(true)}
    />
  );
}
