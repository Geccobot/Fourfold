import { describe, expect, it } from "vitest";
import { getModuleStatus } from "./moduleStatus";

describe("getModuleStatus", () => {
  it("is open by default", () => {
    expect(getModuleStatus({}, 1)).toMatchObject({ locked: false, protected: false });
  });

  it("stays locked for the whole round", () => {
    const status = getModuleStatus({ lockedThroughTurn: "round" }, 3);
    expect(status).toMatchObject({ locked: true, lockLabel: "Locked" });
    expect(status.lockText).toMatch(/rest of the round/);
  });

  it("is locked only through the given turn", () => {
    expect(getModuleStatus({ lockedThroughTurn: 2 }, 2)).toMatchObject({ locked: true, lockLabel: "Locked · T2" });
    expect(getModuleStatus({ lockedThroughTurn: 2 }, 3).locked).toBe(false);
  });

  it("reports protection from score reduction", () => {
    expect(getModuleStatus({ protectedFromReduction: true }, 1).protected).toBe(true);
  });
});
