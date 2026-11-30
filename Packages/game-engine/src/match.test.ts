
import { describe, expect, it } from "vitest";

import {
  createMatch,
  getMatchActor,
  passMatchAction,
  playMatchCreature,
  getPlayerCardCounts,
} from "./match";

import type { MatchState } from "./match";
import type { PlayerId } from "./types";

function finishTurnWithPasses(
  match: MatchState
): MatchState {
  let current = match;

  for (let i = 0; i < 3; i++) {
    const actor = getMatchActor(current);

    if (!actor) {
      throw new Error("Expected an active player.");
    }

    current = passMatchAction(current, actor);
  }

  return current;
}

function finishRoundWithPasses(
  match: MatchState
): MatchState {
  let current = match;

  for (let i = 0; i < 3; i++) {
    current = finishTurnWithPasses(current);
  }

  return current;
}

function winRound(
  match: MatchState,
  player: PlayerId
): MatchState {
  let current = match;
  let played = 0;

  for (let turn = 0; turn < 3; turn++) {
    for (let window = 0; window < 3; window++) {
      const actor = getMatchActor(current);

      if (!actor) {
        throw new Error("Unexpected match end.");
      }

      if (actor === player && played < 2) {
        const moduleId =
          player === "player1"
            ? played
            : played + 3;

        const card = current.players[player].hand[0];

        if (!card) {
          throw new Error("Expected a card in hand.");
        }

        current = playMatchCreature(
          current,
          player,
          moduleId,
          card.id
        );

        played++;
      } else {
        current = passMatchAction(current, actor);
      }
    }
  }

  return current;
}

describe("match progression", () => {
  it("selects player1 when the random roll is below 0.5", () => {
    const match = createMatch(() => 0.49);

    expect(match.startingPlayer).toBe("player1");
    expect(getMatchActor(match)).toBe("player1");
  });

  it("selects player2 when the random roll is at least 0.5", () => {
    const match = createMatch(() => 0.5);

    expect(match.startingPlayer).toBe("player2");
    expect(getMatchActor(match)).toBe("player2");
  });

  it("rejects invalid random values", () => {
    expect(() => createMatch(() => -1)).toThrow();
    expect(() => createMatch(() => 1)).toThrow();
    expect(() => createMatch(() => NaN)).toThrow();
  });

  it("does not end a round after two turns", () => {
    let match = createMatch(() => 0);

    match = finishTurnWithPasses(match);
    match = finishTurnWithPasses(match);

    expect(match.game.round).toBe(1);
    expect(match.game.turn).toBe(3);
    expect(match.completedRounds).toHaveLength(0);
  });

  it("replays drawn rounds without awarding a victory", () => {
    let match = createMatch(() => 0);

    match = finishRoundWithPasses(match);

    expect(match.completedRounds).toHaveLength(1);
    expect(match.completedRounds[0].result.winner).toBeNull();

    expect(match.roundWins).toEqual({
      player1: 0,
      player2: 0,
    });

    expect(match.game.round).toBe(2);
    expect(match.game.turn).toBe(1);

    expect(
      match.game.modules.every(
        (module) => module.creatures.length === 0
      )
    ).toBe(true);
  });

  it("alternates the starting player each round", () => {
    let match = createMatch(() => 0);

    expect(getMatchActor(match)).toBe("player1");

    match = finishRoundWithPasses(match);

    expect(getMatchActor(match)).toBe("player2");

    match = finishRoundWithPasses(match);

    expect(getMatchActor(match)).toBe("player1");
  });

  it("awards one victory for winning two lanes", () => {
    const match = winRound(
      createMatch(() => 0),
      "player1"
    );

    expect(match.roundWins.player1).toBe(1);
    expect(match.roundWins.player2).toBe(0);
    expect(match.status).toBe("playing");
    expect(match.game.round).toBe(2);
  });

  it("ends the match after two round victories", () => {
    let match = createMatch(() => 0);

    match = winRound(match, "player1");
    match = winRound(match, "player1");

    expect(match.roundWins.player1).toBe(2);
    expect(match.status).toBe("finished");
    expect(match.winner).toBe("player1");
    expect(getMatchActor(match)).toBeNull();
    expect(match.completedRounds).toHaveLength(2);
  });

  it("rejects actions after the match ends", () => {
    let match = createMatch(() => 0);

    match = winRound(match, "player1");
    match = winRound(match, "player1");

    expect(() =>
      passMatchAction(match, "player1")
    ).toThrow("The match has already ended.");
  });
});

describe("match resources", () => {
  it("creates a five-card opening hand for both players", () => {
    const match = createMatch(() => 0);

    expect(match.players.player1.hand).toHaveLength(5);
    expect(match.players.player2.hand).toHaveLength(5);

    expect(match.players.player1.deck).toHaveLength(15);
    expect(match.players.player2.deck).toHaveLength(15);
  });

  it("does not draw between action windows", () => {
    let match = createMatch(() => 0);

    match = passMatchAction(match, "player1");
    match = passMatchAction(match, "player2");

    expect(match.players.player1.hand).toHaveLength(5);
    expect(match.players.player2.hand).toHaveLength(5);
  });

  it("draws one card for both players when a new turn begins", () => {
    const match = finishTurnWithPasses(
      createMatch(() => 0)
    );

    expect(match.game.turn).toBe(2);

    expect(match.players.player1.hand).toHaveLength(6);
    expect(match.players.player2.hand).toHaveLength(6);

    expect(match.players.player1.deck).toHaveLength(14);
    expect(match.players.player2.deck).toHaveLength(14);
  });

  it("removes a played card from its owner's hand", () => {
    const match = createMatch(() => 0);
    const card = match.players.player1.hand[0];

    const next = playMatchCreature(
      match,
      "player1",
      0,
      card.id
    );

    expect(next.players.player1.hand).toHaveLength(4);

    expect(
      next.game.modules[0].creatures[0].id
    ).toBe(card.id);
  });

  it("preserves the played card's instance identity", () => {
    const match = createMatch(() => 0);
    const card = match.players.player1.hand[0];

    const next = playMatchCreature(
      match,
      "player1",
      0,
      card.id
    );

    const creature =
      next.game.modules[0].creatures[0];

    expect(creature.id).toBe(card.id);
    expect(creature.cardId).toBe(card.cardId);
  });

  it("rejects cards that are not in hand", () => {
    const match = createMatch(() => 0);

    expect(() =>
      playMatchCreature(
        match,
        "player1",
        0,
        match.players.player1.deck[0].id
      )
    ).toThrow("Card is not in player's hand");
  });

  it("rejects playing an opponent's card", () => {
    const match = createMatch(() => 0);

    expect(() =>
      playMatchCreature(
        match,
        "player1",
        0,
        match.players.player2.hand[0].id
      )
    ).toThrow("Card is not in player's hand");
  });

  it("rejects playing outside the player's action window", () => {
    const match = createMatch(() => 0);

    expect(() =>
      playMatchCreature(
        match,
        "player2",
        3,
        match.players.player2.hand[0].id
      )
    ).toThrow("It is not this player's action window.");
  });

  it("does not consume a card after an illegal placement", () => {
    const match = createMatch(() => 0);
    const card = match.players.player1.hand[0];

    expect(() =>
      playMatchCreature(
        match,
        "player1",
        3,
        card.id
      )
    ).toThrow();

    expect(match.players.player1.hand).toHaveLength(5);
  });

  it("does not mutate the original match when playing a card", () => {
    const match = createMatch(() => 0);

    playMatchCreature(
      match,
      "player1",
      0,
      match.players.player1.hand[0].id
    );

    expect(match.players.player1.hand).toHaveLength(5);
    expect(match.game.modules[0].creatures).toHaveLength(0);
  });

  it("preserves hands and decks between rounds", () => {
    const match = finishRoundWithPasses(
      createMatch(() => 0)
    );

    expect(match.game.round).toBe(2);

    expect(match.players.player1.hand).toHaveLength(8);
    expect(match.players.player2.hand).toHaveLength(8);

    expect(match.players.player1.deck).toHaveLength(12);
    expect(match.players.player2.deck).toHaveLength(12);
  });

  it("moves battlefield cards into discard after a round", () => {
    const match = winRound(
      createMatch(() => 0),
      "player1"
    );

    expect(match.players.player1.discard).toHaveLength(2);

    expect(
      match.game.modules.every(
        (module) => module.creatures.length === 0
      )
    ).toBe(true);
  });

  it("preserves discard piles across multiple rounds", () => {
    let match = winRound(
      createMatch(() => 0),
      "player1"
    );

    const discardedIds =
      match.players.player1.discard.map(
        (card) => card.id
      );

    match = finishRoundWithPasses(match);

    expect(
      match.players.player1.discard.map(
        (card) => card.id
      )
    ).toEqual(discardedIds);
  });

  it("discards battlefield cards after drawn rounds", () => {
    let match = createMatch(() => 0);

    match = playMatchCreature(
      match,
      "player1",
      0,
      match.players.player1.hand[0].id
    );

    match = playMatchCreature(
      match,
      "player2",
      4,
      match.players.player2.hand[0].id
    );

    match = passMatchAction(match, "player1");

    match = finishTurnWithPasses(match);
    match = finishTurnWithPasses(match);

    expect(match.completedRounds[0].result.winner).toBeNull();

    expect(match.players.player1.discard).toHaveLength(1);
    expect(match.players.player2.discard).toHaveLength(1);
  });

  it("does not draw additional cards after match victory", () => {
    let match = createMatch(() => 0);

    match = winRound(match, "player1");
    match = winRound(match, "player1");

    expect(match.status).toBe("finished");

    expect(match.players.player1.deck).toHaveLength(10);
    expect(match.players.player2.deck).toHaveLength(10);
  });

  it("allows play to continue after decks are exhausted", () => {
    let match = createMatch(() => 0);

    for (let i = 0; i < 18; i++) {
      match = finishTurnWithPasses(match);
    }

    expect(match.status).toBe("playing");

    expect(match.players.player1.deck).toHaveLength(0);
    expect(match.players.player2.deck).toHaveLength(0);

    expect(match.players.player1.hand).toHaveLength(20);
    expect(match.players.player2.hand).toHaveLength(20);
  });
});

describe("match card conservation", () => {
  it("preserves twenty cards per player during gameplay", () => {
    let match = createMatch(() => 0);

    match = playMatchCreature(
      match,
      "player1",
      0,
      match.players.player1.hand[0].id
    );

    expect(
      getPlayerCardCounts(match, "player1").total
    ).toBe(20);

    expect(
      getPlayerCardCounts(match, "player2").total
    ).toBe(20);
  });

  it("preserves twenty cards per player after round transitions", () => {
    let match = createMatch(() => 0);

    match = winRound(match, "player1");
    match = finishRoundWithPasses(match);

    expect(
      getPlayerCardCounts(match, "player1").total
    ).toBe(20);

    expect(
      getPlayerCardCounts(match, "player2").total
    ).toBe(20);
  });

  it("preserves unique card identities throughout a match", () => {
    let match = createMatch(() => 0);

    match = winRound(match, "player1");
    match = winRound(match, "player1");

    for (const player of ["player1", "player2"] as const) {
      const resources = match.players[player];

      const battlefield = match.game.modules
        .filter((module) => module.owner === player)
        .flatMap((module) => module.creatures);

      const ids = [
        ...resources.deck.map((card) => card.id),
        ...resources.hand.map((card) => card.id),
        ...resources.discard.map((card) => card.id),
        ...battlefield.map((creature) => creature.id),
      ];

      expect(ids).toHaveLength(20);
      expect(new Set(ids).size).toBe(20);
    }
  });
});
