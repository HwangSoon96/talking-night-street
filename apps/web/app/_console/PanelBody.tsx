import type { Snapshot } from "@/app/_shared/api/types";
import { Button, RetryNotice } from "@/app/_shared/ui";
import { Footnote } from "./Footnote";
import { JoinQr } from "./JoinQr";
import { Operations } from "./Operations";
import { SideBySide } from "./SideBySide";
import { SIDE_BY_SIDE_QUERY, useMediaQuery } from "./useMediaQuery";

function StartSpace({
  pending,
  failed,
  onStart,
}: {
  pending: boolean;
  failed: boolean;
  onStart: () => void;
}) {
  if (failed) {
    return (
      <RetryNotice
        message="골목을 열지 못했어요. 인터넷을 확인해 주세요."
        onRetry={onStart}
        pending={pending}
      />
    );
  }
  return (
    <Button variant="main" pending={pending} pendingLabel="골목을 여는 중이에요" onClick={onStart}>
      시연 시작하기
    </Button>
  );
}

export function PanelBody({
  hasSpace,
  snapshot,
  now,
  loadFailed,
  reloading,
  onReload,
  creatingSpace,
  startFailed,
  onStart,
  onNewSpace,
}: {
  hasSpace: boolean;
  snapshot: Snapshot | undefined;
  now: string;
  loadFailed: boolean;
  reloading: boolean;
  onReload: () => void;
  creatingSpace: boolean;
  startFailed: boolean;
  onStart: () => void;
  onNewSpace: (done: () => void) => void;
}) {
  const sideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY);
  if (!hasSpace) {
    return (
      <>
        <StartSpace pending={creatingSpace} failed={startFailed} onStart={onStart} />
        <Footnote />
      </>
    );
  }
  return (
    <>
      {snapshot ? (
        <Operations
          snapshot={snapshot}
          now={now}
          creatingSpace={creatingSpace}
          onNewSpace={onNewSpace}
        />
      ) : loadFailed ? (
        <RetryNotice
          message="밤의 상태를 불러오지 못했어요."
          onRetry={onReload}
          pending={reloading}
        />
      ) : (
        <p role="status">밤의 상태를 불러오고 있어요</p>
      )}
      {sideBySide ? <SideBySide /> : null}
      {snapshot ? <JoinQr snapshot={snapshot} /> : null}
      <Footnote />
    </>
  );
}
