"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTurnedAway } from "@/app/_shared/api/mutations";
import { Stepper } from "@/app/_shared/ui";

const MAX_TURNED_AWAY = 99;

export function TurnedAwayStepper() {
  const turn = useTurnedAway();
  const [total, setTotal] = useState<number | null>(null);

  function change(delta: 1 | -1) {
    if (turn.isPending) return;
    turn.mutate(delta, {
      onSuccess: (envelope) => setTotal(envelope.data.total),
      onError: () => toast.error("저장하지 못했어요. 한 번 더 눌러 주세요"),
    });
  }

  return (
    <Stepper
      label="돌려보낸 손님"
      value={total ?? 0}
      min={total === null ? 1 : 0}
      max={MAX_TURNED_AWAY}
      unit="팀"
      shown={total === null ? "돌려보낸 손님 아직 안 적었어요" : `돌려보낸 손님 ${total}팀`}
      onChange={(next) => change(next > (total ?? 0) ? 1 : -1)}
    />
  );
}
