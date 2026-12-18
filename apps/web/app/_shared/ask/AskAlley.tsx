"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import type { Owner } from "@/app/_shared/api/types";
import { AlleyIcon, skyVars } from "@/app/_shared/ui";
import { ChatLog } from "./ChatLog";
import { Composer } from "./Composer";
import type { PledgeSuggestion } from "./intent";
import { factsDelayWords, wordCount } from "./speech";
import { factLabels } from "./facts";
import { suggestionsFor } from "./suggestions";
import { useConversation } from "./useConversation";
import styles from "./AskAlley.module.css";

export type { PledgeSuggestion } from "./intent";

export type AskHandle = { ask(question: string): void };

export type AskAlleyProps = {
  ref?: Ref<AskHandle>;
  owner: Owner;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
};

const GREETING = "조건은 말로 하셔도 돼요. 아는 숫자만 말씀드릴게요.";
const NIGHT_SKY = skyVars("night", "cloud");
const SKY_PROPERTIES = [
  "--base",
  "--ink",
  "--cardInk",
  "--solid",
  "--glass",
  "--spec",
  "--rim",
  "--rimTop",
  "--dim",
  "--btn",
  "--btnInk",
  "--g1",
  "--g2",
  "--g3",
] as const;

function sheetSky(trigger: HTMLElement | null): CSSProperties {
  const sky: Record<string, string | number> = { ...NIGHT_SKY };
  if (!trigger) return sky;
  const computed = getComputedStyle(trigger);
  for (const name of SKY_PROPERTIES) {
    const value = computed.getPropertyValue(name).trim();
    if (value) sky[name] = value;
  }
  return sky;
}

export function AskAlley({ ref, owner, onApplyPledge, onMarkFull }: AskAlleyProps) {
  const [open, setOpen] = useState(false);
  const [sky, setSky] = useState<CSSProperties>(NIGHT_SKY);
  const [greeted, setGreeted] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const conversation = useConversation();

  function changeOpen(next: boolean) {
    if (next) {
      setSky(sheetSky(trigger.current));
    } else {
      setGreeted(true);
    }
    setOpen(next);
  }

  useImperativeHandle(ref, () => ({
    ask(question) {
      changeOpen(true);
      if (!conversation.busy) conversation.ask(question);
    },
  }));

  const asked = conversation.entries.map((entry) => entry.question);
  const last = conversation.entries.at(-1);
  const suggestions = conversation.busy
    ? []
    : suggestionsFor(owner.phase, owner.shop.state, asked, last?.reply?.suggestions ?? []);
  const spokenWords =
    last === undefined
      ? wordCount(GREETING)
      : last.status === "answered" && last.reply
        ? factsDelayWords(last.reply.text, factLabels(last.reply.facts).length > 0)
        : 0;
  const onlyGreeting = conversation.entries.length === 0 && !conversation.busy;
  const sheetClass = [
    styles.sheet,
    conversation.busy ? styles.busy : "",
    onlyGreeting ? styles.new : "",
    onlyGreeting ? styles.turn : "",
  ].join(" ");

  function closeAfter<Args extends unknown[]>(action?: (...args: Args) => void) {
    return action
      ? (...args: Args) => {
          action(...args);
          changeOpen(false);
        }
      : undefined;
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger ref={trigger} className={styles.fab} aria-label="골목에게 묻기">
        <AlleyIcon />
        묻기
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.veil} />
        <Dialog.Content
          ref={sheet}
          className={sheetClass}
          style={{ ...sky, "--n": spokenWords } as CSSProperties}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            sheet.current
              ?.querySelector<HTMLElement>('[role="log"]')
              ?.focus({ preventScroll: true });
          }}
        >
          <header className={styles.head}>
            <AlleyIcon className={styles.headIcon} />
            <Dialog.Title className={styles.title}>골목에게 묻기</Dialog.Title>
            <Dialog.Close className={styles.close}>닫기</Dialog.Close>
          </header>
          <ChatLog
            phase={owner.phase}
            entries={conversation.entries}
            greeting={GREETING}
            greetingFresh={!greeted}
            onRetry={conversation.retry}
            onApplyPledge={closeAfter(onApplyPledge)}
            onMarkFull={closeAfter(onMarkFull)}
          />
          <div className={styles.chips} role="group" aria-label="이런 것도 물어보세요">
            {suggestions.map((question, index) => (
              <button
                key={question}
                type="button"
                data-suggestion="true"
                style={{ "--i": index } as CSSProperties}
                onClick={() => conversation.ask(question)}
              >
                {question}
              </button>
            ))}
          </div>
          <Composer busy={conversation.busy} onSend={conversation.ask} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
