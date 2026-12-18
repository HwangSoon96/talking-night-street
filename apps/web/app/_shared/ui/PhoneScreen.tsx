"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useSession } from "@/app/_shared/session/store";
import glass from "./glass.module.css";
import { Icon, type IconName } from "./Icon";
import { Pill } from "./Pill";
import { SKY_FADE, type Entrance } from "./motion";
import { DEFAULT_SHEET_PX, SheetHeightContext } from "./sheet";
import { mix, skyColors, skyVars, type SkyTime, type Weather } from "./sky";
import { SwappedContent } from "./Swap";
import { ScreenKindContext, useScreenLayout } from "./useScreenLayout";
import styles from "./PhoneScreen.module.css";

export type ScreenRole = "guest" | "owner" | "door";

export type DockTone = "glass" | "bare";

const WEATHER_WORDS: Record<Weather, string> = {
  sun: "맑아요",
  cloud: "흐려요",
  rain: "비가 와요",
  snow: "눈이 와요",
};

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const MAP_DEEP = "#0B1440";

function weatherIcon(time: SkyTime, weather: Weather): IconName {
  if (weather === "sun") return time === "night" ? "달" : "해";
  if (weather === "cloud") return time === "night" ? "밤구름" : "구름";
  return weather === "rain" ? "비" : "눈";
}

function seoulMinutes(iso: string): number | null {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  const shifted = new Date(at + SEOUL_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

function LightToggle() {
  const light = useSession((state) => state.light);
  const toggleLight = useSession((state) => state.toggleLight);
  return (
    <Pill compact icon={light ? "달" : "해"} onClick={toggleLight}>
      {light ? "어둡게" : "밝게"}
    </Pill>
  );
}

function StatusClock({ now }: { now: string }) {
  const minutes = seoulMinutes(now);
  return (
    <div
      className={styles.status}
      aria-hidden="true"
      style={minutes === null ? undefined : ({ "--t1": minutes } as CSSProperties)}
    />
  );
}

function SkyLayer({ vars }: { vars: CSSProperties }) {
  return (
    <m.div
      className={styles.sky}
      style={vars}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: SKY_FADE }}
      exit={{ opacity: 0.99, transition: SKY_FADE }}
      aria-hidden="true"
    >
      <div className={styles.air}>
        <i />
        <i />
        <i />
        <i />
      </div>
    </m.div>
  );
}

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

export type PhoneScreenProps = {
  time: SkyTime;
  weather: Weather;
  now: string;
  label: string;
  role?: ScreenRole;
  entrance?: Entrance;
  contentKey?: string;
  framed?: boolean;
  fill?: boolean;
  lead?: ReactNode;
  actions?: ReactNode;
  dock?: ReactNode;
  dockTone?: DockTone;
  map?: ReactNode;
  mapControl?: ReactNode;
  children?: ReactNode;
};

export function PhoneScreen({
  time,
  weather,
  now,
  label,
  role = "guest",
  entrance = "",
  contentKey,
  framed = false,
  fill = false,
  lead,
  actions,
  dock,
  dockTone = "glass",
  map,
  mapControl,
  children,
}: PhoneScreenProps) {
  const light = useSession((state) => state.light);
  const { kind, zoom } = useScreenLayout(framed);
  const { dockRef, height: sheet } = useDockHeight(Boolean(map && dock));
  const bodyRef = useRef<HTMLDivElement>(null);
  const moon = light && time === "night";
  const swapKey = contentKey ?? "screen";
  const skySignature = `${time}-${weather}-${light}`;
  const [track, setTrack] = useState({ sky: skySignature, key: swapKey, changed: false });
  if (track.sky !== skySignature || track.key !== swapKey) {
    setTrack({ sky: skySignature, key: swapKey, changed: track.sky !== skySignature });
  }
  const skyChanged = track.changed;
  const skyStyle = useMemo(() => skyVars(time, weather, light), [time, weather, light]);
  const mapColor = useMemo(() => {
    const deep = skyColors(time, weather, light).stops[1];
    return moon ? deep : mix(deep, MAP_DEEP, 0.22);
  }, [time, weather, light, moon]);
  const rootStyle = {
    ...skyStyle,
    ...(map ? { "--mapc": mapColor } : {}),
    ...(sheet === null ? {} : { "--sheet": `${sheet}px` }),
    ...(zoom === 1 ? {} : { zoom }),
  } as CSSProperties;
  const split = kind === "wide" && !map;
  const dockLeads = role !== "door";

  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [swapKey]);

  const bare = dockTone === "bare";
  const dockClasses = [styles.dock, bare ? styles.bare : glass.glass, map ? styles.sheet : ""]
    .filter(Boolean)
    .join(" ");

  const weatherNode = (
    <span className={styles.weather}>
      <Icon name={weatherIcon(time, weather)} />
      {WEATHER_WORDS[weather]}
    </span>
  );
  const lamp = time === "night" ? <LightToggle /> : null;
  const content = (
    <>
      {lead}
      {children}
    </>
  );
  const dockData: Record<`data-${string}`, string> = bare
    ? { "data-dock": "true", "data-bare": "true" }
    : { "data-dock": "true" };
  const wrap = `${styles.content} ${fill ? styles.fill : ""}`;

  return (
    <SheetHeightContext.Provider value={sheet ?? DEFAULT_SHEET_PX}>
      <ScreenKindContext.Provider value={kind}>
        <div
          className={styles.screen}
          style={rootStyle}
          data-screen={role}
          data-in={entrance}
          data-kind={kind === "phone" ? undefined : kind}
          data-framed={framed ? "true" : undefined}
          data-live={map ? "true" : undefined}
          data-lt={moon ? "true" : undefined}
          data-docked={dock ? "true" : undefined}
        >
          <AnimatePresence initial={false}>
            <SkyLayer key={skySignature} vars={skyStyle} />
          </AnimatePresence>
          {map ? <div className={styles.map}>{map}</div> : null}
          {framed ? <StatusClock now={now} /> : null}
          <header className={styles.top}>
            {map ? (
              <span className={`${glass.glass} ${styles.weatherPill}`}>{weatherNode}</span>
            ) : (
              weatherNode
            )}
            {role === "owner" ? (
              <>
                {lamp ? <span className={styles.ownerLamp}>{lamp}</span> : null}
                <div className={styles.actions}>{actions}</div>
              </>
            ) : (
              <div className={styles.actions}>
                {lamp}
                {actions}
              </div>
            )}
          </header>
          <m.main
            ref={bodyRef}
            layoutScroll
            aria-label={label}
            className={`${styles.body} ${split ? styles.split : ""}`}
          >
            {split ? (
              <>
                <AnimatePresence mode="popLayout" initial={false}>
                  <SwappedContent
                    key={`lead-${swapKey}`}
                    skyChanged={skyChanged}
                    style={skyStyle}
                    className={styles.column}
                    data={{ "data-column": "lead" }}
                  >
                    {lead}
                    {dockLeads && dock ? (
                      <div className={dockClasses} {...dockData}>
                        {dock}
                      </div>
                    ) : null}
                  </SwappedContent>
                </AnimatePresence>
                <AnimatePresence mode="popLayout" initial={false}>
                  <SwappedContent
                    key={`main-${swapKey}`}
                    skyChanged={skyChanged}
                    style={skyStyle}
                    className={styles.column}
                    data={{ "data-column": "main" }}
                  >
                    {children}
                    {!dockLeads && dock ? (
                      <div className={dockClasses} {...dockData}>
                        {dock}
                      </div>
                    ) : null}
                  </SwappedContent>
                </AnimatePresence>
              </>
            ) : (
              <AnimatePresence mode="popLayout" initial={false}>
                <SwappedContent
                  key={swapKey}
                  skyChanged={skyChanged}
                  style={skyStyle}
                  className={wrap}
                  data={fill ? { "data-fill": "true" } : undefined}
                >
                  {content}
                </SwappedContent>
              </AnimatePresence>
            )}
          </m.main>
          {mapControl}
          {dock && !split ? (
            <div ref={dockRef} className={styles.dockSlot}>
              <AnimatePresence mode="popLayout" initial={false}>
                <SwappedContent
                  key={swapKey}
                  skyChanged={skyChanged}
                  style={skyStyle}
                  className={dockClasses}
                  data={dockData}
                >
                  {dock}
                </SwappedContent>
              </AnimatePresence>
            </div>
          ) : null}
        </div>
      </ScreenKindContext.Provider>
    </SheetHeightContext.Provider>
  );
}
