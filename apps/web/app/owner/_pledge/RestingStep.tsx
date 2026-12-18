import { AlleySays, Button } from "@/app/_shared/ui";

export function RestingBody() {
  return (
    <AlleySays
      title={"오늘은 쉬는 걸로\n두었어요"}
      sub="아직 아무것도 저장하지 않았어요. 마음이 바뀌면 다시 계산해 볼 수 있어요."
      mark
    />
  );
}

export function RestingDock({ onReconsider }: { onReconsider: () => void }) {
  return (
    <Button variant="main" onClick={onReconsider}>
      다시 생각해 볼게요
    </Button>
  );
}
