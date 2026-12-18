import { useState } from "react";
import {
  AlleySays,
  Button,
  ButtonRow,
  PhoneScreen,
  RetryNotice,
  SHOP_NAMES,
  ShopLane,
} from "@/app/_shared/ui";
import { NewSpaceConfirm } from "./NewSpaceConfirm";
import styles from "./Door.module.css";

export const DOOR_NOW = "2026-12-18T14:00:00Z";

const LANE = Object.entries(SHOP_NAMES).map(([id, shop]) => ({
  id,
  name: shop.name,
  kind: shop.kind,
  lit: true,
}));

export function Door({
  hasSpace,
  pending,
  failed,
  onStart,
  onContinue,
}: {
  hasSpace: boolean;
  pending: boolean;
  failed: boolean;
  onStart: () => void;
  onContinue: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <PhoneScreen
      time="night"
      weather="sun"
      now={DOOR_NOW}
      label="말하는 밤골목 첫 화면"
      dock={
        <>
          {failed ? (
            <RetryNotice
              message="골목을 열지 못했어요. 인터넷을 확인해 주세요."
              onRetry={onStart}
              pending={pending}
            />
          ) : null}
          {hasSpace ? (
            <ButtonRow weights="wide-last">
              <Button onClick={() => setConfirming(true)}>처음부터</Button>
              <Button variant="main" onClick={onContinue}>
                이어서 하기
              </Button>
            </ButtonRow>
          ) : (
            <Button
              variant="main"
              pending={pending}
              pendingLabel="골목을 여는 중이에요"
              onClick={onStart}
            >
              시연 시작하기
            </Button>
          )}
        </>
      }
    >
      <ShopLane shops={LANE} />
      <p className={styles.small}>가게와 숫자는 시연용 가상 자료예요.</p>
      <AlleySays
        mark
        title={"안녕하세요,\n저 화양사거리 골목이에요"}
        sub="지금 네 집이 불을 켜 두었어요."
      />
      <NewSpaceConfirm
        open={confirming}
        onOpenChange={setConfirming}
        pending={pending}
        onConfirm={() => {
          onStart();
          setConfirming(false);
        }}
      />
    </PhoneScreen>
  );
}
