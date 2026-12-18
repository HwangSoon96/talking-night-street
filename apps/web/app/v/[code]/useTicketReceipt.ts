"use client";

import { useState } from "react";

export type Receipt = { perk: string; at: string };

function storageKey(args: { spaceId: string; epoch: number; shopId: string }): string {
  return `night-street.perk.${args.spaceId}.${args.epoch}.${args.shopId}`;
}

function readReceipt(key: string): Receipt | null {
  const stored = window.sessionStorage.getItem(key);
  return stored ? (JSON.parse(stored) as Receipt) : null;
}

export function useTicketReceipt(args: { spaceId: string; epoch: number; shopId: string }): {
  receipt: Receipt | null;
  receive(receipt: Receipt): void;
} {
  const key = storageKey(args);
  const [receipt, setReceipt] = useState(() => readReceipt(key));
  return {
    receipt,
    receive: (next) => {
      window.sessionStorage.setItem(key, JSON.stringify(next));
      setReceipt(next);
    },
  };
}
