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
import { clockLabel, SHOP_NAMES } from "@/app/_shared/ui";
import type { Report, Timeline } from "@/app/_shared/api/types";
import { Fold } from "./Fold";
import { nightLabel } from "./night";
import styles from "./office.module.css";
import { ShopGlyph } from "./shopIcons";
import { openShopCountAt } from "./stair";
import { Tag } from "./Tag";

export type ScheduleMode = "plan" | "live" | "morning";

type Spans = Timeline["shops"][number]["open_spans"];
type Marker = { at: number; shopId: string };

const AXIS = ["10시", "10시 반", "11시", "11시 반", "자정"];
const HALF_HOUR_MS = 30 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const NIGHT_MINUTES_PER_SECOND = 9;
const SLOW_MINUTES_PER_SECOND = 3;
const LINE_ELBOW = 9;
const LINE_LIFT = 4;

function nameOf(report: Report, shopId: string): string {
  return (
    report.confirmed_shops.find((shop) => shop.id === shopId)?.name ??
    SHOP_NAMES[shopId]?.name ??
    "가게"
  );
}

function spanText(span: Spans[number]): string {
  const from = clockLabel(span.from);
  if (span.to === null) return `${from}부터 지금까지`;
  const to = clockLabel(span.to);
  return from === to ? `${from}에 잠깐` : `${from}부터 ${to}까지`;
}

function spansText(shop: Timeline["shops"][number]): string {
  if (shop.open_spans.length === 0) return "열지 않았어요";
  return shop.open_spans.map(spanText).join(", ");
}

function firstMarker(timeline: Timeline, type: string, notBefore = -Infinity): Marker | null {
  const found = timeline.events
    .filter((event) => event.type === type && Date.parse(event.at) >= notBefore)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
  return found ? { at: Date.parse(found.at), shopId: found.shop_id } : null;
}

type Geometry = {
  path: string | null;
  nowLeft: number;
  nowTop: number;
  nowHeight: number;
  trackLeft: number;
  trackWidth: number;
};

const NO_GEOMETRY: Geometry = {
  path: null,
  nowLeft: 0,
  nowTop: 0,
  nowHeight: 0,
  trackLeft: 0,
  trackWidth: 0,
};

function prefersStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function NightSchedule({
  night,
  report,
  timeline,
  now,
  mode,
}: {
  night: string;
  report: Report;
  timeline: Timeline;
  now: string;
  mode: ScheduleMode;
}) {
  const fromMs = Date.parse(timeline.from);
  const toMs = Date.parse(timeline.to);
  const span = toMs - fromMs;
  const operating = report.phase === "operating";
  const limitMs = operating ? Math.min(toMs, Math.max(fromMs, Date.parse(now))) : toMs;
  const planned = mode === "plan";
  const scrubbable = mode === "live" && limitMs > fromMs;

  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const shownMs = Math.min(scrubbed ?? limitMs, limitMs);
  const pct = (ms: number) => `${((ms - fromMs) / span) * 100}%`;

  const { miss, route, came } = useMemo(() => {
    const first = firstMarker(timeline, "unmet");
    return {
      miss: first,
      route: first ? firstMarker(timeline, "route", first.at) : null,
      came: first ? firstMarker(timeline, "alternative_arrive", first.at) : null,
    };
  }, [timeline]);
  const missingShown = miss !== null && shownMs >= miss.at && !planned;
  const cameShown = came !== null && shownMs >= came.at && !planned;
  const joined = miss !== null && came !== null && shownMs > (route?.at ?? miss.at);
  const joinProgress =
    miss && came
      ? Math.min(
          1,
          Math.max(0, (shownMs - (route?.at ?? miss.at)) / (came.at - (route?.at ?? miss.at) || 1)),
        )
      : 0;

  const frame = useRef<HTMLDivElement>(null);
  const axis = useRef<HTMLDivElement>(null);
  const lanes = useRef<Record<string, HTMLDivElement | null>>({});
  const [geometry, setGeometry] = useState<Geometry>(NO_GEOMETRY);

  useLayoutEffect(() => {
    const box = frame.current;
    if (!box || planned) return;
    const measure = () => {
      const base = box.getBoundingClientRect();
      const laneBoxes = timeline.shops
        .map((shop) => lanes.current[shop.id]?.getBoundingClientRect())
        .filter((rect): rect is DOMRect => rect !== undefined);
      const first = laneBoxes[0];
      const last = laneBoxes[laneBoxes.length - 1];
      const axisBottom = axis.current?.getBoundingClientRect().bottom ?? base.top;
      if (!first || !last) return;
      const trackLeft = first.left - base.left;
      const point = (marker: Marker): [number, number] | null => {
        const rect = lanes.current[marker.shopId]?.getBoundingClientRect();
        if (!rect) return null;
        return [
          rect.left - base.left + (rect.width * (marker.at - fromMs)) / span,
          rect.top - base.top + rect.height / 2,
        ];
      };
      const from = miss ? point(miss) : null;
      const to = came ? point(came) : null;
      const next: Geometry = {
        path:
          from && to
            ? `M${from[0]} ${from[1] + LINE_ELBOW}C${from[0]} ${to[1] - LINE_LIFT} ${from[0]} ${to[1]} ${Math.max(from[0], to[0] - LINE_ELBOW)} ${to[1]}`
            : null,
        nowLeft: trackLeft + (first.width * (shownMs - fromMs)) / span,
        nowTop: axisBottom - base.top,
        nowHeight: last.bottom - axisBottom + 6,
        trackLeft,
        trackWidth: first.width,
      };
      setGeometry((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    window.addEventListener("beforeprint", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", measure);
    };
  }, [timeline, planned, shownMs, fromMs, span, miss, came]);

  useEffect(() => {
    if (!playing) return;
    const slowFrom = miss?.at ?? Infinity;
    const slowTo = came?.at ?? -Infinity;
    let last = performance.now();
    let cursor = shownMs >= limitMs ? fromMs : shownMs;
    let raf = 0;
    const step = (time: number) => {
      const rate =
        cursor > slowFrom && cursor < slowTo ? SLOW_MINUTES_PER_SECOND : NIGHT_MINUTES_PER_SECOND;
      cursor = Math.min(limitMs, cursor + ((time - last) / 1000) * rate * MINUTE_MS);
      last = time;
      setScrubbed(cursor);
      if (cursor >= limitMs) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 재생 중에는 시작 시점의 값만 쓴다
  }, [playing]);

  function togglePlay() {
    if (playing) return setPlaying(false);
    if (!prefersStill()) return setPlaying(true);
    const stops = [
      ...timeline.events.map((event) => Date.parse(event.at)),
      ...timeline.shops.flatMap((shop) => shop.open_spans.map((s) => Date.parse(s.from))),
      limitMs,
    ]
      .filter((ms) => ms > shownMs && ms <= limitMs)
      .sort((a, b) => a - b);
    setScrubbed(stops[0] ?? fromMs);
  }

  const minutes = Math.round((limitMs - fromMs) / MINUTE_MS);
  const nowMinutes = Math.round((shownMs - fromMs) / MINUTE_MS);
  const nowClock = clockLabel(new Date(shownMs).toISOString());
  const nowShift =
    geometry.trackWidth > 0 && (geometry.trackWidth * (shownMs - fromMs)) / span < 40
      ? 10
      : geometry.trackWidth > 0 &&
          (geometry.trackWidth * (shownMs - fromMs)) / span > geometry.trackWidth - 50
        ? 90
        : 50;

  return (
    <>
      <section className={styles.night} aria-labelledby="night-title">
        <div className={styles.hd}>
          <h2 id="night-title">{nightLabel(night)}</h2>
          <p>
            {mode === "live" ? "아래에서 시각을 옮겨 볼 수 있어요" : "밤 10시부터 자정까지"}{" "}
            <Tag kind="fake" />
          </p>
        </div>
        <div className={styles.tl} ref={frame}>
          <div className={styles.ax} ref={axis} aria-hidden="true">
            {AXIS.map((label, index) => (
              <span key={label} style={{ left: `${(index / (AXIS.length - 1)) * 100}%` }}>
                {label}
              </span>
            ))}
          </div>
          {timeline.shops.map((shop) => {
            const kind = SHOP_NAMES[shop.id]?.kind;
            const lastOrderMs = Date.parse(lastOrderIso(timeline, shop.last_order));
            const planStart = planned
              ? fromMs
              : shop.open_spans.length
                ? Math.min(...shop.open_spans.map((s) => Date.parse(s.from)))
                : fromMs;
            return (
              <ShopLaneRow
                key={shop.id}
                name={nameOf(report, shop.id)}
                kind={kind}
                note={`${clockLabel(shop.last_order)} 마감`}
                register={(element) => {
                  lanes.current[shop.id] = element;
                }}
                track={
                  <>
                    <i
                      className={styles.pl}
                      style={
                        {
                          "--a": pct(Math.max(fromMs, planStart)),
                          "--b": pct(Math.min(toMs, lastOrderMs)),
                        } as CSSProperties
                      }
                    />
                    {planned ? (
                      <span className={styles.tx} style={{ left: 14 }}>
                        {clockLabel(shop.last_order)}까지 주문
                      </span>
                    ) : (
                      shop.open_spans.map((open) => {
                        const start = Date.parse(open.from);
                        const end = open.to === null ? limitMs : Date.parse(open.to);
                        const reveal = Math.max(
                          0,
                          Math.min(1, (shownMs - start) / (end - start || 1)),
                        );
                        return (
                          <i
                            key={open.from}
                            className={styles.on}
                            style={
                              {
                                "--a": pct(start),
                                "--b": pct(Math.min(end, toMs)),
                                "--cut": `${(1 - reveal) * 100}%`,
                              } as CSSProperties
                            }
                          />
                        );
                      })
                    )}
                  </>
                }
              >
                {!planned && miss?.shopId === shop.id && missingShown ? (
                  <>
                    <span className={styles.pt} style={{ left: pct(miss.at) }} />
                    <span
                      className={`${styles.tx} ${styles.bg}`}
                      style={{ left: `calc(${pct(miss.at)} + 18px)` }}
                    >
                      {reasonText(timeline, miss)}, 1팀 놓침
                    </span>
                  </>
                ) : null}
                {!planned && came?.shopId === shop.id && cameShown ? (
                  <>
                    <span className={`${styles.pt} ${styles.go}`} style={{ left: pct(came.at) }} />
                    <span
                      className={`${styles.tx} ${styles.bg}`}
                      style={{ left: `calc(${pct(came.at)} + 18px)` }}
                    >
                      이어받음
                    </span>
                  </>
                ) : null}
              </ShopLaneRow>
            );
          })}
          {planned ? null : (
            <>
              <p className={styles.cl}>주문할 수 있는 가게</p>
              <div className={`${styles.ax} ${styles.cnt}`}>
                {AXIS.map((label, index) => {
                  const at = fromMs + index * HALF_HOUR_MS;
                  const count = openShopCountAt(timeline, at, limitMs);
                  return (
                    <span
                      key={label}
                      style={{
                        left: `${(index / (AXIS.length - 1)) * 100}%`,
                        opacity: at <= shownMs ? 1 : 0,
                      }}
                    >
                      <span className={styles.srOnly}>
                        {clockLabel(new Date(at).toISOString())}{" "}
                      </span>
                      {count === null ? "" : `${count}곳`}
                    </span>
                  );
                })}
              </div>
              <svg
                className={styles.ln}
                aria-hidden="true"
                style={{ display: joined && geometry.path ? undefined : "none" }}
              >
                <path
                  d={geometry.path ?? undefined}
                  pathLength={1}
                  style={{ "--p": joinProgress } as CSSProperties}
                />
              </svg>
              {mode === "live" ? (
                <span
                  className={styles.nowl}
                  aria-hidden="true"
                  style={{
                    left: geometry.nowLeft - 1,
                    top: geometry.nowTop,
                    height: geometry.nowHeight,
                  }}
                >
                  <b style={{ transform: `translateX(-${nowShift}%)` }}>{nowClock}</b>
                </span>
              ) : null}
            </>
          )}
        </div>
        {scrubbable ? (
          <div className={`${styles.ctl} ${styles.noprint}`}>
            <button type="button" className={`${styles.bt} ${styles.main}`} onClick={togglePlay}>
              {playing ? "멈추기" : "밤 돌려 보기"}
            </button>
            <label>
              <span className={styles.srOnly}>시각 옮기기</span>
              <input
                type="range"
                min={0}
                max={minutes}
                value={nowMinutes}
                aria-valuetext={nowClock}
                onChange={(event) => {
                  setPlaying(false);
                  setScrubbed(fromMs + Number(event.target.value) * MINUTE_MS);
                }}
              />
            </label>
          </div>
        ) : null}
        <div className={styles.key}>
          {planned ? (
            <span>
              <i className={styles.keyPlan} />
              주문받기로 약속한 시간. 창 하나가 10분이에요
            </span>
          ) : (
            <>
              <span>
                <i />
                주문할 수 있던 시간. 창 하나가 10분이에요
              </span>
              <span>
                <i className={styles.keyPlan} />
                {mode === "live" ? "약속했지만 아직이거나 만석" : "약속했지만 만석"}
              </span>
              <span>
                <i className={styles.keyMiss} />
                놓친 손님
              </span>
              <span>
                <i className={styles.keyCame} />
                이어받은 손님
              </span>
            </>
          )}
        </div>
      </section>
      <Fold summary="시간표를 표로 보기">
        <table className={styles.tbl} aria-label="가게별 주문 시간표">
          <thead>
            <tr>
              <th>가게</th>
              <th>주문할 수 있던 때</th>
              <th>마지막 주문</th>
            </tr>
          </thead>
          <tbody>
            {timeline.shops.map((shop) => (
              <tr key={shop.id}>
                <th scope="row">{nameOf(report, shop.id)}</th>
                <td>{spansText(shop)}</td>
                <td>{clockLabel(shop.last_order)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Fold>
    </>
  );
}

function lastOrderIso(timeline: Timeline, clock: string): string {
  const [hour, minute] = clock.split(":").map(Number);
  const base = new Date(Date.parse(timeline.from));
  const seoul = new Date(base.getTime() + 9 * 60 * MINUTE_MS);
  const day = Date.UTC(seoul.getUTCFullYear(), seoul.getUTCMonth(), seoul.getUTCDate());
  let ms = day + (hour * 60 + minute) * MINUTE_MS - 9 * 60 * MINUTE_MS;
  if (ms < Date.parse(timeline.from)) ms += 24 * 60 * MINUTE_MS;
  return new Date(ms).toISOString();
}

function reasonText(timeline: Timeline, marker: Marker): string {
  const event = timeline.events.find(
    (item) => item.type === "unmet" && Date.parse(item.at) === marker.at,
  );
  if (event?.reason === "full") return "만석";
  if (event?.reason === "closed") return "마감";
  if (event?.reason === "soldout") return "재료 소진";
  return "놓침";
}

function ShopLaneRow({
  name,
  kind,
  note,
  register,
  track,
  children,
}: {
  name: string;
  kind: string | undefined;
  note: string;
  register: (element: HTMLDivElement | null) => void;
  track: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className={styles.nm}>
        <ShopGlyph kind={kind} />
        <div>
          {name}
          <small>{note}</small>
        </div>
      </div>
      <div className={styles.trw} ref={register}>
        <div className={styles.tr}>{track}</div>
        {children}
      </div>
    </>
  );
}
