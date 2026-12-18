"use client";

import { useEffect, useRef, useState } from "react";
import type { Item } from "@/app/_shared/api/types";

const LEAVING_MS = 1200;

type Ghost = { item: Item; index: number; word: string };

export function useLeavingItems(
  items: Item[] | undefined,
  visible: boolean,
  wordFor: (shopId: string) => string,
) {
  const previous = useRef<Item[] | undefined>(undefined);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);

  useEffect(() => {
    const before = previous.current;
    previous.current = items;
    if (!before || !items || !visible) return;
    const left = before
      .map((item, index) => ({ item, index, word: wordFor(item.id) }))
      .filter(({ item }) => !items.some((other) => other.id === item.id));
    if (left.length === 0) return;
    setGhosts((current) => [...current, ...left]);
    setTimeout(
      () => setGhosts((current) => current.filter((ghost) => !left.includes(ghost))),
      LEAVING_MS,
    );
  }, [items, visible, wordFor]);

  const shown = items ? [...items] : [];
  const leaving: Record<string, string> = {};
  for (const ghost of ghosts) {
    if (shown.some((item) => item.id === ghost.item.id)) continue;
    shown.splice(Math.min(ghost.index, shown.length), 0, ghost.item);
    leaving[ghost.item.id] = ghost.word;
  }
  return { shown, leaving };
}
