import { beforeAll, describe, it, expect } from "vitest";
import { registerAlphaCards } from "@fourfold/game-engine/registerAlpha";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";
import { deckSchema } from "../src/schemas/deckSchema.js";

beforeAll(() => registerAlphaCards());

const DECK = [...STARTER_DECKS[0].cards];

describe("Deck validation", () => {
  it("should accept a valid 20-card deck with two copies of a card", () => {
    const result = deckSchema.safeParse({ name: "Fire Deck", cardIds: DECK });

    expect(result.success).toBe(true);
  });

  it("should reject an empty deck name", () => {
    const result = deckSchema.safeParse({ name: "", cardIds: DECK });

    expect(result.success).toBe(false);
  });

  it("should reject an empty card list", () => {
    const result = deckSchema.safeParse({ name: "Fire Deck", cardIds: [] });

    expect(result.success).toBe(false);
  });

  it("should reject a deck that is not exactly 20 cards", () => {
    expect(deckSchema.safeParse({ name: "Short", cardIds: DECK.slice(0, 19) }).success).toBe(false);
    expect(deckSchema.safeParse({ name: "Long", cardIds: [...DECK, "FAL-F02"] }).success).toBe(false);
  });

  it("should reject unknown card IDs", () => {
    const result = deckSchema.safeParse({
      name: "Invalid Deck",
      cardIds: [...DECK.slice(0, 19), "fake-card"],
    });

    expect(result.success).toBe(false);
  });

  it("should reject more than two copies of a card", () => {
    const result = deckSchema.safeParse({
      name: "Triple Deck",
      cardIds: [...DECK.slice(0, 19), DECK[0]],
    });

    expect(result.success).toBe(false);
  });
});
