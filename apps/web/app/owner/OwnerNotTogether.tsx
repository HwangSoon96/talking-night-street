"use client";

import type { ReactNode } from "react";
import type { Owner } from "@/app/_shared/api/types";
import { AlleySays, GlassCard, type Entrance } from "@/app/_shared/ui";
import { OwnerFrame } from "./OwnerFrame";

export function OwnerNotTogether({
  owner,
  now,
  actions,
  failing,
  entrance,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  failing: boolean;
  entrance: Entrance;
}) {
  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      entrance={entrance}
      lead={<AlleySays title={"함께 연 밤이\n아니었어요"} focusOnChange />}
      failing={failing}
      contentKey="not-together"
    >
      <GlassCard>
        <b>이번 금요일은 평소대로 닫았어요</b>
        함께 열지 않은 밤이라 매출은 여쭙지 않을게요.
      </GlassCard>
    </OwnerFrame>
  );
}
