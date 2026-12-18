"use client";

import { useState } from "react";

type CopyNotice = "none" | "copied" | "manual";

const NOTICE_TEXT: Record<CopyNotice, string> = {
  none: "",
  copied: "복사했어요",
  manual: "주소를 길게 눌러 복사하세요",
};

export function useCopy(): {
  notice: string;
  copy(text: string, element: HTMLElement | null): Promise<void>;
  clear(): void;
} {
  const [notice, setNotice] = useState<CopyNotice>("none");

  async function copy(text: string, element: HTMLElement | null) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("copied");
    } catch {
      if (element) window.getSelection()?.selectAllChildren(element);
      setNotice("manual");
    }
  }

  return { notice: NOTICE_TEXT[notice], copy, clear: () => setNotice("none") };
}
