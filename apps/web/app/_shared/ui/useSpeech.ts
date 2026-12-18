"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export type SpeechLabel = "듣기" | "그만" | "소리 없음";

const READABLE =
  '[data-screen="guest"] :is(main h1, main header p, main li, main [data-card], [data-speak])';
const SILENT_LABEL_MS = 4000;

function subscribe() {
  return () => {};
}

function supportsSpeech(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function readableText(): string {
  const seen = new Set<Element>();
  return [...document.querySelectorAll<HTMLElement>(READABLE)]
    .filter((element) => !seen.has(element) && seen.add(element))
    .map((element) => (element.innerText ?? element.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(". ");
}

export function useSpeech(resetKey: string) {
  const supported = useSyncExternalStore(subscribe, supportsSpeech, () => false);
  const [label, setLabel] = useState<SpeechLabel>("듣기");
  const talking = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hush = useCallback(() => {
    talking.current = false;
    if (timer.current) clearTimeout(timer.current);
    window.speechSynthesis?.cancel();
    setLabel("듣기");
  }, []);

  useEffect(() => hush, [hush, resetKey]);

  const toggle = useCallback(() => {
    if (talking.current) {
      hush();
      return;
    }
    let started = false;
    const finish = () => {
      const was = talking.current;
      talking.current = false;
      if (was && !started) {
        setLabel("소리 없음");
        timer.current = setTimeout(() => setLabel("듣기"), SILENT_LABEL_MS);
      } else setLabel("듣기");
    };
    talking.current = true;
    setLabel("그만");
    const utterance = new SpeechSynthesisUtterance(readableText());
    utterance.lang = "ko-KR";
    utterance.rate = 0.9;
    utterance.onstart = () => {
      started = true;
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [hush]);

  return { supported, label, toggle };
}
