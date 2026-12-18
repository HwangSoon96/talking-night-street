import styles from "./WalkMap.module.css";

function element(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function anchored(child: HTMLElement): HTMLElement {
  const holder = element("div", styles.at);
  holder.append(child);
  return holder;
}

export function startContent(): HTMLElement {
  const start = element("div", styles.start);
  start.append(element("i"), element("span", undefined, "지금 계신 곳"));
  return anchored(start);
}

export function pinContent(label: string): HTMLElement {
  const pin = element("div", styles.pin);
  pin.append(
    element("span", styles.tag, label),
    element("i", styles.stem),
    element("u", styles.dot),
  );
  return anchored(pin);
}

export function gonePinContent(label: string, below = false): HTMLElement {
  const pin = element("div", `${styles.pin} ${styles.gone} ${below ? styles.below : ""}`);
  pin.append(
    element("span", styles.tag, label),
    element("i", styles.stem),
    element("u", styles.dot),
  );
  return anchored(pin);
}

export function lampContent(): HTMLElement {
  return anchored(element("i", styles.lamp));
}
