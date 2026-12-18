import { useState, type ReactNode } from "react";
import { useDemoState } from "@/app/_shared/api/queries";
import type { Snapshot } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { PhoneScreen, skyTimeOf, skyVars } from "@/app/_shared/ui";
import { NEW_SPACE_NOW } from "./doorScript";
import { PanelBody } from "./PanelBody";
import { useMediaQuery, WIDE_PANEL_QUERY } from "./useMediaQuery";
import styles from "./Console.module.css";

const PANEL_ID = "console-panel";

export function Console({
  talk,
  dock,
  creatingSpace,
  startFailed,
  onStart,
  onNewSpace,
}: {
  talk: (night: Snapshot | undefined) => ReactNode;
  dock?: ReactNode;
  creatingSpace: boolean;
  startFailed: boolean;
  onStart: () => void;
  onNewSpace: (done: () => void) => void;
}) {
  const state = useDemoState();
  const hasSpace = useSession((session) => Boolean(session.spaceId));
  const light = useSession((session) => session.light);
  const wide = useMediaQuery(WIDE_PANEL_QUERY);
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

  const phone = (
    <PhoneScreen time={time} weather={weather} now={now} label="말하는 밤골목 첫 화면" dock={dock}>
      {talk(snapshot)}
      {wide ? null : (
        <details
          className={styles.fold}
          open={panelOpen}
          onToggle={(event) => setPanelOpen(event.currentTarget.open)}
        >
          <summary className={styles.summary}>
            {panelOpen ? "시연 조작판 닫기" : "시연 조작판 열기"}
          </summary>
          {panel}
        </details>
      )}
    </PhoneScreen>
  );

  if (!wide) return phone;

  return (
    <div
      className={`${styles.wide} ${panelOpen ? styles.withPanel : ""}`}
      style={skyVars(time, weather, light)}
    >
      <button
        type="button"
        className={styles.panelToggle}
        aria-expanded={panelOpen}
        aria-controls={PANEL_ID}
        onClick={() => setPanelOpen((open) => !open)}
      >
        {panelOpen ? "시연 조작판 닫기" : "시연 조작판 열기"}
      </button>
      <div className={styles.phone}>{phone}</div>
      {panelOpen ? (
        <section id={PANEL_ID} className={styles.panel} aria-label="시연 조작판">
          <h2 className={styles.title}>시연 조작판</h2>
          {panel}
        </section>
      ) : null}
    </div>
  );
}
