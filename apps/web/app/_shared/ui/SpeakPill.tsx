"use client";

import { Pill } from "./Pill";
import { useSpeech } from "./useSpeech";

export function SpeakPill({ resetKey }: { resetKey: string }) {
  const speech = useSpeech(resetKey);
  if (!speech.supported) return null;
  return (
    <Pill icon="듣기" compact onClick={speech.toggle} aria-live="polite">
      {speech.label}
    </Pill>
  );
}
