import { live } from "./live";

export const $ = (i) => document.getElementById(i);

export const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

export function startViewState() {
  try {
    const a = JSON.parse(localStorage.getItem("office.agenda"));
    if (Array.isArray(a)) live.agenda = a;
  } catch {}
}
