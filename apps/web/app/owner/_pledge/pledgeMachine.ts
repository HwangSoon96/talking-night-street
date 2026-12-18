export type PledgeStatus =
  | "briefing"
  | "resting"
  | "editing"
  | "reviewing"
  | "looking"
  | "saving"
  | "saved";

export type PledgeEvent =
  | "accept"
  | "rest"
  | "reconsider"
  | "previewed"
  | "look"
  | "back"
  | "edit"
  | "save"
  | "saved"
  | "conflict"
  | "failed"
  | "revise"
  | "suggest";

const NEXT: Record<PledgeStatus, Partial<Record<PledgeEvent, PledgeStatus>>> = {
  briefing: { accept: "editing", rest: "resting", suggest: "editing" },
  resting: { reconsider: "briefing", suggest: "editing" },
  editing: { previewed: "reviewing", suggest: "editing", edit: "editing", rest: "resting" },
  reviewing: {
    edit: "editing",
    look: "looking",
    save: "saving",
    suggest: "editing",
    rest: "resting",
  },
  looking: { back: "reviewing", edit: "editing", save: "saving", suggest: "editing" },
  saving: { saved: "saved", conflict: "editing", failed: "reviewing" },
  saved: { revise: "editing", suggest: "editing" },
};

export function transition(status: PledgeStatus, event: PledgeEvent): PledgeStatus {
  return NEXT[status][event] ?? status;
}
