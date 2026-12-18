import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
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
import { observeEpoch } from "@/app/_shared/api/epochGuard";
import { useReset, useStep } from "@/app/_shared/api/mutations";
import type { Envelope, Snapshot, Step } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { ConfirmSheet, RetryNotice, skyTimeOf } from "@/app/_shared/ui";
import { Footnote } from "./Footnote";
import { guidanceOf, TURN_LABEL, type Turn } from "./guidance";
import { GuideStand } from "./GuideStand";
import { JoinQr } from "./JoinQr";
import { NewSpaceConfirm } from "./NewSpaceConfirm";
import { CROWD_BUSY, canWait } from "./phase";
import { PhoneFrame, type FrameKind, type FrameLook } from "./PhoneFrame";
import { arriveAfterWalking, playScene } from "./playScene";
import { SceneRibbon } from "./SceneRibbon";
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
import { useBeams } from "./useBeams";
import { useMediaQuery } from "./useMediaQuery";
import { useRestingPhone } from "./useRestingPhone";
import { useStageView } from "./useStageView";
import { useWalkWindow } from "./useWalkWindow";
import { hasLeftForAlternative, waitOf } from "./waits";
import styles from "./Together.module.css";

type Asking = "reset" | "space" | { scene: SceneId } | null;

type Device = "phone" | "owner" | "guest";

type Tab = "owner" | "qr" | "guest";

const TABS: readonly { id: Tab; label: string }[] = [
  { id: "owner", label: "사장님" },
  { id: "qr", label: "QR" },
  { id: "guest", label: "손님" },
];

const TABLET_QUERY = "(min-width: 821px)";
const NARROW_FIT = { minZoom: 0.62, columns: 1066, height: 850, widest: 1240, margin: 56 } as const;
const TABLET_SIZE = { wide: [1044, 810], tall: [788, 1044] } as const;
const STAND_COLUMN_PX = 402;
const UNAVAILABLE = new Set(["full", "soldout", "closed", "cancelled"]);

function fitZoom(stage: HTMLElement, tablet: Device, tall: boolean): number {
  if (window.innerWidth < 821) return 1;
  const stageTop = stage.getBoundingClientRect().top + window.scrollY;
  const below = window.innerHeight - stageTop - 10;
  if (tablet !== "phone") {
    const [width, height] = tall ? TABLET_SIZE.tall : TABLET_SIZE.wide;
    return Math.max(
      0.5,
      Math.min(1, (window.innerWidth - 40) / (width + STAND_COLUMN_PX), below / height),
    );
  }
  const room =
    (Math.min(window.innerWidth, NARROW_FIT.widest) - NARROW_FIT.margin) / NARROW_FIT.columns;
  return Math.max(NARROW_FIT.minZoom, Math.min(1, room, below / NARROW_FIT.height));
}

function useStageFit(stage: RefObject<HTMLElement | null>, tablet: Device, tall: boolean): number {
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const fit = () => {
      if (stage.current) setZoom(fitZoom(stage.current, tablet, tall));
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
  }, [stage, tablet, tall]);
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

type Play = { id: SceneId; walked?: boolean };

function useScenePlayer(onPlayed: (id: SceneId) => void) {
  const queryClient = useQueryClient();
  return useMutation<Envelope<Snapshot>, ApiError, Play>({
    mutationFn: ({ id, walked }) => (walked ? arriveAfterWalking() : playScene(id)),
    onSuccess: (_envelope, { id }) => onPlayed(id),
    onSettled: (envelope) => {
      const { spaceId } = useSession.getState();
      if (!spaceId) return;
      if (envelope) observeEpoch(queryClient, spaceId, envelope.epoch);
      return queryClient.invalidateQueries({ queryKey: [spaceId] });
    },
  });
}

export function Together({
  snapshot,
  now,
  creatingSpace,
  onNewSpace,
  onDoor,
}: {
  snapshot: Snapshot;
  now: string;
  creatingSpace: boolean;
  onNewSpace: (done: () => void) => void;
  onDoor: () => void;
}) {
  const reset = useReset();
  const step = useStep();
  const queryClient = useQueryClient();
  const spaceId = useSession((state) => state.spaceId);
  const calm = useReducedMotion() ?? false;
  const tabletScreen = useMediaQuery(TABLET_QUERY);
  const light = useSession((state) => state.light);
  const toggleLight = useSession((state) => state.toggleLight);
  const stageRef = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState<Asking>(null);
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
  const { beams, fire } = useBeams(stageRef, !calm);
  const zoom = useStageFit(stageRef, tablet, tall);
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
    setAsking(null);
  });
  const startOver = () => {
    setChosen(null);
    setOwnerSrc(ownerAddress("hello"));
    showGuest(GUEST_HOME);
    setAsking(null);
  };

  const shopStates = snapshot.shops.map((shop) => `${shop.id}:${shop.state}`).join();
  const seenStates = useRef(shopStates);
  useEffect(() => {
    const before = seenStates.current;
    seenStates.current = shopStates;
    if (before === shopStates || player.isPending) return;
    const lost = shopStates.split(",").some((entry) => UNAVAILABLE.has(entry.split(":")[1]));
    fire("owner", "guest", lost);
  }, [shopStates, player.isPending, fire]);

  const stageView = useStageView(stageRef, visit);
  const scene = currentScene(snapshot, chosen, stageView.guest);
  const busy = player.isPending || reset.isPending;
  if (stageView.guest && !busy && chosen !== scene) setChosen(scene);
  const wait = waitOf(snapshot);
  const leftForAlternative =
    autoAdvance && !snapshot.stopped && hasLeftForAlternative(scene, stageView.guest);
  const arrive = useEffectEvent(() => player.mutate({ id: "arrive", walked: true }));
  useEffect(() => {
    if (leftForAlternative) arrive();
  }, [leftForAlternative]);
  const readingProgress = useAdvanceAfterReading({
    stage: stageRef,
    enabled: autoAdvance && wait !== null && !busy && !player.isError && !snapshot.stopped,
    selector: wait?.selector ?? "",
    readingMs: wait?.readingMs ?? 0,
    onAdvance: () => wait && player.mutate({ id: wait.to }),
  });
  const waiting = readingProgress === null ? null : wait;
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
    blocked: tabletScreen && blocked === role,
    resting: tabletScreen && resting === role,
    spot: ready && turn === role ? targetSpot : null,
  });
  const choose = (id: SceneId) => {
    if (losesRecord(snapshot, planScene(snapshot, id))) setAsking({ scene: id });
    else player.mutate({ id });
  };
  const askedScene = asking !== null && typeof asking === "object" ? asking.scene : null;
  const crowded = snapshot.crowd_level === CROWD_BUSY;
  const send = (next: Step) => step.mutate(next);
  const kindOf = (role: Exclude<Device, "phone">): FrameKind =>
    tablet === role ? (tall ? "tall" : "wide") : "phone";
  const lookOf = (value: Exclude<FrameLook, "">) => (look === value ? "" : value);
  const switchLight = () => {
    toggleLight();
    setVisit((count) => count + 1);
  };

  return (
    <main className={styles.page} aria-label="시연 조작판">
      <header className={styles.header}>
        <h1 className={styles.title}>사장님과 손님, 한 번에 보기</h1>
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
            {snapshot.phase !== "finished" ? (
              <Tool pressed={autoAdvance} onClick={() => setAutoAdvance(!autoAdvance)}>
                자동 넘김
              </Tool>
            ) : null}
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
          <div className={styles.track}>
            <Link href="/office">상인회 화면</Link>
            <Dialog.Root>
              <Dialog.Trigger asChild>
                <button type="button">휴대폰으로 보기</button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className={styles.overlay} />
                <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
                  <div className={styles.dialogTop}>
                    <Dialog.Title className={styles.dialogTitle}>휴대폰으로 보기</Dialog.Title>
                    <Dialog.Close className={styles.close}>닫기</Dialog.Close>
                  </div>
                  <JoinQr snapshot={snapshot} />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <button type="button" onClick={() => setAsking("reset")}>
              처음부터
            </button>
            <button type="button" onClick={() => setAsking("space")}>
              새 공간
            </button>
          </div>
        </div>
      </header>

      <SceneRibbon current={scene} disabled={busy} onChoose={choose} />
      <p role="status" className={styles.hint}>
        {turn ? <b className={styles.turn}>{TURN_LABEL[turn]}</b> : null}
        {player.isPending
          ? "장면을 만들고 있어요"
          : snapshot.stopped
            ? "주민 요청이 들어와 길 찾기까지 멈췄어요. “처음부터”를 누르면 다시 안내해요."
            : (waiting?.hint ?? guidance.hint)}
      </p>
      {player.isError ? (
        <RetryNotice
          message="장면을 만들지 못했어요."
          onRetry={() => player.mutate(player.variables)}
          pending={player.isPending}
        />
      ) : reset.isError ? (
        <RetryNotice
          message="처음부터 다시 하지 못했어요."
          onRetry={() => reset.mutate(undefined, { onSuccess: startOver })}
          pending={reset.isPending}
        />
      ) : step.isError ? (
        <RetryNotice
          message="보내지 못했어요. 누른 내용은 그대로예요."
          onRetry={() => step.variables && send(step.variables)}
          pending={step.isPending}
        />
      ) : null}

      <div className={styles.tabs} role="group" aria-label="볼 화면">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div
        ref={stageRef}
        className={styles.stage}
        style={{ zoom }}
        data-tab={tab}
        data-tablet={tablet === "phone" ? undefined : "true"}
      >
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
        <div className={`${styles.col} ${styles.mid}`}>
          <GuideStand
            arriving={scene === "arrive"}
            phoneOff={!guestLit}
            onScan={(address) => {
              fire("stand", "guest");
              showGuest(address);
            }}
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
          />
        </div>
        {beams.map((beam) => (
          <i
            key={beam.id}
            className={`${styles.beam} ${beam.denied ? styles.denied : ""}`}
            style={{ offsetPath: `path("${beam.path}")` }}
            aria-hidden="true"
          />
        ))}
      </div>
      <div className={styles.note}>
        <Footnote />
      </div>

      <ConfirmSheet
        open={askedScene !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        title="이 장면부터 다시 만들까요?"
        body="지금 밤의 기록이 사라지고, 나눠 준 QR은 다시 찍어야 해요"
        confirmLabel="다시 만들기"
        cancelLabel="그만두기"
        pending={player.isPending}
        onConfirm={() => askedScene && player.mutate({ id: askedScene })}
      />
      <ConfirmSheet
        open={asking === "reset"}
        onOpenChange={(open) => !open && setAsking(null)}
        title="처음부터 다시 할까요?"
        body="지금 밤의 기록이 사라져요"
        confirmLabel="처음부터 하기"
        cancelLabel="그만두기"
        pending={reset.isPending}
        onConfirm={() => reset.mutate(undefined, { onSuccess: startOver })}
      />
      <NewSpaceConfirm
        open={asking === "space"}
        onOpenChange={(open) => !open && setAsking(null)}
        pending={creatingSpace}
        onConfirm={() => onNewSpace(startOver)}
      />
    </main>
  );
}
