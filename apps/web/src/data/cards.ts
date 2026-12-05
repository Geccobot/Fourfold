import { CARD_REGISTRY } from "@fourfold/game-engine/cards";
import type { Element } from "@fourfold/game-engine/types";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";

export const CARD_CATALOG = Object.values(CARD_REGISTRY);

export const CARD_BY_ID = new Map(
  CARD_CATALOG.map((card) => [card.id, card]),
);

/** New players start with prebuilt decks, so they can play right away. */
export const DEFAULT_DECKS = {
  player1: [...STARTER_DECKS[0].cards],
  player2: [...STARTER_DECKS[3].cards],
} as const satisfies Record<"player1" | "player2", readonly string[]>;

/** Player One's starting deck. */
export const DEFAULT_DECK: string[] = [...DEFAULT_DECKS.player1];

/** Every deck must have exactly this many cards (the engine's standard deck rules). */
export const DECK_SIZE = 20;

export const ELEMENT_LABELS: Record<Element, string> = {
  fire: "Fire",
  water: "Water",
  wind: "Wind",
  earth: "Earth",
};