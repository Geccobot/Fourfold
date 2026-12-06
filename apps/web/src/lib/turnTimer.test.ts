import { describe, expect, it } from "vitest";
import { formatClock, timeLeftMs } from "./turnTimer";

describe("turn timer", () => {
  const timer = { deadline: 1_045_000, limitMs: 45_000, serverNow: 1_000_000 };

  it("counts down from what the server said, whatever this device's clock says", () => {
    // This device's clock is 5 minutes ahead of the server's.
    const receivedAt = 1_300_000;
    expect(timeLeftMs(timer, receivedAt, receivedAt)).toBe(45_000);
    expect(timeLeftMs(timer, receivedAt, receivedAt + 12_000)).toBe(33_000);
  });

  it("formats seconds as a clock and stops at zero", () => {
    expect(formatClock(45_000)).toBe("0:45");
    expect(formatClock(6_200)).toBe("0:07");
    expect(formatClock(-3_000)).toBe("0:00");
    expect(formatClock(75_000)).toBe("1:15");
  });
});
