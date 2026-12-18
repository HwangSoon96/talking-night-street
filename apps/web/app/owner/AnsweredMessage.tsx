"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type AnsweredMessage = { id: string | null; markAnswered(id: string): void };

const AnsweredMessageContext = createContext<AnsweredMessage>({ id: null, markAnswered: () => {} });

export function AnsweredMessageProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  return (
    <AnsweredMessageContext value={{ id, markAnswered: setId }}>{children}</AnsweredMessageContext>
  );
}

export function useAnsweredMessage(): AnsweredMessage {
  return useContext(AnsweredMessageContext);
}
