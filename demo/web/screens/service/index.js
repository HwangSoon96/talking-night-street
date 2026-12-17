import { startState } from "./state";
import { startTalk } from "./talk";
import { startNightLog } from "./night-log";
import { startActions } from "./actions";
import { startEntry } from "./entry";
import { startDoor } from "./door";
import { startLayout } from "./layout";

let started = false;

export function startService() {
  if (started) return;
  started = true;
  startState();
  startTalk();
  startNightLog();
  startActions();
  startEntry();
  startDoor();
  startLayout();
}
