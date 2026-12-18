import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "motion/react";
import Image from "next/image";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { ApiError } from "@/app/_shared/api/client";
import { useStep } from "@/app/_shared/api/mutations";
import type { Envelope, Snapshot, Step } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP, useSession } from "@/app/_shared/session/store";
import { START_OVER_LABEL, isStartOverRequest } from "@/app/_shared/startOverRequest";
import { ConfirmSheet, RetryNotice, skyTimeOf } from "@/app/_shared/ui";
import { AlleyStepper } from "./AlleyStepper";
import { CounterQr } from "./CounterQr";
import { Footnote } from "./Footnote";
import { guidanceOf, TURN_LABEL, type Turn } from "./guidance";
import { CROWD_BUSY, canWait } from "./phase";
import { HandoffStream } from "./HandoffStream";
import { OfficeFrame } from "./OfficeFrame";
import { PhoneFrame, type FrameKind, type FrameLook } from "./PhoneFrame";
import { endNightAfterArrival, playScene } from "./playScene";
import { refreshAfterScene } from "./refreshAfterScene";
import {
  currentScene,
  hasGuestsArriving,
  GUEST_HOME,
  guestAddress,
  losesRecord,
  ownerAddress,
  planScene,
  type SceneId,
} from "./scenes";
import { useAdvanceAfterReading } from "./useAdvanceAfterReading";
import { useCrowdOnOpening } from "./useCrowdOnOpening";
import { useHandoff } from "./useHandoff";
import { useMediaQuery } from "./useMediaQuery";
import { useRestingPhone } from "./useRestingPhone";
import { useStageView } from "./useStageView";
import { useWalkWindow } from "./useWalkWindow";
import { hasLeftForAlternative, waitOf } from "./waits";
import { SceneRibbon } from "./SceneRibbon";
import styles from "./Together.module.css";

type Device = "phone" | "owner" | "guest";

type Tab = "owner" | "guest";

const TABS: readonly { id: Tab; label: string }[] = [
  { id: "owner", label: "사장님" },
  { id: "guest", label: "손님" },
];

const TABLET_QUERY = "(min-width: 821px)";
const NARROW_FIT = { minZoom: 0.62, height: 850, margin: 56 } as const;
const TABLET_SIZE = { wide: [1044, 810], tall: [788, 1044] } as const;
const PHONE_PX = 382;
const PHONE_GAP_PX = 72;
const PHONES_PX = PHONE_PX * 2 + PHONE_GAP_PX;
const OFFICE_PX = 1066;
const FLOOR_PX = 48;
const ALLEY_QUERY = "(min-width: 1001px)";
const ALLEY_ROOM_PX = 168;
const UNAVAILABLE = new Set(["full", "soldout", "closed", "cancelled"]);

function fitZoom(stage: HTMLElement, tablet: Device, tall: boolean, columns: number): number {
  if (window.innerWidth < 821) return 1;
  const stageTop = stage.getBoundingClientRect().top + window.scrollY;
  const below = window.innerHeight - stageTop - FLOOR_PX;
  if (tablet !== "phone") {
    const [width, height] = tall ? TABLET_SIZE.tall : TABLET_SIZE.wide;
    return Math.max(
      0.5,
      Math.min(1, (window.innerWidth - 40) / (width + PHONE_GAP_PX + PHONE_PX), below / height),
    );
  }
  const margin = window.matchMedia(ALLEY_QUERY).matches ? ALLEY_ROOM_PX * 2 : NARROW_FIT.margin;
  const room = (window.innerWidth - margin) / columns;
  return Math.max(NARROW_FIT.minZoom, Math.min(1, room, below / NARROW_FIT.height));
}

function useStageFit(
  stage: RefObject<HTMLElement | null>,
  tablet: Device,
  tall: boolean,
  columns: number,
): number {
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const fit = () => {
      if (stage.current) setZoom(fitZoom(stage.current, tablet, tall, columns));
    };
    fit();
    window.addEventListener("resize", fit);
    const page = stage.current?.parentElement;
    const observer = new ResizeObserver(fit);
    if (page) observer.observe(page);
    return () => {
      window.removeEventListener("resize", fit);
      observer.disconnect();
    };
  }, [stage, tablet, tall, columns]);
  return zoom;
}

function useStillAir(root: RefObject<HTMLElement | null>, still: boolean) {
  useEffect(() => {
    if (!still) return;
    const drifting = () =>
      [...(root.current?.querySelectorAll("iframe") ?? [])].flatMap((frame) =>
        (frame.contentDocument?.getAnimations() ?? []).filter((animation) =>
          (animation as CSSAnimation).animationName?.includes("drift"),
        ),
      );
    const hold = () => drifting().forEach((animation) => animation.pause());
    hold();
    const timer = window.setInterval(hold, 400);
    return () => {
      window.clearInterval(timer);
      drifting().forEach((animation) => animation.play());
    };
  }, [root, still]);
}

function Tool({
  pressed,
  disabled,
  onClick,
  children,
}: {
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

type Play = { id: SceneId; arrived?: boolean };

function useScenePlayer(onPlayed: (id: SceneId) => void) {
  const queryClient = useQueryClient();
  return useMutation<Envelope<Snapshot>, ApiError, Play>({
    mutationFn: ({ id, arrived }) => (arrived ? endNightAfterArrival() : playScene(id)),
    onSuccess: (_envelope, { id }) => onPlayed(id),
    onSettled: (envelope) => refreshAfterScene(queryClient, envelope),
  });
}

export function Together({
  snapshot,
  now,
  onDoor,
  showTools = false,
}: {
  snapshot: Snapshot;
  now: string;
  onDoor: () => void;
  showTools?: boolean;
}) {
  const step = useStep();
  const queryClient = useQueryClient();
  const spaceId = useSession((state) => state.spaceId);
  const calm = useReducedMotion() ?? false;
  const tabletScreen = useMediaQuery(TABLET_QUERY);
  const alleyScreen = useMediaQuery(ALLEY_QUERY);
  const light = useSession((state) => state.light);
  const toggleLight = useSession((state) => state.toggleLight);
  const stageRef = useRef<HTMLDivElement>(null);
  const [askedScene, setAskedScene] = useState<SceneId | null>(null);
  const [chosen, setChosen] = useState<SceneId | null>(null);
  const [visit, setVisit] = useState(0);
  const [guestSrc, setGuestSrc] = useState(GUEST_HOME);
  const [ownerSrc, setOwnerSrc] = useState(() => ownerAddress(currentScene(snapshot, null)));
  const [device, setDevice] = useState<Device>("phone");
  const [tall, setTall] = useState(false);
  const [look, setLook] = useState<FrameLook>("");
  const [still, setStill] = useState(false);
  const [tab, setTab] = useState<Tab>("guest");
  const [autoAdvance, setAutoAdvance] = useState(true);

  const tablet = tabletScreen ? device : "phone";
  const { handoff, handOver } = useHandoff(stageRef, !calm);
  useStillAir(stageRef, still);
  useWalkWindow(stageRef, tabletScreen);

  const showGuest = (address: string) => {
    setGuestSrc(address);
    setVisit((count) => count + 1);
  };
  const player = useScenePlayer((id) => {
    setChosen(id);
    setOwnerSrc(ownerAddress(id));
    showGuest(guestAddress(id));
    setAskedScene(null);
  });
  const shopStates = snapshot.shops.map((shop) => `${shop.id}:${shop.state}`).join();
  const seenStates = useRef(shopStates);
  useEffect(() => {
    const before = seenStates.current;
    seenStates.current = shopStates;
    if (before === shopStates || player.isPending) return;
    const unchanged = new Set(before.split(","));
    const changed = shopStates.split(",").filter((entry) => !unchanged.has(entry));
    handOver(changed.some((entry) => UNAVAILABLE.has(entry.split(":")[1])));
  }, [shopStates, player.isPending, handOver]);

  const stageView = useStageView(stageRef, visit);
  const followed = currentScene(snapshot, chosen, stageView.guest);
  const scene =
    !snapshot.stopped && hasLeftForAlternative(followed, stageView.guest) ? "arrive" : followed;
  const atOffice = scene === "morning";
  const columns = atOffice ? OFFICE_PX : PHONES_PX;
  const zoom = useStageFit(stageRef, tablet, tall, columns);
  const busy = player.isPending;
  if (stageView.guest && !busy && chosen !== scene) setChosen(scene);
  useCrowdOnOpening(snapshot, busy);
  const wait = waitOf(snapshot);
  const atCounter = scene === "arrive" && !snapshot.stopped;
  const [sawCounter, setSawCounter] = useState(false);
  if (sawCounter !== atCounter) {
    setSawCounter(atCounter);
    if (atCounter) setTab("guest");
  }
  const scan = () => {
    if (!busy) player.mutate({ id: "end", arrived: true });
  };
  const readingProgress = useAdvanceAfterReading({
    stage: stageRef,
    enabled:
      autoAdvance && wait !== null && !atOffice && !busy && !player.isError && !snapshot.stopped,
    selector: wait?.selector ?? "",
    readingMs: wait?.readingMs ?? 0,
    onAdvance: () => wait && player.mutate({ id: wait.to }),
  });
  const waiting = readingProgress === null ? null : wait;
  const advancingNow = player.isPending && player.variables.id === wait?.to && scene === wait?.from;
  const savedBeforePoll = waiting !== null && scene === "hello";
  useEffect(() => {
    if (savedBeforePoll) void queryClient.invalidateQueries({ queryKey: [spaceId] });
  }, [savedBeforePoll, queryClient, spaceId]);
  const guestsWelcome = hasGuestsArriving(scene);
  const [guestLit, setGuestLit] = useState(guestsWelcome);
  if (!busy && guestLit !== guestsWelcome) setGuestLit(guestsWelcome);
  const guidance = guidanceOf(snapshot, scene, stageView);
  const guiding = !busy && !snapshot.stopped && waiting === null;
  const turn = guiding ? guidance.turn : null;
  const targetSpot = (turn && guidance.target && stageView[turn]?.spots[guidance.target]) || null;
  const pressedBeforePoll =
    turn === "owner" && guidance.target !== null && stageView.owner !== null && targetSpot === null;
  useEffect(() => {
    if (pressedBeforePoll) void queryClient.invalidateQueries({ queryKey: [spaceId] });
  }, [pressedBeforePoll, queryClient, spaceId]);
  const { blocked, resting, ready } = useRestingPhone(
    turn,
    guidance.target === null || targetSpot !== null,
  );
  const focusOf = (role: Turn) => ({
    settled: stageView[role] !== null,
    blocked: tabletScreen && blocked === role,
    resting: tabletScreen && resting === role,
    spot: ready && turn === role ? targetSpot : null,
  });
  const choose = (id: SceneId) => {
    if (losesRecord(snapshot, planScene(snapshot, id))) setAskedScene(id);
    else player.mutate({ id });
  };
  const answerPhone = useEffectEvent((event: MessageEvent) => {
    if (isStartOverRequest(event) && !busy) choose("hello");
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => answerPhone(event);
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  const undecided = scene === "decided" && !snapshot.confirmed_ids.includes(DEMO_OWNER_SHOP);
  const nothingLeft = snapshot.stopped || undecided || atOffice;
  const crowded = snapshot.crowd_level === CROWD_BUSY;
  const send = (next: Step) => step.mutate(next);
  const kindOf = (role: Exclude<Device, "phone">): FrameKind =>
    tablet === role ? (tall ? "tall" : "wide") : "phone";
  const lookOf = (value: Exclude<FrameLook, "">) => (look === value ? "" : value);
  const switchLight = () => {
    toggleLight();
    setVisit((count) => count + 1);
  };

  const time = {
    current: waiting?.from ?? scene,
    travel: calm ? 0 : advancingNow ? 1 : (readingProgress ?? 0),
  };

  return (
    <main className={styles.page} aria-label="시연 조작판">
      <div className={styles.front}>
        <header className={styles.header}>
          <h1 className={styles.title}>
            <Image
              src="/logo.webp"
              alt="말하는 밤골목"
              width={1200}
              height={403}
              preload
              unoptimized
            />
          </h1>
          {showTools ? (
            <div className={styles.tools} role="group" aria-label="시연 조작">
              <div className={styles.track}>
                <Tool onClick={onDoor}>첫 화면</Tool>
              </div>
              {tabletScreen ? (
                <div className={styles.track}>
                  <Tool pressed={device === "phone"} onClick={() => setDevice("phone")}>
                    휴대폰
                  </Tool>
                  <Tool pressed={device === "owner"} onClick={() => setDevice("owner")}>
                    사장님 태블릿
                  </Tool>
                  <Tool pressed={device === "guest"} onClick={() => setDevice("guest")}>
                    손님 태블릿
                  </Tool>
                  {device === "phone" ? null : (
                    <Tool pressed={tall} onClick={() => setTall(!tall)}>
                      세로로
                    </Tool>
                  )}
                </div>
              ) : null}
              <div className={styles.track}>
                <Tool pressed={look === "gray"} onClick={() => setLook(lookOf("gray"))}>
                  흑백
                </Tool>
                <Tool pressed={look === "dim"} onClick={() => setLook(lookOf("dim"))}>
                  침침한 눈
                </Tool>
                <Tool pressed={light} onClick={switchLight}>
                  밤 화면 밝게
                </Tool>
                <Tool pressed={still} onClick={() => setStill(!still)}>
                  배경 멈춤
                </Tool>
              </div>
              <div className={styles.track}>
                <Tool pressed={crowded} disabled={step.isPending} onClick={() => send("crowd")}>
                  야장 붐빔
                </Tool>
                {atOffice ? null : (
                  <Tool pressed={autoAdvance} onClick={() => setAutoAdvance(!autoAdvance)}>
                    자동 넘김
                  </Tool>
                )}
                {snapshot.phase === "operating" ? (
                  <Tool
                    disabled={step.isPending || !canWait(snapshot.phase, now)}
                    onClick={() => send("wait")}
                  >
                    30분 뒤로
                  </Tool>
                ) : null}
                <Tool
                  pressed={snapshot.stopped}
                  disabled={step.isPending || snapshot.stopped}
                  onClick={() => send("stop")}
                >
                  안내 멈춤
                </Tool>
              </div>
            </div>
          ) : null}
        </header>

        {showTools ? (
          <SceneRibbon {...time} disabled={busy} onChoose={choose} />
        ) : alleyScreen ? null : (
          <SceneRibbon {...time} disabled={busy} />
        )}
        <div className={styles.line}>
          {" "}
          <p role="status" className={styles.hint}>
            {turn ? <b className={styles.turn}>{TURN_LABEL[turn]}</b> : null}
            {player.isPending
              ? "장면을 만들고 있어요"
              : snapshot.stopped
                ? "주민 요청이 들어와 길 찾기까지 멈췄어요. “처음부터 다시”를 누르면 다시 안내해요."
                : (waiting?.hint ?? guidance.hint)}
          </p>
          {nothingLeft ? (
            <button
              type="button"
              className={styles.again}
              disabled={busy}
              onClick={() => choose("hello")}
            >
              {undecided ? START_OVER_LABEL : "처음부터 다시"}
            </button>
          ) : null}
        </div>
        {player.isError ? (
          <RetryNotice
            message="장면을 만들지 못했어요."
            onRetry={() => player.mutate(player.variables)}
            pending={player.isPending}
          />
        ) : step.isError ? (
          <RetryNotice
            message="보내지 못했어요. 누른 내용은 그대로예요."
            onRetry={() => step.variables && send(step.variables)}
            pending={step.isPending}
          />
        ) : null}

        {atOffice ? null : (
          <div className={styles.tabs} role="group" aria-label="볼 화면">
            {TABS.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
        )}

        <div
          ref={stageRef}
          className={styles.stage}
          style={{ zoom }}
          data-tab={tab}
          data-tablet={tablet === "phone" || atOffice ? undefined : "true"}
          data-office={atOffice ? "true" : undefined}
        >
          {atOffice ? (
            <OfficeFrame visit={visit} />
          ) : (
            <>
              <div className={`${styles.col} ${styles.owner}`}>
                <PhoneFrame
                  visit={visit}
                  name="달밤한식당 사장님"
                  title="사장님 화면"
                  src={ownerSrc}
                  now={now}
                  time={skyTimeOf(now)}
                  weather={snapshot.rainy ? "rain" : "sun"}
                  beam="owner"
                  kind={kindOf("owner")}
                  look={look}
                  {...focusOf("owner")}
                />
              </div>
              <div className={`${styles.col} ${styles.guest}`}>
                <PhoneFrame
                  visit={visit}
                  lit={guestLit}
                  name="손님"
                  title="손님 화면"
                  src={guestSrc}
                  now={now}
                  time={skyTimeOf(now)}
                  weather="sun"
                  beam="guest"
                  kind={kindOf("guest")}
                  look={look}
                  {...focusOf("guest")}
                  cover={atCounter ? <CounterQr onScan={scan} /> : null}
                />
              </div>
            </>
          )}
          {handoff ? <HandoffStream key={handoff.id} handoff={handoff} /> : null}
        </div>
        {alleyScreen && !showTools ? (
          <AlleyStepper {...time} busy={busy} calm={calm} clearance={(columns * zoom) / 2} />
        ) : null}
        <div className={styles.note} data-on-alley={alleyScreen && !showTools ? "true" : undefined}>
          <Footnote />
        </div>
      </div>

      <ConfirmSheet
        open={askedScene !== null}
        onOpenChange={(open) => !open && setAskedScene(null)}
        title="이 장면부터 다시 만들까요?"
        body="지금 밤의 기록이 사라지고, 나눠 준 QR은 다시 찍어야 해요"
        confirmLabel="다시 만들기"
        cancelLabel="그만두기"
        pending={player.isPending}
        onConfirm={() => askedScene && player.mutate({ id: askedScene })}
      />
    </main>
  );
}
