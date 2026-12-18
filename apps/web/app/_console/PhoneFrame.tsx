import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { skyColors, type SkyTime, type Weather } from "@/app/_shared/ui";
import { useSession } from "@/app/_shared/session/store";
import { PhoneSkeleton } from "./PhoneSkeleton";
import type { Spot } from "./useStageView";
import styles from "./PhoneFrame.module.css";

export type FrameKind = "phone" | "tall" | "wide";

export type FrameLook = "" | "gray" | "dim";

const CLOCK = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Seoul",
});

const DATE = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  weekday: "long",
  timeZone: "Asia/Seoul",
});

function clockOf(now: string): string {
  const parts = CLOCK.formatToParts(new Date(now));
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")}`;
}

type Power = "off" | "waking" | "on";

function usePower(lit: boolean, screenReady: boolean) {
  const [power, setPower] = useState<Power>(lit ? "on" : "off");
  if (!lit && power !== "off") setPower("off");
  if (lit && screenReady && power === "off") setPower("waking");
  const finishWaking = () => setPower((now) => (now === "waking" ? "on" : now));
  return { power, finishWaking };
}

export function PhoneFrame({
  name,
  title,
  src,
  now,
  time,
  weather,
  beam,
  kind = "phone",
  look = "",
  visit = 0,
  lit = true,
  blocked = false,
  resting = false,
  spot = null,
  cover = null,
  settled = true,
}: {
  name: string;
  title: string;
  src: string;
  now: string;
  time: SkyTime;
  weather: Weather;
  beam: "owner" | "guest";
  kind?: FrameKind;
  look?: FrameLook;
  visit?: number;
  lit?: boolean;
  blocked?: boolean;
  resting?: boolean;
  spot?: Spot | null;
  cover?: ReactNode;
  settled?: boolean;
}) {
  const light = useSession((state) => state.light);
  const sky = skyColors(time, weather, light);
  const [loadedVisit, setLoadedVisit] = useState<number | null>(null);
  const { power, finishWaking } = usePower(lit, loadedVisit === visit);
  const [settledVisit, setSettledVisit] = useState<number | null>(null);
  if (settled && settledVisit !== visit) setSettledVisit(visit);
  const loading = settledVisit !== visit;
  const frameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (blocked) frameRef.current?.blur();
  }, [blocked]);
  return (
    <section className={styles.column}>
      <h2 className={styles.name}>{name}</h2>
      <div
        className={`${styles.phone} ${styles[kind]} ${look ? styles[look] : ""}`}
        data-beam={beam}
        data-power={power}
        data-loading={loading ? "true" : undefined}
        data-blocked={blocked ? "true" : undefined}
        data-resting={resting ? "true" : undefined}
        style={
          {
            "--top": sky.stops[0],
            "--top-ink": sky.ink,
            "--near": sky.glow[0],
            "--far": sky.glow[1],
          } as CSSProperties
        }
      >
        <p className={styles.bar} aria-hidden="true">
          {clockOf(now)}
        </p>
        <iframe
          ref={frameRef}
          key={visit}
          title={title}
          src={src}
          className={styles.frame}
          inert={power === "off" || blocked || cover !== null}
          onLoad={() => setLoadedVisit(visit)}
          onAnimationEnd={finishWaking}
        />
        <PhoneSkeleton time={time} weather={weather} light={light} loading={loading} />
        {cover}
        <i className={styles.veil} aria-hidden="true" />
        {spot?.uncovered && power !== "off" ? (
          <i
            className={styles.spot}
            style={{
              top: spot.top,
              left: spot.left,
              width: spot.width,
              height: spot.height,
              borderRadius: `max(14px, ${spot.radius})`,
            }}
            aria-hidden="true"
          />
        ) : null}
        <div className={styles.standby} aria-hidden="true">
          <p className={styles.date}>{DATE.format(new Date(now))}</p>
          <p className={styles.time}>{clockOf(now)}</p>
        </div>
        {power === "off" ? (
          <p className={styles.standbyNote}>{name} 휴대폰은 대기 중이에요</p>
        ) : null}
      </div>
    </section>
  );
}
