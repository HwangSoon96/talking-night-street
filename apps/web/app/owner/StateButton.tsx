"use client";

import type { ShopState } from "@/app/_shared/api/types";
import { Button, type ButtonVariant } from "@/app/_shared/ui";
import type { ShopStateChange } from "./useShopStateChange";

export function StateButton({
  target,
  change,
  variant = "plain",
  children,
}: {
  target: ShopState;
  change: ShopStateChange;
  variant?: ButtonVariant;
  children: string;
}) {
  return (
    <Button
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
