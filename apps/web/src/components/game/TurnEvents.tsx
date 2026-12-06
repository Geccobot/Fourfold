import { useId, useState } from "react";

import {
  ArrowLeftRight,
  ChevronDown,
  CircleSlash,
  Eye,
  Layers,
  Lock,
  ScrollText,
  Shield,
  Shuffle,
  Skull,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import type {
  PlayerId,
  ResolutionEvent,
} from "@fourfold/game-engine/types";

import {
  eventKind,
  eventText,
  type EventIcon,
} from "../../lib/turnEvents";

const ICONS: Record<EventIcon, LucideIcon> = {
  reveal: Eye,
  spark: Sparkles,
  up: TrendingUp,
  down: TrendingDown,
  destroy: Skull,
  shield: Shield,
  move: ArrowLeftRight,
  draw: Layers,
  return: Undo2,
  lock: Lock,
  fizzle: CircleSlash,
  shuffle: Shuffle,
};

interface TurnEventListProps {
  events: ResolutionEvent[];
  names: Record<PlayerId, string>;
}

export function TurnEventList({
  events,
  names,
}: TurnEventListProps) {
  return (
    <ol className="turn-event-list">
      {events.map((event, index) => {
        const { tone, icon } = eventKind(
          event.type,
        );

        const Icon = ICONS[icon];

        return (
          <li
            key={`${event.turn}-${index}`}
            className={`turn-event tone-${tone}`}
            data-event-icon={icon}
          >
            <span
              className="turn-event-icon"
              aria-hidden="true"
            >
              <Icon size={16} />
            </span>

            <span className="ff-log-event-message">
              {eventText(event.message, names)}
            </span>

            <span
              className="ff-log-event-index"
              aria-hidden="true"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const OPEN_KEY = "fourfold-turn-events-open";

function initiallyOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) !== "0";
  } catch {
    return true;
  }
}

export function TurnEvents({
  events,
  names,
}: TurnEventListProps) {
  const [open, setOpen] = useState(initiallyOpen);

  const contentId = useId();

  const toggle = () => {
    const next = !open;

    setOpen(next);

    try {
      localStorage.setItem(
        OPEN_KEY,
        next ? "1" : "0",
      );
    } catch {
      // The log still toggles without storage.
    }
  };

  return (
    <section
      className={`turn-events${open ? " is-open" : ""}`}
      aria-label="Battle log"
    >
      <button
        type="button"
        className="turn-events-header"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={contentId}
      >
        <span className="ff-log-heading">
          <ScrollText
            size={21}
            aria-hidden="true"
          />

          <span className="ff-log-heading-copy">
            <strong>Battle Log</strong>

            <small>
              {events.length > 0
                ? `Turn ${events[0].turn}`
                : "No resolved turns"}
            </small>
          </span>
        </span>

        <span className="turn-events-count">
          {events.length}{" "}
          {events.length === 1
            ? "event"
            : "events"}

          <ChevronDown
            size={16}
            aria-hidden="true"
          />
        </span>
      </button>

      <div
        id={contentId}
        className="ff-log-body"
        hidden={!open}
      >
        {events.length > 0 ? (
          <TurnEventList
            events={events}
            names={names}
          />
        ) : (
          <p
            style={{
              color: "#a99a80",
              fontSize: "0.85rem",
              padding: "12px 4px",
              margin: 0,
            }}
          >
            No events yet.
          </p>
        )}
      </div>
    </section>
  );
}