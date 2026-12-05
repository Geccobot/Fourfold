import { describe, expect, it } from "vitest";
import app from "../src/app.js";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";

const DECK = [...STARTER_DECKS[1].cards];

async function createMatch() {
  const response = await app.inject({
    method: "POST",
    url: "/api/matches",
    payload: { player1Deck: DECK, player2Deck: DECK },
  });
  expect(response.statusCode).toBe(201);
  return response.json().matchId as string;
}

describe("match routes validation", () => {
  it("rejects a match whose decks are not exactly 20 cards", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/matches",
      payload: { player1Deck: DECK.slice(0, 19), player2Deck: DECK },
    });

    expect(response.statusCode).toBe(400);
  });

  it("rejects a pass with no body instead of crashing", async () => {
    const matchId = await createMatch();
    const response = await app.inject({ method: "POST", url: `/api/matches/${matchId}/actions/pass` });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("Invalid pass request");
  });

  it("rejects a pass for an unknown player", async () => {
    const matchId = await createMatch();
    const response = await app.inject({
      method: "POST",
      url: `/api/matches/${matchId}/actions/pass`,
      payload: { player: "player3" },
    });

    expect(response.statusCode).toBe(400);
  });

  it("accepts a valid pass from the acting player", async () => {
    const matchId = await createMatch();
    const state = (await app.inject({ method: "GET", url: `/api/matches/${matchId}/state` })).json();
    const response = await app.inject({
      method: "POST",
      url: `/api/matches/${matchId}/actions/pass`,
      payload: { player: state.activePlayer },
    });

    expect(response.statusCode).toBe(200);
  });
});
