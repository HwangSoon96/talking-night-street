import { ConfirmSheet } from "@/app/_shared/ui";

export function NewSpaceConfirm({
  open,
  onOpenChange,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      title="새 공간을 만들까요?"
      body="지금 공간의 QR과 링크는 더 쓸 수 없어요"
      confirmLabel="새 공간 만들기"
      cancelLabel="그만두기"
      onConfirm={onConfirm}
      pending={pending}
    />
  );
}
