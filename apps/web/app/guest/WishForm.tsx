"use client";

import { useForm } from "react-hook-form";
import { Button } from "@/app/_shared/ui";
import styles from "./guest.module.css";

type WishValues = { text: string };

const MAX_WISH_LENGTH = 60;

export function WishForm({
  pending,
  placeholder,
  onSend,
}: {
  pending: boolean;
  placeholder: string;
  onSend: (text: string, done: () => void) => void;
}) {
  const { register, handleSubmit, reset } = useForm<WishValues>({ defaultValues: { text: "" } });

  return (
    <form
      className={styles.wishForm}
      onSubmit={handleSubmit(({ text }) => {
        const trimmed = text.trim();
        if (trimmed) onSend(trimmed, () => reset({ text: "" }));
      })}
    >
      <label className={styles.visuallyHidden} htmlFor="guest-wish">
        먹고 싶은 것을 말로 적기
      </label>
      <input
        id="guest-wish"
        className={styles.wishInput}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={MAX_WISH_LENGTH}
        placeholder={placeholder}
        {...register("text")}
      />
      <Button
        type="submit"
        variant="main"
        className={styles.wishSend}
        pending={pending}
        pendingLabel="찾는 중이에요"
      >
        찾기
      </Button>
    </form>
  );
}
