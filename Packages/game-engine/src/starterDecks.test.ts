import { describe, expect, it } from "vitest";
import { STARTER_DECKS } from "./starterDecks";
import { registerAlphaCards } from "./registerAlpha";
import { validateDeck } from "./deck";
import { CARD_REGISTRY } from "./cards";

registerAlphaCards();

describe("starter decks", () => {
  it("has one deck per element", () => {
    expect(STARTER_DECKS.map((deck) => deck.element).sort()).toEqual(["earth", "fire", "water", "wind"]);
  });

  it.each(STARTER_DECKS)("$name is a legal 20-card deck of its element", (deck) => {
    expect(deck.cards).toHaveLength(20);
    expect(() => validateDeck(deck.cards)).not.toThrow();
    for (const id of deck.cards) expect(CARD_REGISTRY[id]?.element).toBe(deck.element);
  });
});
