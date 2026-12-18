import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState, type ReactNode } from "react";
import { useDemoState } from "@/app/_shared/api/queries";
import type { Snapshot } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { skyTimeOf, type SkyTime, type Weather } from "@/app/_shared/ui";
import { NEW_SPACE_NOW } from "./doorScript";
import { PanelBody, StartSpace } from "./PanelBody";
import { Together } from "./Together";
import { DoorJoin } from "./DoorJoin";
import { DESKTOP_QUERY, useMediaQuery } from "./useMediaQuery";
import styles from "./Console.module.css";

const TOGETHER = "together";

export type DoorScene = {
  night: Snapshot | undefined;
  time: SkyTime;
  weather: Weather;
  now: string;
};

export function Console({
  door,
  creatingSpace,
  startFailed,
  onStart,
  onNewSpace,
}: {
  door: (scene: DoorScene) => ReactNode;
  creatingSpace: boolean;
  startFailed: boolean;
  onStart: () => void;
  onNewSpace: (done: () => void) => void;
}) {
  const state = useDemoState();
  const hasSpace = useSession((session) => Boolean(session.spaceId));
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const isHost = useSession((session) => Boolean(session.sessions.host));
  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral([TOGETHER]).withOptions({ history: "push" }),
  );
  const [panelOpen, setPanelOpen] = useState(false);

  const snapshot = state.data?.data;
  const now = state.data?.now ?? NEW_SPACE_NOW;
  const time = skyTimeOf(now);
  const weather = snapshot?.rainy ? "rain" : "sun";

  const panel = (
    <PanelBody
      hasSpace={hasSpace}
      snapshot={snapshot}
      now={now}
      loadFailed={state.isError}
      reloading={state.isFetching}
      onReload={() => void state.refetch()}
      creatingSpace={creatingSpace}
      startFailed={startFailed}
      onStart={onStart}
      onNewSpace={onNewSpace}
    />
  );

  const fold = desktop ? null : (
    <details open={panelOpen} onToggle={(event) => setPanelOpen(event.currentTarget.open)}>
      <summary className={styles.summary}>
        {panelOpen ? "시연 조작판 닫기" : "시연 조작판 열기"}
      </summary>
      {panel}
    </details>
  );

  const phone = door({ night: snapshot, time, weather, now });

  if (view === TOGETHER) {
    return snapshot && isHost ? (
      <Together
        snapshot={snapshot}
        now={now}
        creatingSpace={creatingSpace}
        onNewSpace={onNewSpace}
        onDoor={() => void setView(null)}
      />
    ) : (
      <main className={styles.waiting} aria-label="시연 조작판">
        {isHost ? (
          panel
        ) : (
          <StartSpace pending={creatingSpace} failed={startFailed} onStart={onStart} />
        )}
      </main>
    );
  }

  const openTogether = () => {
    void setView(TOGETHER);
    if (!isHost && !creatingSpace) onStart();
  };

  if (!desktop) {
    return (
      <>
        {phone}
        <div className={styles.below}>{fold}</div>
      </>
    );
  }

  return (
    <div className={styles.door}>
      <button type="button" className={styles.panelToggle} onClick={openTogether}>
        한 번에 보기
      </button>
      {phone}
      <DoorJoin />
    </div>
  );
}
