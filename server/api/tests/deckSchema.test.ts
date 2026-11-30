import { describe, it, expect } from "vitest";
import { deckSchema } from "../src/schemas/deckSchema.js";

describe("Deck validation", () => {
  it("should accept a valid deck", () => {
    const result = deckSchema.safeParse({
      name: "Fire Deck",
      cardIds: ["ember-knight", "drowned-oracle"],
    });

    expect(result.success).toBe(true);
  });

  it("should reject an empty deck name", () => {
    const result = deckSchema.safeParse({
      name: "",
      cardIds: ["ember-knight"],
    });

    expect(result.success).toBe(false);
  });

  it("should reject an empty card list", () => {
    const result = deckSchema.safeParse({
      name: "Fire Deck",
      cardIds: [],
    });

    expect(result.success).toBe(false);
  });

  it("should reject unknown card IDs", () => {
    const result = deckSchema.safeParse({
      name: "Invalid Deck",
      cardIds: ["fake-card"],
    });

    expect(result.success).toBe(false);
  });

  it("should reject duplicate card IDs", () => {
    const result = deckSchema.safeParse({
      name: "Duplicate Deck",
      cardIds: ["ember-knight", "ember-knight"],
    });

    expect(result.success).toBe(false);
  });
});