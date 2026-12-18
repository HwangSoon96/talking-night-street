import { useEffect, useRef } from "react";
import { LoadingScreen, RetryNotice } from "@/app/_shared/ui";

export const START_OVER_FAILED = "골목을 처음으로 돌리지 못했어요. 인터넷을 확인해 주세요.";

export function FreshShow({
  failed,
  pending,
  onStartOver,
}: {
  failed: boolean;
  pending: boolean;
  onStartOver: () => void;
}) {
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    onStartOver();
  }, [onStartOver]);

  return failed ? (
    <RetryNotice message={START_OVER_FAILED} onRetry={onStartOver} pending={pending} />
  ) : (
    <LoadingScreen />
  );
}
