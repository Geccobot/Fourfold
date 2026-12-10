import { useEffect, useMemo, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { formatClock, timeLeftMs, URGENT_MS, type TurnTimerInfo } from "../../lib/turnTimer";

interface TurnClockProps {
  timer: TurnTimerInfo;
  onTimeUp: () => void;
}

export function TurnClock({ timer, onTimeUp }: TurnClockProps) {
  const receivedAt = useMemo(() => Date.now(), [timer.deadline, timer.serverNow]);
  const [now, setNow] = useState(() => Date.now());
  const lastAsked = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const left = timeLeftMs(timer, receivedAt, now);

  useEffect(() => {
    if (left > -300 || now - lastAsked.current < 1000) return;
    lastAsked.current = now;
    onTimeUp();
  }, [left, now, onTimeUp]);

  const fraction = Math.min(1, Math.max(0, left / timer.limitMs));

  return (
    <div
      className={`turn-clock${left <= URGENT_MS ? " is-urgent" : ""}`}
      role="timer"
      aria-label={`${Math.max(0, Math.ceil(left / 1000))} seconds left for this move`}
    >
      <Timer size={14} aria-hidden="true" />
      <span className="turn-clock-time">{formatClock(left)}</span>
      <span className="turn-clock-bar" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </span>
    </div>
  );
}
