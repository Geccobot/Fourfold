
import { describe, expect, it } from "vitest";

import {
  createMatch,
  getMatchActor,
  getPlayerCardCounts,
  passMatchAction,
  playMatchCard,
  playMatchCreature,
} from "./match";

import {
  createMixedSandboxDeck,
  validateDeck,
  SANDBOX_DECK_RULES,
} from "./deck";

import {
  getCardType,
} from "./cards";

import {
  isModuleProtected,
} from "./effects";

import type {
  MatchState,
} from "./match";

import type {
  PlayerId,
  EffectTargets,
} from "./types";

const TEST_DECK = [
  "ember-knight",
  "scorching-ruin",
  "tidal-insight",
  "displacement",
  "ancient-bastion",
  "gale-wanderer",
  "stone-warden",
  "drowned-oracle",
];

function createTestMatch(
  startingHandSize = 8
): MatchState {
  return createMatch({
    decks: {
      player1: TEST_DECK,
      player2: TEST_DECK,
    },

    deckRules: {
      deckSize: TEST_DECK.length,
      maxCopies: 1,
      startingHandSize,
    },

    random: () => 0,
  });
}

function findHandCard(
  match: MatchState,
  player: PlayerId,
  cardId: string
) {
  const card = match.players[player].hand.find(
    (item) => item.cardId === cardId
  );

  if (!card) {
    throw new Error(
      `Expected ${cardId} in ${player}'s hand.`
    );
  }

  return card;
}

function play(
  match: MatchState,
  player: PlayerId,
  cardId: string,
  moduleId: number,
  targets: EffectTargets = {}
): MatchState {
  const card = findHandCard(
    match,
    player,
    cardId
  );

  return playMatchCard(
    match,
    player,
    moduleId,
    card.id,
    targets
  );
}

function finishTurn(
  match: MatchState
): MatchState {
  let current = match;

  const round = current.game.round;
  const turn = current.game.turn;

  while (
    current.status === "playing" &&
    current.game.round === round &&
    current.game.turn === turn
  ) {
    const actor = getMatchActor(current);

    if (!actor) {
      throw new Error(
        "Expected an active player."
      );
    }

    current = passMatchAction(
      current,
      actor
    );
  }

  return current;
}

function finishRound(
  match: MatchState
): MatchState {
  let current = match;
  const round = current.game.round;

  while (
    current.status === "playing" &&
    current.game.round === round
  ) {
    current = finishTurn(current);
  }

  return current;
}

function expectConservation(
  match: MatchState
): void {
  for (const player of [
    "player1",
    "player2",
  ] as const) {
    expect(
      getPlayerCardCounts(match, player).total
    ).toBe(TEST_DECK.length);
  }
}

describe("mixed prototype deck", () => {
  it("contains twenty cards", () => {
    expect(
      createMixedSandboxDeck()
    ).toHaveLength(20);
  });

  it("contains all eight prototype cards", () => {
    expect(
      new Set(createMixedSandboxDeck()).size
    ).toBe(8);
  });

  it("contains twelve creatures, six spells and two supports", () => {
    const deck = createMixedSandboxDeck();

    expect(
      deck.filter(
        (id) => getCardType(id) === "creature"
      )
    ).toHaveLength(12);

    expect(
      deck.filter(
        (id) => getCardType(id) === "spell"
      )
    ).toHaveLength(6);

    expect(
      deck.filter(
        (id) => getCardType(id) === "support"
      )
    ).toHaveLength(2);
  });

  it("passes sandbox deck validation", () => {
    expect(() =>
      validateDeck(
        createMixedSandboxDeck(),
        SANDBOX_DECK_RULES
      )
    ).not.toThrow();
  });
});

describe("generic match card play", () => {
  it("plays a creature directly from the hand", () => {
    const match = play(
      createTestMatch(),
      "player1",
      "ember-knight",
      0
    );

    expect(
      match.players.player1.hand
    ).toHaveLength(7);

    expect(
      match.game.modules[0].creatures
    ).toHaveLength(1);

    expectConservation(match);
  });

  it("moves a spell from hand to the pending zone", () => {
    const match = play(
      createTestMatch(),
      "player1",
      "scorching-ruin",
      3
    );

    expect(
      match.players.player1.hand
    ).toHaveLength(7);

    expect(
      match.game.pendingSpells
    ).toHaveLength(1);

    expect(
      match.players.player1.discard
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("moves a support from hand to the battlefield", () => {
    const match = play(
      createTestMatch(),
      "player1",
      "ancient-bastion",
      0
    );

    expect(
      match.players.player1.hand
    ).toHaveLength(7);

    expect(
      match.game.modules[0].supports
    ).toHaveLength(1);

    expectConservation(match);
  });

  it("rejects cards belonging to the other player's hand", () => {
    const match = createTestMatch();

    const card = findHandCard(
      match,
      "player2",
      "tidal-insight"
    );

    expect(() =>
      playMatchCard(
        match,
        "player1",
        0,
        card.id
      )
    ).toThrow("Card is not in player's hand");
  });

  it("rejects spells through the legacy creature API", () => {
    const match = createTestMatch();

    const card = findHandCard(
      match,
      "player1",
      "tidal-insight"
    );

    expect(() =>
      playMatchCreature(
        match,
        "player1",
        0,
        card.id
      )
    ).toThrow("Card is not a creature.");
  });

  it("does not consume cards after an illegal placement", () => {
    const match = createTestMatch();

    expect(() =>
      play(
        match,
        "player1",
        "ancient-bastion",
        99
      )
    ).toThrow("Module does not exist.");

    expect(
      match.players.player1.hand
    ).toHaveLength(8);

    expectConservation(match);
  });
});

describe("spell discard lifecycle", () => {
  it("discards a spell after resolution", () => {
    let match = createTestMatch();

    const card = findHandCard(
      match,
      "player1",
      "scorching-ruin"
    );

    match = play(
      match,
      "player1",
      "scorching-ruin",
      3
    );

    match = finishTurn(match);

    expect(
      match.players.player1.discard
    ).toContainEqual(card);

    expect(
      match.game.pendingSpells
    ).toHaveLength(0);

    expect(
      match.game.resolvedCards
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("discards a spell even when its effect fizzles", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "scorching-ruin",
      3
    );

    match = finishTurn(match);

    expect(
      match.game.lastTurnEvents.some(
        (event) =>
          event.type === "effect-fizzled"
      )
    ).toBe(true);

    expect(
      match.players.player1.discard
    ).toHaveLength(1);

    expectConservation(match);
  });

  it("discards a spell to its owner rather than the targeted module owner", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "scorching-ruin",
      5
    );

    match = finishTurn(match);

    expect(
      match.players.player1.discard
    ).toHaveLength(1);

    expect(
      match.players.player2.discard
    ).toHaveLength(0);
  });

  it("does not discard the same spell twice", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "scorching-ruin",
      3
    );

    match = finishTurn(match);
    match = finishTurn(match);

    expect(
      match.players.player1.discard
    ).toHaveLength(1);

    expectConservation(match);
  });
});

describe("resource effect integration", () => {
  it("does not draw additional cards before resolution", () => {
    const match = play(
      createTestMatch(5),
      "player1",
      "tidal-insight",
      0
    );

    expect(
      match.players.player1.hand
    ).toHaveLength(4);

    expect(
      match.players.player1.deck
    ).toHaveLength(3);
  });

  it("draws two additional cards plus the normal turn draw", () => {
    let match = play(
      createTestMatch(5),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);

    expect(
      match.players.player1.hand
    ).toHaveLength(7);

    expect(
      match.players.player1.deck
    ).toHaveLength(0);

    expect(
      match.players.player1.discard
    ).toHaveLength(1);

    expect(
      match.players.player2.hand
    ).toHaveLength(6);

    expectConservation(match);
  });

  it("clears processed resource instructions", () => {
    let match = play(
      createTestMatch(5),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);

    expect(
      match.game.resourceEffects
    ).toHaveLength(0);
  });

  it("logs the actual number of cards drawn", () => {
    let match = play(
      createTestMatch(5),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);

    expect(
      match.game.lastTurnEvents
    ).toContainEqual(
      expect.objectContaining({
        type: "cards-drawn",
        player: "player1",
        amount: 2,
        turn: 1,
      })
    );
  });

  it("handles a deck with fewer cards than requested", () => {
    let match = play(
      createTestMatch(7),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);

    expect(
      match.game.lastTurnEvents
    ).toContainEqual(
      expect.objectContaining({
        type: "cards-drawn",
        amount: 1,
      })
    );

    expect(
      match.players.player1.deck
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("handles drawing from an empty deck", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);

    expect(
      match.game.lastTurnEvents
    ).toContainEqual(
      expect.objectContaining({
        type: "cards-drawn",
        amount: 0,
      })
    );

    expectConservation(match);
  });

  it("does not execute resource effects again next turn", () => {
    let match = play(
      createTestMatch(5),
      "player1",
      "tidal-insight",
      0
    );

    match = finishTurn(match);
    match = finishTurn(match);

    expect(
      match.game.lastTurnEvents.some(
        (event) =>
          event.type === "cards-drawn"
      )
    ).toBe(false);

    expectConservation(match);
  });
});

describe("support ownership and persistence", () => {
  it("retains a support after turn resolution", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "ancient-bastion",
      0
    );

    match = finishTurn(match);

    expect(
      match.game.modules[0].supports
    ).toHaveLength(1);

    expect(
      isModuleProtected(match.game.modules[0])
    ).toBe(true);

    expect(
      match.players.player1.discard
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("counts supports according to card ownership", () => {
    const match = play(
      createTestMatch(),
      "player1",
      "ancient-bastion",
      3
    );

    expect(
      getPlayerCardCounts(
        match,
        "player1"
      ).battlefield
    ).toBe(1);

    expect(
      getPlayerCardCounts(
        match,
        "player2"
      ).battlefield
    ).toBe(0);

    expectConservation(match);
  });

  it("discards supports at the end of a drawn round", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "ancient-bastion",
      0
    );

    match = finishRound(match);

    expect(match.game.round).toBe(2);

    expect(
      match.players.player1.discard
    ).toHaveLength(1);

    expect(
      match.game.modules[0].supports
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("returns enemy-module supports to their original owner", () => {
    let match = createTestMatch();

    const card = findHandCard(
      match,
      "player1",
      "ancient-bastion"
    );

    match = play(
      match,
      "player1",
      "ancient-bastion",
      4
    );

    match = finishRound(match);

    expect(
      match.players.player1.discard
    ).toContainEqual(card);

    expect(
      match.players.player2.discard
    ).toHaveLength(0);

    expectConservation(match);
  });

  it("clears continuous protection between rounds", () => {
    let match = play(
      createTestMatch(),
      "player1",
      "ancient-bastion",
      0
    );

    match = finishRound(match);

    expect(
      isModuleProtected(match.game.modules[0])
    ).toBe(false);
  });
});

describe("mixed card conservation", () => {
  it("preserves all cards through a mixed action sequence", () => {
    let match = createTestMatch();

    match = play(
      match,
      "player1",
      "ember-knight",
      0
    );

    expectConservation(match);

    match = play(
      match,
      "player2",
      "scorching-ruin",
      0,
      {
        targetCreatureId:
          match.game.modules[0].creatures[0].id,
      }
    );

    expectConservation(match);

    match = play(
      match,
      "player1",
      "ancient-bastion",
      0
    );

    expectConservation(match);

    expect(
      match.game.modules[0].creatures[0]
        .currentScore
    ).toBe(5);

    expect(
      match.players.player2.discard
    ).toHaveLength(1);
  });

  it("preserves all cards through a round transition", () => {
    let match = createTestMatch();

    match = play(
      match,
      "player1",
      "ember-knight",
      0
    );

    match = play(
      match,
      "player2",
      "scorching-ruin",
      0
    );

    match = play(
      match,
      "player1",
      "ancient-bastion",
      0
    );

    match = finishRound(match);

    expect(match.game.round).toBe(2);

    expect(
      match.players.player1.discard
    ).toHaveLength(2);

    expect(
      match.players.player2.discard
    ).toHaveLength(1);

    expectConservation(match);
  });

  it("does not mutate the original match during card play", () => {
    const match = createTestMatch();

    const snapshot = JSON.stringify(match);

    play(
      match,
      "player1",
      "tidal-insight",
      0
    );

    expect(
      JSON.stringify(match)
    ).toBe(snapshot);
  });

  it("does not mutate the original match during resolution", () => {
    const match = play(
      createTestMatch(),
      "player1",
      "tidal-insight",
      0
    );

    const snapshot = JSON.stringify(match);

    finishTurn(match);

    expect(
      JSON.stringify(match)
    ).toBe(snapshot);
  });

  it("preserves unique instance identities across all live zones", () => {
    let match = createTestMatch();

    match = play(
      match,
      "player1",
      "ember-knight",
      0
    );

    match = play(
      match,
      "player2",
      "ancient-bastion",
      0
    );

    match = play(
      match,
      "player1",
      "tidal-insight",
      0
    );

    const ids = [
      ...match.players.player1.deck.map(
        (card) => card.id
      ),
      ...match.players.player1.hand.map(
        (card) => card.id
      ),
      ...match.players.player1.discard.map(
        (card) => card.id
      ),

      ...match.players.player2.deck.map(
        (card) => card.id
      ),
      ...match.players.player2.hand.map(
        (card) => card.id
      ),
      ...match.players.player2.discard.map(
        (card) => card.id
      ),

      ...match.game.modules.flatMap(
        (module) =>
          module.creatures.map(
            (card) => card.id
          )
      ),

      ...match.game.modules.flatMap(
        (module) =>
          (module.supports ?? []).map(
            (card) => card.id
          )
      ),

      ...(match.game.pendingSpells ?? []).map(
        (card) => card.id
      ),

      ...(match.game.resolvedCards ?? []).map(
        (card) => card.id
      ),
    ];

    expect(ids).toHaveLength(16);

    expect(
      new Set(ids).size
    ).toBe(16);
  });
});
