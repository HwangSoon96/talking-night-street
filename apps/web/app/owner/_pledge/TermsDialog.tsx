import * as Dialog from "@radix-ui/react-dialog";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Button, Segmented, type SegmentedOption } from "@/app/_shared/ui";
import {
  CLOSE_HOURS,
  LAST_ORDERS,
  STAFF_COUNTS,
  validateOptionalWholeNumber,
  validatePercent,
  validatePerk,
  validateWholeNumber,
  type PledgeFormValues,
} from "./pledgeForm";
import styles from "./TermsDialog.module.css";

const LAST_ORDER_OPTIONS: SegmentedOption[] = LAST_ORDERS.map((value) => {
  const [hour, minute] = value.split(":").map(Number);
  return { value, label: minute === 0 ? `${hour - 12}시` : `${hour - 12}시 ${minute}분` };
});

const STAFF_OPTIONS: SegmentedOption[] = STAFF_COUNTS.map((value) => ({
  value,
  label: value === "0" ? "없음" : `${value}명`,
}));

const CLOSE_OPTIONS: SegmentedOption[] = CLOSE_HOURS.map((value) => ({
  value,
  label: `${Number(value) - 12}시`,
}));

const FIVE_OPTIONS: SegmentedOption[] = [
  { value: "0", label: "아니요" },
  { value: "1", label: "네" },
];

const PERK_OPTIONS: SegmentedOption[] = [
  { value: "none", label: "없음" },
  { value: "drink", label: "음료 1잔" },
  { value: "egg", label: "계란찜 1개" },
  { value: "custom", label: "직접 적기" },
];

type TermsDialogProps = {
  form: UseFormReturn<PledgeFormValues>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdited: () => void;
  onDone: () => void;
};

export function TermsDialog({ form, open, onOpenChange, onEdited, onDone }: TermsDialogProps) {
  const { control, register, formState, getValues } = form;
  const perkKind = useWatch({ control, name: "perkKind" });

  function choose(apply: () => void) {
    apply();
    onEdited();
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content} aria-describedby={undefined}>
          <Dialog.Title className={styles.title}>우리 가게 조건</Dialog.Title>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onDone();
            }}
          >
            <Controller
              control={control}
              name="lastOrder"
              render={({ field }) => (
                <Segmented
                  label="마지막 주문"
                  name="lastOrder"
                  options={LAST_ORDER_OPTIONS}
                  value={field.value}
                  onChange={(value) => choose(() => form.setValue("lastOrder", value))}
                />
              )}
            />
            <Controller
              control={control}
              name="staff"
              render={({ field }) => (
                <Segmented
                  label="더 일할 직원"
                  name="staff"
                  options={STAFF_OPTIONS}
                  value={String(field.value)}
                  onChange={(value) => choose(() => form.setValue("staff", Number(value)))}
                />
              )}
            />
            <Controller
              control={control}
              name="close"
              render={({ field }) => (
                <Segmented
                  label="평소 닫는 시각"
                  name="close"
                  options={CLOSE_OPTIONS}
                  value={field.value}
                  onChange={(value) => choose(() => form.setValue("close", value))}
                />
              )}
            />
            <Controller
              control={control}
              name="five"
              render={({ field }) => (
                <Segmented
                  label="직원이 모두 5명 이상인가요?"
                  name="five"
                  options={FIVE_OPTIONS}
                  value={field.value}
                  onChange={(value) =>
                    choose(() => form.setValue("five", value === "1" ? "1" : "0"))
                  }
                />
              )}
            />
            <Controller
              control={control}
              name="perkKind"
              render={({ field }) => (
                <Segmented
                  label="그 밤에 드릴 혜택 (안 드려도 돼요)"
                  name="perkKind"
                  options={PERK_OPTIONS}
                  value={field.value}
                  onChange={(value) =>
                    choose(() => form.setValue("perkKind", value as PledgeFormValues["perkKind"]))
                  }
                />
              )}
            />
            {perkKind === "custom" ? (
              <label className={styles.field}>
                혜택 적기
                <input
                  type="text"
                  autoComplete="off"
                  {...register("perkText", {
                    onChange: onEdited,
                    validate: (perkText) =>
                      validatePerk({ perkKind: getValues("perkKind"), perkText }),
                  })}
                />
                {formState.errors.perkText ? (
                  <span role="alert">{formState.errors.perkText.message}</span>
                ) : null}
              </label>
            ) : null}
            <label className={styles.field}>
              시급(원)
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                {...register("wage", {
                  onChange: onEdited,
                  validate: (wage) =>
                    validateWholeNumber(wage, { label: "시급", min: 1, max: 100000 }),
                })}
              />
              {formState.errors.wage ? (
                <span role="alert">{formState.errors.wage.message}</span>
              ) : null}
            </label>
            <label className={styles.field}>
              재료비(%)
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                {...register("foodPercent", { onChange: onEdited, validate: validatePercent })}
              />
              {formState.errors.foodPercent ? (
                <span role="alert">{formState.errors.foodPercent.message}</span>
              ) : null}
            </label>
            <label className={styles.field}>
              한 번 결제 금액(원)
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                {...register("ticket", {
                  onChange: onEdited,
                  validate: (ticket) =>
                    validateOptionalWholeNumber(ticket, {
                      label: "결제 금액",
                      min: 1,
                      max: 10000000,
                    }),
                })}
              />
              {formState.errors.ticket ? (
                <span role="alert">{formState.errors.ticket.message}</span>
              ) : null}
            </label>
            <p className={styles.small}>
              비워 두면 결제 몇 건인지는 보여 드리지 않아요. 혜택에 드는 돈, 임대료, 공과금, 카드
              수수료는 계산에 빠져 있어요.
            </p>
            <Button variant="main" type="submit">
              이대로 할게요
            </Button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
