import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Timer } from "lucide-react";

import {
  formatClock,
  timeLeftMs,
  URGENT_MS,
  type TurnTimerInfo,
} from "../../lib/turnTimer";

interface TurnClockProps {
  timer: TurnTimerInfo;
  onTimeUp: () => void;
}

export function TurnClock({
  timer,
  onTimeUp,
}: TurnClockProps) {
  const receivedAt = useMemo(
    () => Date.now(),
    [timer.deadline, timer.serverNow],
  );

  const [now, setNow] = useState(
    () => Date.now(),
  );

  const lastAsked = useRef(0);

  useEffect(() => {
    const id = window.setInterval(
      () => setNow(Date.now()),
      100,
    );

    return () => window.clearInterval(id);
  }, []);

  const left = timeLeftMs(
    timer,
    receivedAt,
    now,
  );

  useEffect(() => {
    if (
      left > -300 ||
      now - lastAsked.current < 1000
    ) {
      return;
    }

    lastAsked.current = now;
    onTimeUp();
  }, [left, now, onTimeUp]);

  const fraction = Math.min(
    1,
    Math.max(0, left / timer.limitMs),
  );

  const urgency =
    left <= URGENT_MS
      ? "is-urgent"
      : fraction <= 0.4
        ? "is-warning"
        : "is-normal";

  return (
    <div
      className={`turn-clock ff-turn-clock ${urgency}`}
      role="timer"
      aria-label={`${Math.max(
        0,
        Math.ceil(left / 1000),
      )} seconds remaining`}
    >
      <div className="ff-clock-heading">
        <Timer
          size={18}
          aria-hidden="true"
        />

        <span className="turn-clock-time">
          {formatClock(left)}
        </span>
      </div>

      <span
        className="turn-clock-bar"
        aria-hidden="true"
      >
        <span
          style={{
            width: `${fraction * 100}%`,
          }}
        />
      </span>
    </div>
  );
}