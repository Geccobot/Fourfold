import { STARTER_DECKS, type StarterDeck } from "@fourfold/game-engine/starterDecks";

/** True when two decks hold the same cards, in any order. */
export function sameCards(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/** The prebuilt deck these cards match, if any. */
export function findStarterDeck(cards: readonly string[]): StarterDeck | undefined {
  return STARTER_DECKS.find((deck) => sameCards(deck.cards, cards));
}

/**
 * A deck's display name: the name the player gave it, else the prebuilt
 * deck's name if the cards match one, else "Custom deck".
 */
export function deckName(cards: readonly string[], customName = ""): string {
  return customName.trim() || findStarterDeck(cards)?.name || "Custom deck";
}

/** Longest player and deck names (the server enforces the same limits). */
export const PLAYER_NAME_MAX = 24;
export const DECK_NAME_MAX = 32;

/** A player's display name, falling back to "Player One" / "Player Two". */
export function playerLabel(player: "player1" | "player2", name = ""): string {
  return name.trim() || (player === "player1" ? "Player One" : "Player Two");
}
