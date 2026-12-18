"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import {
  AlleyMark,
  MyWords,
  Pending,
  PhoneScreen,
  QuickReplies,
  QuickReply,
  ShopLane,
  Small,
  SpokenText,
  wordCount,
  type SkyTime,
  type Weather,
} from "@/app/_shared/ui";
import {
  CHOICE_WORDS,
  THINKING_MS,
  THINKING_WORDS,
  choicesFor,
  greetingFor,
  isQuietChoice,
  readingMs,
  replyFor,
  type AlleyLine,
  type Choice,
  type Night,
  type Visitor,
} from "./doorScript";
import { laneSignsOf } from "./laneSigns";
import styles from "./DoorTalk.module.css";

const PAUSE_WORDS = 6;
const GREETING_WORDS_LEAD_S = 0.7;
const GREETING_VOICE_DELAY_S = 0.8;
const REPLY_VOICE_DELAY_S = 0.2;
const VOICE_BLINKS = 6;

const sharedIdOf = (choice: Choice) => `me-${choice}`;

function DoorSpeech({ line, first, shared }: { line: AlleyLine; first: boolean; shared: boolean }) {
  const titleWords = wordCount(line.title);
  const subStart = titleWords + PAUSE_WORDS;
  const questionStart = subStart + wordCount(line.sub) + PAUSE_WORDS;
  const [news, setNews] = useState({ text: line.sub, renewed: false });
  if (news.text !== line.sub) setNews({ text: line.sub, renewed: true });
  const speaking = {
    delaySeconds: first ? GREETING_VOICE_DELAY_S : REPLY_VOICE_DELAY_S,
    blinks: VOICE_BLINKS,
  };
  return (
    <div className={`${styles.sp} ${first ? styles.first : ""}`}>
      {first ? <Pending fading /> : null}
      <span className={styles.markSlot}>
        <AlleyMark size="door" speaking={speaking} shared={shared} />
      </span>
      <h1 className={styles.ttl}>
        <SpokenText text={line.title} delay={first ? GREETING_WORDS_LEAD_S : undefined} />
      </h1>
      {line.sub ? (
        <p className={styles.u} key={news.renewed ? line.sub : "first"}>
          <SpokenText
            text={line.sub}
            start={news.renewed ? 0 : subStart}
            delay={news.renewed ? 0 : first ? GREETING_WORDS_LEAD_S : undefined}
          />
        </p>
      ) : null}
      {line.question ? (
        <p className={styles.q1}>
          <SpokenText
            text={line.question}
            start={questionStart}
            delay={first ? GREETING_WORDS_LEAD_S : undefined}
          />
        </p>
      ) : null}
    </div>
  );
}

function speechWords(line: AlleyLine): number {
  const subStart = wordCount(line.title) + PAUSE_WORDS;
  const questionStart = subStart + wordCount(line.sub) + PAUSE_WORDS;
  return questionStart + wordCount(line.question);
}

export function DoorTalk({
  night,
  time,
  weather,
  now,
  sideBySide,
  notice,
  onChoose,
  onEnter,
}: {
  night: Night | undefined;
  time: SkyTime;
  weather: Weather;
  now: string;
  sideBySide: boolean;
  notice?: ReactNode;
  onChoose: (choice: Choice) => void;
  onEnter: (visitor: Visitor) => void;
}) {
  const calm = useReducedMotion() ?? false;
  const [said, setSaid] = useState<Choice | null>(null);
  const [reply, setReply] = useState<AlleyLine | null>(null);
  const [instant, setInstant] = useState(false);
  const talkRef = useRef<HTMLElement>(null);
  const nightRef = useRef(night);
  const enterRef = useRef(onEnter);

  useEffect(() => {
    nightRef.current = night;
    enterRef.current = onEnter;
  });

  useEffect(() => {
    if (!said || reply) return;
    const timer = setTimeout(() => {
      const current = nightRef.current;
      setReply(replyFor(said, current?.phase, current?.stopped));
    }, THINKING_MS);
    return () => clearTimeout(timer);
  }, [said, reply]);

  useEffect(() => {
    if (!said || !reply || said === "who") return;
    const visitor = said;
    const timer = setTimeout(() => enterRef.current(visitor), readingMs(reply, calm));
    return () => clearTimeout(timer);
  }, [said, reply, calm]);

  useEffect(() => {
    const showAllWords = (event: PointerEvent) => {
      if (!(event.target as HTMLElement).closest("button")) setInstant(true);
    };
    document.addEventListener("pointerdown", showAllWords);
    return () => document.removeEventListener("pointerdown", showAllWords);
  }, []);

  useEffect(() => {
    if (said) talkRef.current?.scrollIntoView?.({ block: "end" });
  }, [said, reply]);

  const choose = (choice: Choice) => {
    setSaid(choice);
    setReply(null);
    setInstant(false);
    onChoose(choice);
    talkRef.current?.focus({ preventScroll: true });
  };

  const asking = said === null;
  const asksAgain = said === "who" && reply !== null;
  const line = asking ? greetingFor(night) : reply;
  const choices = choicesFor(sideBySide, asksAgain);
  const answered = !asking && !asksAgain;
  const flyingOut = said !== null && said !== "who";

  return (
    <div className={styles.stage} data-now={instant ? "" : undefined}>
      <PhoneScreen
        role="door"
        framed
        fill
        dockTone="bare"
        time={time}
        weather={weather}
        now={now}
        label="말하는 밤골목 첫 화면"
        lead={
          <>
            <ShopLane shops={laneSignsOf(night)} />
            <Small>가게와 숫자는 시연용 가상 자료예요.</Small>
          </>
        }
        dock={
          <QuickReplies
            hidden={answered}
            again={asksAgain}
            words={asksAgain && reply ? speechWords(reply) : undefined}
          >
            <ul className={styles.choices} aria-label="대답 고르기" aria-hidden={answered}>
              {choices.map((choice, index) => (
                <li key={choice}>
                  <QuickReply
                    index={index}
                    alt={isQuietChoice(choice)}
                    shared
                    sharedId={sharedIdOf(choice)}
                    onClick={() => choose(choice)}
                  >
                    {CHOICE_WORDS[choice]}
                  </QuickReply>
                </li>
              ))}
            </ul>
          </QuickReplies>
        }
      >
        <section
          ref={talkRef}
          tabIndex={-1}
          aria-label="골목과 나누는 말"
          aria-live="polite"
          className={styles.talk}
        >
          {said ? (
            <div className={styles.mine}>
              <MyWords key={said} shared sharedId={sharedIdOf(said)}>
                {CHOICE_WORDS[said]}
              </MyWords>
            </div>
          ) : null}
          {said && !reply ? (
            <div className={styles.wait}>
              <Pending />
              <p>{THINKING_WORDS[said]}</p>
            </div>
          ) : null}
          {line ? (
            <DoorSpeech key={said ?? "greeting"} line={line} first={asking} shared={flyingOut} />
          ) : null}
        </section>
        {notice}
      </PhoneScreen>
    </div>
  );
}
