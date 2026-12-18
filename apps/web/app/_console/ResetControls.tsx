import { useState } from "react";
import { useReset } from "@/app/_shared/api/mutations";
import { Button, ButtonRow, ConfirmSheet, RetryNotice } from "@/app/_shared/ui";
import { NewSpaceConfirm } from "./NewSpaceConfirm";

export function ResetControls({
  creatingSpace,
  onNewSpace,
}: {
  creatingSpace: boolean;
  onNewSpace: (done: () => void) => void;
}) {
  const reset = useReset();
  const [resetOpen, setResetOpen] = useState(false);
  const [newSpaceOpen, setNewSpaceOpen] = useState(false);
  return (
    <section>
      {reset.isError ? (
        <RetryNotice
          message="처음부터 다시 하지 못했어요."
          onRetry={() => reset.mutate()}
          pending={reset.isPending}
        />
      ) : null}
      <ButtonRow>
        <Button onClick={() => setResetOpen(true)}>처음부터 다시</Button>
        <Button onClick={() => setNewSpaceOpen(true)}>새 공간 만들기</Button>
      </ButtonRow>
      <ConfirmSheet
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="처음부터 다시 할까요?"
        body="지금 밤의 기록이 사라져요"
        confirmLabel="처음부터 하기"
        cancelLabel="그만두기"
        pending={reset.isPending}
        onConfirm={() => reset.mutate(undefined, { onSuccess: () => setResetOpen(false) })}
      />
      <NewSpaceConfirm
        open={newSpaceOpen}
        onOpenChange={setNewSpaceOpen}
        pending={creatingSpace}
        onConfirm={() => onNewSpace(() => setNewSpaceOpen(false))}
      />
    </section>
  );
}
