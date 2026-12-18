import { useState, type ReactNode } from "react";
import { useDemoState } from "@/app/_shared/api/queries";
import type { Phase } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { PhoneScreen, skyTimeOf, skyVars } from "@/app/_shared/ui";
import { DOOR_NOW } from "./doorScript";
import { PanelBody } from "./PanelBody";
import { useMediaQuery, WIDE_PANEL_QUERY } from "./useMediaQuery";
import styles from "./Console.module.css";

const DOOR_TIME = skyTimeOf(DOOR_NOW);
const DOOR_WEATHER = "sun";
const PANEL_ID = "console-panel";

export function Console({
  talk,
  dock,
  creatingSpace,
  startFailed,
  onStart,
  onNewSpace,
}: {
  talk: (phase: Phase | undefined) => ReactNode;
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

  const panel = (
    <PanelBody
      hasSpace={hasSpace}
      snapshot={snapshot}
      now={state.data?.now ?? DOOR_NOW}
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
    <PhoneScreen
      time={DOOR_TIME}
      weather={DOOR_WEATHER}
      now={DOOR_NOW}
      label="말하는 밤골목 첫 화면"
      dock={dock}
    >
      {talk(snapshot?.phase)}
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
      style={skyVars(DOOR_TIME, DOOR_WEATHER, light)}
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
