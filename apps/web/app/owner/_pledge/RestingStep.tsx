import { AlleySays, Button, GlassCard, clockLabel, cueMark } from "@/app/_shared/ui";
import type { Owner } from "@/app/_shared/api/types";

export function RestingLead() {
  return <AlleySays title={"이번 주는\n쉬어 가요"} />;
}

export function RestingBody({ owner }: { owner: Owner }) {
  return (
    <GlassCard>
      <b>금요일은 평소처럼 닫으세요</b>밤 {clockLabel(owner.cost.close)}에 닫으시면 돼요. 함께 여는
      집에서 빼 두었어요. 수요일 밤 9시 전에 다시 저장하시면 함께할 수 있어요. 다음 금요일에 다시
      여쭤볼게요.
    </GlassCard>
  );
}

export function RestingDock({ onReconsider }: { onReconsider: () => void }) {
  return (
    <Button {...cueMark("reconsider")} onClick={onReconsider}>
      다시 생각해 볼게요
    </Button>
  );
}
