import { describe, expect, it } from "vitest";
import { createGame, passAction, playCard } from "./engine";
import type { GameState } from "./types";

const creature = (game: GameState, id: string) =>
  game.modules.flatMap((module) => module.creatures).find((item) => item.id === id);

/** Player One opens with Ember Knight; Player Two answers with Drowned Oracle. */
function oracleAnswers(targets: { targetCreatureId?: string }) {
  let game = createGame();
  game = playCard(game, "player1", 0, "ember-knight", "fire-1");
  game = playCard(game, "player2", 3, "drowned-oracle", "water-1", targets);
  return game;
}

describe("Drowned Oracle reveals its target when played", () => {
  it("flips the chosen face-down enemy creature immediately", () => {
    const game = oracleAnswers({ targetCreatureId: "fire-1" });

    expect(creature(game, "fire-1")?.revealed).toBe(true);
    // The Oracle itself stays hidden until the turn resolves.
    expect(creature(game, "water-1")?.revealed).toBe(false);
    expect(game.phase).toBe("final-response");
  });

  it("records the reveal once the turn resolves, instead of fizzling", () => {
    const game = passAction(oracleAnswers({ targetCreatureId: "fire-1" }), "player1");

    const messages = game.lastTurnEvents.map((event) => event.message);
    expect(messages).toContain("Drowned Oracle revealed Ember Knight when it was played.");
    expect(messages.some((message) => /Drowned Oracle's reveal|Ember Knight was already revealed/.test(message))).toBe(false);
  });

  it("cannot reveal the player's own creature", () => {
    let game = createGame();
    game = playCard(game, "player1", 0, "ember-knight", "fire-1");
    game = playCard(game, "player2", 3, "stone-warden", "earth-1");
    // Player One's final response resolves the turn straight away.
    game = playCard(game, "player1", 1, "drowned-oracle", "water-1", { targetCreatureId: "fire-1" });

    const messages = game.lastTurnEvents.map((event) => event.message);
    expect(messages).toContain("Drowned Oracle's reveal had no valid enemy target.");
    expect(messages.some((message) => /when it was played/.test(message))).toBe(false);
  });

  it("does nothing early without a target", () => {
    const game = oracleAnswers({});

    expect(creature(game, "fire-1")?.revealed).toBe(false);
  });
});
