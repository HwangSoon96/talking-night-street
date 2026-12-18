"use client";

import { useState } from "react";

export type Receipt = "none" | "asked" | "received";

function storageKey(args: { spaceId: string; epoch: number; shopId: string }): string {
  return `night-street.ticket.${args.spaceId}.${args.epoch}.${args.shopId}`;
}

function readReceipt(key: string): Receipt {
  const stored = window.sessionStorage.getItem(key);
  return stored === "asked" || stored === "received" ? stored : "none";
}

export function useTicketReceipt(args: { spaceId: string; epoch: number; shopId: string }): {
  receipt: Receipt;
  ask(): void;
  receive(): void;
} {
  const key = storageKey(args);
  const [receipt, setReceipt] = useState<Receipt>(() => readReceipt(key));
  const keep = (next: Receipt) => {
    window.sessionStorage.setItem(key, next);
    setReceipt(next);
  };
  return { receipt, ask: () => keep("asked"), receive: () => keep("received") };
}
