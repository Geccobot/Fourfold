import { create } from "zustand";

/** Set once the player finishes or skips the tutorial; it then never pops up on its own again. */
export const TUTORIAL_SEEN_KEY = "fourfold-tutorial-seen";

function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === "1";
  } catch {
    return false; // storage blocked (e.g. private mode): treat as a first visit
  }
}

function markTutorialSeen() {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
  } catch {
    // Nothing to do: it will simply show again next visit.
  }
}

interface TutorialState {
  open: boolean;
  step: number;
  /** Reopen from the "How to play" buttons, starting at the first step. */
  openTutorial: () => void;
  /** Finish, skip or close: hide it and remember that it was seen. */
  closeTutorial: () => void;
  goToStep: (step: number) => void;
}

/** Opens by itself on a player's first visit; afterwards only when asked. */
export const useTutorialStore = create<TutorialState>((set) => ({
  open: !hasSeenTutorial(),
  step: 0,
  openTutorial: () => set({ open: true, step: 0 }),
  closeTutorial: () => {
    markTutorialSeen();
    set({ open: false, step: 0 });
  },
  goToStep: (step) => set({ step }),
}));
