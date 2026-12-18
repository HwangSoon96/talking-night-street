"use client";

import { clockLabel } from "./format";
import { Notice } from "./Notice";

export function StaleNotice({ failing, at }: { failing: boolean; at: string }) {
  if (!failing) return null;
  return (
    <Notice
      title={`인터넷이 끊겨 ${clockLabel(at)}에 확인한 내용이에요. 이어지면 새로 보여 드릴게요`}
    />
  );
}
