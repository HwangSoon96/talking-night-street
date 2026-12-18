"use client";

import { useState, type ReactNode } from "react";
import type { ShopState } from "@/app/_shared/api/types";
import { ConfirmSheet } from "@/app/_shared/ui";
import type { ShopStateChange } from "./useShopStateChange";

export type OwnerChoice = {
  target: ShopState;
  title: string;
  body: string;
  confirmLabel: string;
};

export const CHOICES = {
  restToday: {
    target: "cancelled",
    title: "오늘은 쉬시나요?",
    body: "쉰다고 알리면 되돌릴 수 없어요. 손님 화면에는 우리 가게가 나오지 않아요.",
    confirmLabel: "네, 쉴게요",
  },
  cannotOpen: {
    target: "cancelled",
    title: "오늘은 못 여시나요?",
    body: "못 연다고 알리면 되돌릴 수 없어요. 손님 화면에는 우리 가게가 나오지 않아요.",
    confirmLabel: "네, 못 열어요",
  },
  closeEarly: {
    target: "closed",
    title: "오늘은 그만 받으시나요?",
    body: "닫으면 되돌릴 수 없어요. 지금 계신 손님은 그대로 받으시면 돼요.",
    confirmLabel: "네, 닫을게요",
  },
} satisfies Record<string, OwnerChoice>;

export function useOwnerConfirm(change: ShopStateChange): {
  ask(choice: OwnerChoice): void;
  sheet: ReactNode;
} {
  const [choice, setChoice] = useState<OwnerChoice | null>(null);
  return {
    ask: setChoice,
    sheet: (
      <ConfirmSheet
        open={choice !== null}
        onOpenChange={(open) => {
          if (!open) setChoice(null);
        }}
        title={choice?.title ?? ""}
        body={choice?.body ?? ""}
        confirmLabel={choice?.confirmLabel ?? ""}
        cancelLabel="아니요"
        pending={change.blocked}
        onConfirm={() => {
          if (!choice) return;
          setChoice(null);
          change.request(choice.target);
        }}
      />
    ),
  };
}
