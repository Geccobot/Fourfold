import type { PlayerId, ResolutionEvent } from "@fourfold/game-engine/types";

/** How an event reads at a glance: good, bad, protective, routine or nothing happened. */
export type EventTone = "gain" | "loss" | "guard" | "info" | "quiet";

export type EventIcon =
  | "reveal"
  | "spark"
  | "up"
  | "down"
  | "destroy"
  | "shield"
  | "move"
  | "draw"
  | "return"
  | "lock"
  | "fizzle"
  | "shuffle";

const KINDS: Record<ResolutionEvent["type"], { tone: EventTone; icon: EventIcon }> = {
  "creature-revealed": { tone: "quiet", icon: "reveal" },
  "spell-revealed": { tone: "quiet", icon: "reveal" },
  "support-revealed": { tone: "quiet", icon: "reveal" },
  "spell-resolved": { tone: "info", icon: "spark" },
  "trigger-activated": { tone: "info", icon: "spark" },
  "score-increased": { tone: "gain", icon: "up" },
  "score-reduced": { tone: "loss", icon: "down" },
  "creature-destroyed": { tone: "loss", icon: "destroy" },
  "creature-sacrificed": { tone: "loss", icon: "destroy" },
  "support-removed": { tone: "loss", icon: "destroy" },
  "cards-discarded": { tone: "loss", icon: "destroy" },
  "module-locked": { tone: "loss", icon: "lock" },
  "score-reduction-blocked": { tone: "guard", icon: "shield" },
  "module-protected": { tone: "guard", icon: "shield" },
  "spell-prevented": { tone: "guard", icon: "shield" },
  "creature-moved": { tone: "info", icon: "move" },
  "cards-drawn": { tone: "info", icon: "draw" },
  "card-returned-to-hand": { tone: "info", icon: "return" },
  "spell-returned-to-hand": { tone: "info", icon: "return" },
  "deck-reordered": { tone: "info", icon: "shuffle" },
  "effect-fizzled": { tone: "quiet", icon: "fizzle" },
};

export function eventKind(type: ResolutionEvent["type"]): { tone: EventTone; icon: EventIcon } {
  return KINDS[type] ?? { tone: "info", icon: "spark" };
}

/** Plain words for the engine's trigger names ("activated onTurnEnd"). */
const TRIGGER_TEXT: Record<string, string> = {
  onReveal: "when revealed",
  onTurnStart: "at the start of the turn",
  onTurnEnd: "at the end of the turn",
  onCardDrawn: "when a card was drawn",
  onCardDiscarded: "when a card was discarded",
  onCreatureDestroyed: "when a creature was destroyed",
  onCreatureSacrificed: "when a creature was sacrificed",
  onCreatureMoved: "when a creature moved",
  onScoreReduced: "when a score was reduced",
  onSupportRemoved: "when a support was removed",
  onSpellPrevented: "when a spell was prevented",
  onSpellResolved: "when a spell resolved",
  onSpellPlayed: "when a spell was played",
};

/**
 * Engine messages say "player1" and "activated onTurnEnd"; show the names
 * the players chose and plain words instead.
 */
export function eventText(message: string, names: Record<PlayerId, string>): string {
  return message
    .replace(/\bplayer([12])\b/g, (_, n: string) => names[`player${n}` as PlayerId])
    .replace(/\bactivated (on[A-Z]\w*)\./, (whole, trigger: string) =>
      TRIGGER_TEXT[trigger] ? `triggered ${TRIGGER_TEXT[trigger]}.` : whole,
    );
}
