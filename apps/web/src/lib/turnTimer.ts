export interface TurnTimerInfo {
  deadline: number;
  limitMs: number;
  serverNow: number;
}

export function timeLeftMs(timer: TurnTimerInfo, receivedAt: number, now: number): number {
  return timer.deadline - timer.serverNow - (now - receivedAt);
}

export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const URGENT_MS = 10_000;
