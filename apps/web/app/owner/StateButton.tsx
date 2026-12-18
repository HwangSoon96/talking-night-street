"use client";

import type { ShopState } from "@/app/_shared/api/types";
import { Button, cueMark, type ButtonVariant, type Cue } from "@/app/_shared/ui";
import type { ShopStateChange } from "./useShopStateChange";

export function StateButton({
  target,
  change,
  variant = "plain",
  cue,
  children,
}: {
  target: ShopState;
  change: ShopStateChange;
  variant?: ButtonVariant;
  cue?: Cue;
  children: string;
}) {
  return (
    <Button
      {...(cue ? cueMark(cue) : {})}
      variant={variant}
      pending={change.pendingState === target}
      pendingLabel="보내는 중이에요"
      disabled={change.blocked}
      onClick={() => change.request(target)}
    >
      {children}
    </Button>
  );
}
