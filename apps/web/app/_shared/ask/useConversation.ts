"use client";

import { useRef, useState } from "react";
import { useChat } from "@/app/_shared/api/mutations";
import type { Reply } from "@/app/_shared/api/types";

export type Entry = {
  id: number;
  question: string;
  status: "pending" | "answered" | "failed";
  reply?: Reply;
};

export function useConversation() {
  const chat = useChat("owner");
  const [entries, setEntries] = useState<Entry[]>([]);
  const nextId = useRef(1);

  function patch(id: number, change: Partial<Entry>) {
    setEntries((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)),
    );
  }

  function run(id: number, question: string, onAnswered?: () => void) {
    chat.mutate(question, {
      onSuccess: (envelope) => {
        patch(id, { status: "answered", reply: envelope.data });
        onAnswered?.();
      },
      onError: () => patch(id, { status: "failed" }),
    });
  }

  function ask(question: string, onAnswered?: () => void) {
    const id = nextId.current++;
    setEntries((current) => [...current, { id, question, status: "pending" }]);
    run(id, question, onAnswered);
  }

  function retry(id: number) {
    const entry = entries.find((candidate) => candidate.id === id);
    if (!entry) return;
    patch(id, { status: "pending" });
    run(id, entry.question);
  }

  return { entries, ask, retry, busy: entries.some((entry) => entry.status === "pending") };
}
