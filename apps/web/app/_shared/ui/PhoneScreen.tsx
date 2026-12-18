"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useSession } from "@/app/_shared/session/store";
import glass from "./glass.module.css";
import { Icon, type IconName } from "./Icon";
import { clockLabel } from "./format";
import { ENTER, LEAVE } from "./motion";
import { DEFAULT_SHEET_PX, SheetHeightContext } from "./sheet";
import { skyVars, type SkyTime, type Weather } from "./sky";
import { SwappedContent } from "./Swap";
import styles from "./PhoneScreen.module.css";

const WEATHER_WORDS: Record<Weather, string> = {
  sun: "맑음",
  cloud: "흐림",
  rain: "비",
  snow: "눈",
};

function weatherIcon(time: SkyTime, weather: Weather): IconName {
  if (weather === "sun") return time === "night" ? "달" : "해";
  if (weather === "cloud") return time === "night" ? "밤구름" : "구름";
  return weather === "rain" ? "비" : "눈";
}

function LightToggle() {
  const light = useSession((state) => state.light);
  const toggleLight = useSession((state) => state.toggleLight);
  return (
    <button type="button" className={`${glass.glass} ${styles.pill}`} onClick={toggleLight}>
      <Icon name={light ? "달" : "해"} />
      {light ? "어둡게" : "밝게"}
    </button>
  );
}

const DOCK_RADIUS_PX = 40;

function useDockHeight(enabled: boolean) {
  const dockRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const dock = dockRef.current;
    if (!enabled || !dock) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      const box = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      const margin = parseFloat(getComputedStyle(entry.target).marginBottom) || 0;
      setHeight(Math.ceil(box + margin));
    });
    observer.observe(dock);
    return () => observer.disconnect();
  }, [enabled]);
  return { dockRef, height };
}

export function PhoneScreen({
  time,
  weather,
  now,
  actions,
  dock,
  map,
  label,
  contentKey,
  children,
}: {
  time: SkyTime;
  weather: Weather;
  now: string;
  actions?: ReactNode;
  dock?: ReactNode;
  map?: ReactNode;
  label: string;
  contentKey?: string;
  children: ReactNode;
}) {
  const light = useSession((state) => state.light);
  const { dockRef, height: sheet } = useDockHeight(Boolean(map && dock));
  const style = {
    ...skyVars(time, weather, light),
    ...(sheet === null ? {} : { "--sheet": `${sheet}px` }),
  } as CSSProperties;
  return (
    <SheetHeightContext.Provider value={sheet ?? DEFAULT_SHEET_PX}>
      <div className={`${styles.screen} ${map ? styles.withMap : ""}`} style={style}>
        <div className={styles.air} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <AnimatePresence>
          {map ? (
            <m.div
              key="map"
              className={styles.map}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: ENTER }}
              exit={{ opacity: 0, transition: LEAVE }}
            >
              {map}
            </m.div>
          ) : null}
        </AnimatePresence>
        <header className={styles.top}>
          <span className={styles.weather}>
            <Icon name={weatherIcon(time, weather)} />
            {WEATHER_WORDS[weather]}
            <small>{clockLabel(now)}</small>
          </span>
          <div className={styles.actions}>
            {time === "night" ? <LightToggle /> : null}
            {actions}
          </div>
        </header>
        <m.main layoutScroll aria-label={label} className={styles.body}>
          <AnimatePresence mode="popLayout" initial={false}>
            <SwappedContent key={contentKey ?? "screen"}>{children}</SwappedContent>
          </AnimatePresence>
        </m.main>
        {dock ? (
          <m.div
            ref={dockRef}
            layout
            transition={ENTER}
            className={`${glass.glass} ${styles.dock}`}
            style={{ borderRadius: DOCK_RADIUS_PX }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <SwappedContent key={contentKey ?? "dock"} pinned className={styles.dockContent}>
                {dock}
              </SwappedContent>
            </AnimatePresence>
          </m.div>
        ) : null}
      </div>
    </SheetHeightContext.Provider>
  );
}
