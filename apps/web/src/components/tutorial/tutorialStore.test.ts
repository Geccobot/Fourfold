import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "fourfold-tutorial-seen";

async function freshStore() {
  vi.resetModules();
  return (await import("./tutorialStore")).useTutorialStore;
}

describe("tutorial", () => {
  beforeEach(() => localStorage.clear());

  it("opens by itself on a first visit", async () => {
    const store = await freshStore();
    expect(store.getState().open).toBe(true);
  });

  it("stays closed once it was skipped or finished", async () => {
    const store = await freshStore();
    store.getState().goToStep(2);
    store.getState().closeTutorial();

    expect(store.getState()).toMatchObject({ open: false, step: 0 });
    expect(localStorage.getItem(KEY)).toBe("1");
    expect((await freshStore()).getState().open).toBe(false);
  });

  it("can be reopened from the start at any time", async () => {
    localStorage.setItem(KEY, "1");
    const store = await freshStore();

    store.getState().openTutorial();
    expect(store.getState()).toMatchObject({ open: true, step: 0 });
  });
});
