import { useState } from "react";
import { useDemoState } from "@/app/_shared/api/queries";
import { useSession } from "@/app/_shared/session/store";
import { PhoneScreen, skyTimeOf, skyVars } from "@/app/_shared/ui";
import { Answers } from "./Answers";
import { DOOR_NOW } from "./Door";
import { PanelBody } from "./PanelBody";
import { useMediaQuery, WIDE_PANEL_QUERY } from "./useMediaQuery";
import styles from "./Console.module.css";

export function Console({
  creatingSpace,
  onNewSpace,
}: {
  creatingSpace: boolean;
  onNewSpace: (done: () => void) => void;
}) {
  const state = useDemoState();
  const light = useSession((session) => session.light);
  const wide = useMediaQuery(WIDE_PANEL_QUERY);
  const [folded, setFolded] = useState(false);

  const snapshot = state.data?.data;
  const now = state.data?.now ?? DOOR_NOW;
  const time = skyTimeOf(now);
  const weather = snapshot?.rainy ? "rain" : "sun";

  const panel = (
    <PanelBody
      snapshot={snapshot}
      now={now}
      loadFailed={state.isError}
      reloading={state.isFetching}
      onReload={() => void state.refetch()}
      creatingSpace={creatingSpace}
      onNewSpace={onNewSpace}
    />
  );

  const phone = (
    <PhoneScreen time={time} weather={weather} now={now} label="말하는 밤골목 조작판">
      <Answers />
      {wide ? null : (
        <details
          className={styles.fold}
          open={folded}
          onToggle={(event) => setFolded(event.currentTarget.open)}
        >
          <summary className={styles.summary}>
            {folded ? "시연 조작판 닫기" : "시연 조작판 열기"}
          </summary>
          {panel}
        </details>
      )}
    </PhoneScreen>
  );

  if (!wide) return phone;

  return (
    <div className={styles.wide} style={skyVars(time, weather, light)}>
      <div className={styles.phone}>{phone}</div>
      <section className={styles.panel} aria-label="시연 조작판">
        <h2 className={styles.title}>시연 조작판</h2>
        {panel}
      </section>
    </div>
  );
}
