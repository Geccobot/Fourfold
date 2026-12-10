import { create } from "zustand";

export const TUTORIAL_SEEN_KEY = "fourfold-tutorial-seen";

function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markTutorialSeen() {
  try {
    localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
  } catch {
  }
}

interface TutorialState {
  open: boolean;
  step: number;
  openTutorial: () => void;
  closeTutorial: () => void;
  goToStep: (step: number) => void;
}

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
