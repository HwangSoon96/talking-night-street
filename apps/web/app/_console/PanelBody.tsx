import type { Snapshot } from "@/app/_shared/api/types";
import { RetryNotice } from "@/app/_shared/ui";
import { Footnote } from "./Footnote";
import { JoinQr } from "./JoinQr";
import { Operations } from "./Operations";
import { SideBySide } from "./SideBySide";
import { SIDE_BY_SIDE_QUERY, useMediaQuery } from "./useMediaQuery";

export function PanelBody({
  snapshot,
  now,
  loadFailed,
  reloading,
  onReload,
  creatingSpace,
  onNewSpace,
}: {
  snapshot: Snapshot | undefined;
  now: string;
  loadFailed: boolean;
  reloading: boolean;
  onReload: () => void;
  creatingSpace: boolean;
  onNewSpace: (done: () => void) => void;
}) {
  const sideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY);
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
