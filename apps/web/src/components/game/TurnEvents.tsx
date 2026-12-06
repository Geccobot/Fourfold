import { useState } from "react";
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
import type { PlayerId, ResolutionEvent } from "@fourfold/game-engine/types";
import { eventKind, eventText, type EventIcon } from "../../lib/turnEvents";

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

/** One line per effect, with an icon and colour for what kind of thing happened. */
export function TurnEventList({ events, names }: TurnEventListProps) {
  return (
    <ol className="turn-event-list">
      {events.map((event, index) => {
        const { tone, icon } = eventKind(event.type);
        const Icon = ICONS[icon];

        return (
          <li key={`${event.turn}-${index}`} className={`turn-event tone-${tone}`}>
            <span className="turn-event-icon" aria-hidden="true">
              <Icon size={12} />
            </span>
            <span>{eventText(event.message, names)}</span>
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

/** The effects of the turn that just resolved. Can be folded away; the choice is remembered. */
export function TurnEvents({ events, names }: TurnEventListProps) {
  const [open, setOpen] = useState(initiallyOpen);

  const toggle = () => {
    setOpen((value) => {
      try {
        localStorage.setItem(OPEN_KEY, value ? "0" : "1");
      } catch {
        // Not remembered; it still toggles.
      }
      return !value;
    });
  };

  if (events.length === 0) return null;

  return (
    <section className={`turn-events${open ? " is-open" : ""}`}>
      <button type="button" className="turn-events-header" onClick={toggle} aria-expanded={open}>
        <span className="eyebrow">
          <ScrollText size={13} aria-hidden="true" /> Last turn&apos;s effects · Turn {events[0].turn}
        </span>
        <span className="turn-events-count">
          {events.length} {events.length === 1 ? "effect" : "effects"}
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </button>
      {open && <TurnEventList events={events} names={names} />}
    </section>
  );
}
