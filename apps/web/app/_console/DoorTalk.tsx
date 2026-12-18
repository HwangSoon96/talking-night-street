"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { AlleyIcon, MyWords, SHOP_NAMES, ShopLane } from "@/app/_shared/ui";
import {
  AGAIN_CHOICES,
  CHOICE_WORDS,
  FIRST_CHOICES,
  THINKING_MS,
  THINKING_WORDS,
  greetingFor,
  litShopIds,
  readingMs,
  replyFor,
  wordsOf,
  type AlleyLine,
  type Choice,
  type Night,
  type Visitor,
} from "./doorScript";
import styles from "./DoorTalk.module.css";

function laneOf(night: Night | undefined) {
  const lit = litShopIds(night);
  return Object.entries(SHOP_NAMES).map(([id, shop]) => ({
    id,
    name: shop.name,
    kind: shop.kind,
    lit: lit.includes(id),
  }));
}

const GREETING_LEAD_S = 0.6;
const REPLY_LEAD_S = 0.1;
const NEWS_LEAD_S = -0.25;

function SpokenText({ text, from }: { text: string; from: number }) {
  let index = from;
  return text.split("\n").map((line, lineIndex) => (
    <Fragment key={`${lineIndex}-${line}`}>
      {lineIndex > 0 ? <br /> : null}
      {wordsOf(line).map((word, wordIndex) => {
        const order = index++;
        return (
          <Fragment key={`${wordIndex}-${word}`}>
            {wordIndex > 0 ? " " : null}
            <span className={styles.word} style={{ "--w": order } as CSSProperties}>
              {word}
            </span>
          </Fragment>
        );
      })}
    </Fragment>
  ));
}

function AlleySpeaks({ line, lead }: { line: AlleyLine; lead: number }) {
  const titleWords = wordsOf(line.title).length;
  const subWords = wordsOf(line.sub).length;
  const [news, setNews] = useState({ text: line.sub, renewed: false });
  if (news.text !== line.sub) setNews({ text: line.sub, renewed: true });
  return (
    <div className={styles.speaks} style={{ "--lead": `${lead}s` } as CSSProperties}>
      <span className={styles.mark} aria-hidden="true">
        <AlleyIcon speaking={{ delaySeconds: lead + 0.25, words: titleWords + subWords }} />
      </span>
      <h1 className={styles.title}>
        <SpokenText text={line.title} from={0} />
      </h1>
      {line.sub ? (
        <p
          className={styles.sub}
          style={news.renewed ? ({ "--lead": `${NEWS_LEAD_S}s` } as CSSProperties) : undefined}
        >
          <SpokenText text={line.sub} from={news.renewed ? 0 : titleWords} />
        </p>
      ) : null}
      {line.question ? (
        <p className={styles.question}>
          <SpokenText text={line.question} from={titleWords + subWords} />
        </p>
      ) : null}
    </div>
  );
}

export function DoorTalk({
  night,
  onChoose,
  onEnter,
}: {
  night: Night | undefined;
  onChoose: (choice: Choice) => void;
  onEnter: (visitor: Visitor) => void;
}) {
  const calm = useReducedMotion() ?? false;
  const [said, setSaid] = useState<Choice | null>(null);
  const [reply, setReply] = useState<AlleyLine | null>(null);
  const [instant, setInstant] = useState(false);
  const talkRef = useRef<HTMLElement>(null);
  const doorRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef(night);
  const enterRef = useRef(onEnter);

  useEffect(() => {
    nightRef.current = night;
    enterRef.current = onEnter;
  });

  useEffect(() => {
    if (!said || reply) return;
    const timer = setTimeout(() => {
      const now = nightRef.current;
      setReply(replyFor(said, now?.phase, now?.stopped));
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
    const door = doorRef.current;
    if (!door) return;
    const showAllWords = (event: PointerEvent) => {
      if (!(event.target as HTMLElement).closest("button")) setInstant(true);
    };
    door.addEventListener("pointerdown", showAllWords);
    return () => door.removeEventListener("pointerdown", showAllWords);
  }, []);

  const choose = (choice: Choice) => {
    setSaid(choice);
    setReply(null);
    setInstant(false);
    onChoose(choice);
    talkRef.current?.focus({ preventScroll: true });
  };

  const line = said ? reply : greetingFor(night);
  const choices = !said ? FIRST_CHOICES : said === "who" && reply ? AGAIN_CHOICES : null;

  return (
    <div ref={doorRef} className={`${styles.door} ${instant ? styles.instant : ""}`}>
      <ShopLane shops={laneOf(night)} />
      <p className={styles.small}>가게와 숫자는 시연용 가상 자료예요.</p>
      <section
        ref={talkRef}
        tabIndex={-1}
        aria-label="골목과 나누는 말"
        aria-live="polite"
        className={styles.talk}
      >
        {said ? <MyWords>{CHOICE_WORDS[said]}</MyWords> : null}
        {said && !reply ? (
          <p className={styles.thinking}>
            <span className={styles.dots} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {THINKING_WORDS[said]}
          </p>
        ) : null}
        {line ? (
          <AlleySpeaks
            key={said ?? "greeting"}
            line={line}
            lead={said ? REPLY_LEAD_S : GREETING_LEAD_S}
          />
        ) : null}
      </section>
      {choices ? (
        <ul className={styles.replies} aria-label="대답 고르기">
          {choices.map((choice, index) => (
            <li key={choice} style={{ "--i": index } as CSSProperties}>
              <button
                type="button"
                className={`${styles.reply} ${choice === "who" ? styles.alt : ""}`}
                onClick={() => choose(choice)}
              >
                {CHOICE_WORDS[choice]}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
