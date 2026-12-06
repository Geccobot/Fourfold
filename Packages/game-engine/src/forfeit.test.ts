import { describe, expect, it } from "vitest";
import { createMatch, forfeitMatch } from "./match";
import { STARTER_DECKS } from "./starterDecks";
import { registerAlphaCards } from "./registerAlpha";

registerAlphaCards();

const decks = { player1: [...STARTER_DECKS[0].cards], player2: [...STARTER_DECKS[1].cards] };

describe("forfeitMatch", () => {
  it("ends the match in favour of the other player", () => {
    const match = forfeitMatch(createMatch({ decks }), "player2");

    expect(match).toMatchObject({ status: "finished", winner: "player1", endReason: "forfeit" });
  });

  it("does not change a match that is already over", () => {
    const over = forfeitMatch(createMatch({ decks }), "player1");

    expect(forfeitMatch(over, "player2")).toBe(over);
  });
});
