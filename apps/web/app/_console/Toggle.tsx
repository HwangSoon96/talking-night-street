import styles from "./Operations.module.css";

export function Toggle({
  label,
  value,
  pressed,
  disabled,
  onClick,
}: {
  label: string;
  value: string;
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <span>{label}</span>
      <small>{value}</small>
    </button>
  );
}
