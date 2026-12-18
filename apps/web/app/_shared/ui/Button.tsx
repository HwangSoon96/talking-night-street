"use client";

import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "main" | "plain" | "quiet";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  pending?: boolean;
  pendingLabel?: string;
};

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
  const classes = [styles.button, styles[variant], className].filter(Boolean).join(" ");
  return (
    <button {...rest} type={type} className={classes} disabled={disabled || pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function ButtonRow({
  weights = "even",
  children,
}: {
  weights?: "even" | "wide-last";
  children: React.ReactNode;
}) {
  return (
    <div className={`${styles.row} ${weights === "wide-last" ? styles.wideLast : ""}`}>
      {children}
    </div>
  );
}
