"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";
import styles from "./ConfirmSheet.module.css";

export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  pending = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  pending?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content}>
          <Dialog.Title className={styles.title}>{title}</Dialog.Title>
          <Dialog.Description className={styles.body}>{body}</Dialog.Description>
          <div className={styles.row}>
            <button type="button" className={styles.cancel} onClick={() => onOpenChange(false)}>
              {cancelLabel}
            </button>
            <Button
              variant="main"
              className={styles.confirm}
              pending={pending}
              pendingLabel="보내는 중이에요"
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
