"use client";

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "main" | "plain" | "quiet";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  pending?: boolean;
  pendingLabel?: string;
};

function classesOf(variant: ButtonVariant, className?: string) {
  return [styles.button, styles[variant], className].filter(Boolean).join(" ");
}

export function Button({
  variant = "plain",
  pending = false,
  pendingLabel = "잠시만요",
  className,
  type = "button",
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={classesOf(variant, className)}
      disabled={disabled || pending}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function ButtonLink({
  variant = "main",
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant }) {
  return (
    <a {...rest} className={`${classesOf(variant, className)} ${styles.link}`}>
      {children}
    </a>
  );
}

export function ButtonRow({
  weights = "even",
  children,
}: {
  weights?: "even" | "wide-last";
  children: ReactNode;
}) {
  return (
    <div className={`${styles.row} ${weights === "wide-last" ? styles.wideLast : ""}`}>
      {children}
    </div>
  );
}
