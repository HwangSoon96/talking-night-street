import { startViewState } from "./view-state";
import { startScreen } from "./screen";

let started = false;

export function startOffice() {
  if (started) return;
  started = true;
  startViewState();
  startScreen();
}
