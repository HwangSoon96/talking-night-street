"use client";

import { Icon } from "@/app/_shared/ui";
import { KIND_CHIPS } from "./copy";
import { WishForm } from "./WishForm";
import styles from "./guest.module.css";

export function ListDock({
  selectedKind,
  searching,
  chatting,
  hasWish,
  onKind,
  onSend,
}: {
  selectedKind: string;
  searching: boolean;
  chatting: boolean;
  hasWish: boolean;
  onKind: (kind: string) => void;
  onSend: (text: string, done: () => void) => void;
}) {
  return (
    <div className={styles.listDock}>
      <div className={styles.kinds} role="group" aria-label="음식">
        {KIND_CHIPS.map((chip) => (
          <button
            key={chip.kind}
            type="button"
            className={styles.kind}
            aria-pressed={selectedKind === chip.kind}
            disabled={searching}
            onClick={() => onKind(chip.kind)}
          >
            <Icon name={chip.icon} />
            {chip.label}
          </button>
        ))}
      </div>
      <WishForm
        pending={chatting}
        placeholder={hasWish ? "더 말씀해 주세요" : "무엇을 드시고 싶으세요?"}
        onSend={onSend}
      />
    </div>
  );
}
