import { STARTER_DECKS, type StarterDeck } from "@fourfold/game-engine/starterDecks";

export function sameCards(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

export function findStarterDeck(cards: readonly string[]): StarterDeck | undefined {
  return STARTER_DECKS.find((deck) => sameCards(deck.cards, cards));
}

export function deckName(cards: readonly string[], customName = ""): string {
  return customName.trim() || findStarterDeck(cards)?.name || "Custom deck";
}

export const PLAYER_NAME_MAX = 24;
export const DECK_NAME_MAX = 32;

export function playerLabel(player: "player1" | "player2", name = ""): string {
  return name.trim() || (player === "player1" ? "Player One" : "Player Two");
}
