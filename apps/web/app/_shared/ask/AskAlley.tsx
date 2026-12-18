"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import type { Owner } from "@/app/_shared/api/types";
import { AlleyIcon, skyVars } from "@/app/_shared/ui";
import { ChatLog } from "./ChatLog";
import { Composer } from "./Composer";
import type { PledgeSuggestion } from "./intent";
import { suggestionsFor } from "./suggestions";
import { useConversation } from "./useConversation";
import styles from "./AskAlley.module.css";

export type { PledgeSuggestion } from "./intent";

export type AskAlleyProps = {
  owner: Owner;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
};

const NIGHT_SKY = skyVars("night", "cloud");

export function AskAlley({ owner, onApplyPledge, onMarkFull }: AskAlleyProps) {
  const [open, setOpen] = useState(false);
  const conversation = useConversation();
  const asked = conversation.entries.map((entry) => entry.question);
  const suggestions = suggestionsFor(owner.phase, owner.shop.state, asked);

  function closeAfter<Args extends unknown[]>(action?: (...args: Args) => void) {
    return action
      ? (...args: Args) => {
          action(...args);
          setOpen(false);
        }
      : undefined;
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={styles.fab} aria-label="골목에게 묻기">
        <AlleyIcon />
        묻기
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.veil} />
        <Dialog.Content className={styles.sheet} style={NIGHT_SKY} aria-describedby={undefined}>
          <header className={styles.head}>
            <Dialog.Title className={styles.title}>골목에게 묻기</Dialog.Title>
            <Dialog.Close className={styles.close}>닫기</Dialog.Close>
          </header>
          <ChatLog
            entries={conversation.entries}
            greeting="조건은 말로 하셔도 돼요. 아는 숫자만 말씀드릴게요."
            onRetry={conversation.retry}
            onApplyPledge={closeAfter(onApplyPledge)}
            onMarkFull={closeAfter(onMarkFull)}
          />
          <div className={styles.chips}>
            {suggestions.map((question) => (
              <button
                key={question}
                type="button"
                className={styles.chip}
                data-suggestion="true"
                disabled={conversation.busy}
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
