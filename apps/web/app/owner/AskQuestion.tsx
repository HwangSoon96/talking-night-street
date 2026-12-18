"use client";

import { createContext, useContext } from "react";

const AskQuestionContext = createContext<(question: string) => void>(() => {});

export const AskQuestionProvider = AskQuestionContext.Provider;

export function useAskQuestion(): (question: string) => void {
  return useContext(AskQuestionContext);
}
