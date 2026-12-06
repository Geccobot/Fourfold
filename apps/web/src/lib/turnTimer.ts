export interface TurnTimerInfo {
  deadline: number;
  limitMs: number;
  serverNow: number;
}

/**
 * Time left on the current move. Uses only the server's own clock
 * (deadline - serverNow) plus how long ago this device got the answer, so a
 * device whose clock is wrong still counts down correctly.
 */
export function timeLeftMs(timer: TurnTimerInfo, receivedAt: number, now: number): number {
  return timer.deadline - timer.serverNow - (now - receivedAt);
}

/** "0:45", "0:07"; never below zero. */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The last seconds are shown as urgent. */
export const URGENT_MS = 10_000;
