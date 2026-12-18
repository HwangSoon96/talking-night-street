"use client";

import { FoodChips } from "@/app/_shared/ui";
import { KIND_CHIPS } from "./copy";
import { WishForm } from "./WishForm";
import styles from "./guest.module.css";

const FOOD_OPTIONS = KIND_CHIPS.map((chip) => ({
  value: chip.kind,
  label: chip.label,
  icon: chip.icon,
}));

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
      <WishForm
        pending={chatting}
        placeholder={hasWish ? "더 말씀해 주세요" : "무엇을 드시고 싶으세요?"}
        onSend={onSend}
      />
      <FoodChips
        options={FOOD_OPTIONS}
        value={selectedKind}
        disabled={searching}
        onChange={onKind}
      />
    </div>
  );
}
