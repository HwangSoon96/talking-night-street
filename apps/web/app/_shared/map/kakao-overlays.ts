import { ICONS, type Shape } from "@/app/_shared/ui/icons";
import { kindIcon } from "@/app/_shared/ui/Icon";
import styles from "./WalkMap.module.css";

const SVG_NS = "http://www.w3.org/2000/svg";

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

function iconNode(kind: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 256 256");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");
  const shapes: readonly Shape[] = ICONS[kindIcon(kind)];
  for (const shape of shapes) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", shape.d);
    if (shape.stroke) {
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", String(shape.stroke));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
    } else if (shape.opacity !== undefined) {
      path.setAttribute("opacity", String(shape.opacity));
    }
    svg.append(path);
  }
  return svg;
}

export function startContent(heading: number): HTMLElement {
  const start = element("div", styles.start);
  const cone = element("u");
  cone.style.transform = `rotate(${heading}deg)`;
  start.append(cone, element("i"), element("span", undefined, "지금 계신 곳"));
  return anchored(start);
}

export function pinContent(input: { name: string; kind: string; note: string }): HTMLElement {
  const pin = element("div", styles.pin);
  const window = element("span", styles.win);
  window.append(iconNode(input.kind));
  const words = element("span");
  words.append(element("b", undefined, input.name), document.createTextNode(input.note));
  const tag = element("span", styles.tag);
  tag.append(window, words);
  pin.append(tag, element("i"), element("u"));
  return anchored(pin);
}

export function gonePinContent(label: string): HTMLElement {
  const pin = element("div", `${styles.pin} ${styles.off}`);
  pin.append(element("span", styles.tag, label), element("i"), element("u"));
  return anchored(pin);
}

export function lampContent(): HTMLElement {
  return anchored(element("i", styles.lamp));
}
