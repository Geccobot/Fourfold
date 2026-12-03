
import { describe, expect, it } from "vitest";

import {
  createGame,
  playCard,
  passAction,
  getCurrentActor,
  getModuleScore,
} from "./engine";

import {
  isModuleProtected,
} from "./effects";

import type { GameState } from "./types";

function finishTurn(
  state: GameState
): GameState {
  let current = state;
  const turn = current.turn;

  while (current.turn === turn) {
    const actor = getCurrentActor(current);

    if (!actor) {
      throw new Error(
        "Expected an active player."
      );
    }

    current = passAction(current, actor);
  }

  return current;
}

describe("generic card placement", () => {
  it("plays a creature through the generic API", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "ember-knight",
      "creature-1"
    );

    expect(
      state.modules[0].creatures
    ).toHaveLength(1);

    expect(
      state.modules[0].creatures[0].owner
    ).toBe("player1");
  });

  it("still rejects creatures on enemy modules", () => {
    expect(() =>
      playCard(
        createGame(),
        "player1",
        3,
        "ember-knight",
        "creature-1"
      )
    ).toThrow(
      "Cannot place in opponent module."
    );
  });

  it("allows spells on enemy modules", () => {
    const state = playCard(
      createGame(),
      "player1",
      3,
      "scorching-ruin",
      "spell-1"
    );

    expect(
      state.pendingSpells
    ).toHaveLength(1);

    expect(
      state.pendingSpells?.[0].moduleId
    ).toBe(3);
  });

  it("allows supports on enemy modules", () => {
    const state = playCard(
      createGame(),
      "player1",
      3,
      "ancient-bastion",
      "support-1"
    );

    expect(
      state.modules[3].supports
    ).toHaveLength(1);

    expect(
      state.modules[3].supports?.[0].owner
    ).toBe("player1");
  });

  it("rejects nonexistent modules", () => {
    expect(() =>
      playCard(
        createGame(),
        "player1",
        99,
        "tidal-insight",
        "spell-1"
      )
    ).toThrow("Module does not exist.");
  });

  it("rejects duplicate instances across card types", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "ember-knight",
      "shared-id"
    );

    expect(() =>
      playCard(
        state,
        "player2",
        3,
        "ancient-bastion",
        "shared-id"
      )
    ).toThrow("Card is already in play.");
  });

  it("rejects spells outside the action window", () => {
    expect(() =>
      playCard(
        createGame(),
        "player2",
        3,
        "tidal-insight",
        "spell-1"
      )
    ).toThrow(
      "Not this player's action window."
    );
  });
});

describe("spell lifecycle", () => {
  it("keeps a spell face-down until resolution", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    expect(
      state.pendingSpells?.[0].revealed
    ).toBe(false);

    expect(
      state.resourceEffects
    ).toHaveLength(0);
  });

  it("consumes exactly one action window", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    expect(state.phase).toBe(
      "first-response"
    );

    expect(
      getCurrentActor(state)
    ).toBe("player2");
  });

  it("removes spells from the pending zone after resolution", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    state = finishTurn(state);

    expect(
      state.pendingSpells
    ).toHaveLength(0);

    expect(
      state.resolvedCards
    ).toContainEqual({
      id: "spell-1",
      cardId: "tidal-insight",
      owner: "player1",
    });
  });

  it("generates spell reveal and resolution events", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    state = finishTurn(state);

    const eventTypes =
      state.lastTurnEvents.map(
        (event) => event.type
      );

    expect(eventTypes).toContain(
      "spell-revealed"
    );

    expect(eventTypes).toContain(
      "spell-resolved"
    );
  });

  it("resolves Scorching Ruin against an enemy creature", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "gale-wanderer",
      "creature-1"
    );

    state = playCard(
      state,
      "player2",
      0,
      "scorching-ruin",
      "spell-1",
      {
        targetCreatureId: "creature-1",
      }
    );

    state = finishTurn(state);

    expect(
      state.modules[0].creatures[0]
        .currentScore
    ).toBe(1);
  });

  it("allows a spell without a valid target to fizzle", () => {
    let state = playCard(
      createGame(),
      "player1",
      3,
      "scorching-ruin",
      "spell-1"
    );

    state = finishTurn(state);

    expect(
      state.lastTurnEvents.some(
        (event) =>
          event.type === "effect-fizzled"
      )
    ).toBe(true);

    expect(
      state.resolvedCards
    ).toHaveLength(1);
  });

  it("generates a two-card draw instruction for Tidal Insight", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    state = finishTurn(state);

    expect(
      state.resourceEffects
    ).toContainEqual({
      type: "draw-cards",
      player: "player1",
      amount: 2,
      sourceCardId: "spell-1",
    });
  });

  it("does not trigger the same spell again next turn", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    state = finishTurn(state);
    state = finishTurn(state);

    expect(
      state.resourceEffects
    ).toHaveLength(1);

    expect(
      state.resolvedCards
    ).toHaveLength(1);
  });
});

describe("enemy movement", () => {
  it("moves an enemy creature between enemy modules", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "gale-wanderer",
      "creature-1"
    );

    state = playCard(
      state,
      "player2",
      0,
      "displacement",
      "spell-1",
      {
        targetCreatureId: "creature-1",
        destinationModuleId: 2,
      }
    );

    state = finishTurn(state);

    expect(
      state.modules[0].creatures
    ).toHaveLength(0);

    expect(
      state.modules[2].creatures[0].id
    ).toBe("creature-1");

    expect(
      state.modules[2].creatures[0].owner
    ).toBe("player1");
  });

  it("cannot move an enemy creature onto a friendly module", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "gale-wanderer",
      "creature-1"
    );

    state = playCard(
      state,
      "player2",
      0,
      "displacement",
      "spell-1",
      {
        targetCreatureId: "creature-1",
        destinationModuleId: 3,
      }
    );

    state = finishTurn(state);

    expect(
      state.modules[0].creatures
    ).toHaveLength(1);

    expect(
      state.modules[3].creatures
    ).toHaveLength(0);
  });
});

describe("persistent supports", () => {
  it("does not activate a face-down support", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    expect(
      isModuleProtected(state.modules[0])
    ).toBe(false);
  });

  it("activates Ancient Bastion when revealed", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    state = finishTurn(state);

    expect(
      state.modules[0].supports?.[0]
        .revealed
    ).toBe(true);

    expect(
      isModuleProtected(state.modules[0])
    ).toBe(true);
  });

  it("contributes no score to its module", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    state = finishTurn(state);

    expect(
      getModuleScore(state.modules[0])
    ).toBe(0);
  });

  it("persists across multiple turns", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    state = finishTurn(state);
    state = finishTurn(state);

    expect(
      state.modules[0].supports
    ).toHaveLength(1);

    expect(
      isModuleProtected(state.modules[0])
    ).toBe(true);
  });

  it("blocks a spell's score reduction during the same turn", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "gale-wanderer",
      "creature-1"
    );

    state = playCard(
      state,
      "player2",
      0,
      "scorching-ruin",
      "spell-1",
      {
        targetCreatureId: "creature-1",
      }
    );

    state = playCard(
      state,
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    expect(
      state.modules[0].creatures[0]
        .currentScore
    ).toBe(4);

    expect(
      state.lastTurnEvents.some(
        (event) =>
          event.type ===
          "score-reduction-blocked"
      )
    ).toBe(true);
  });

  it("loses continuous protection when the support is removed", () => {
    let state = playCard(
      createGame(),
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    state = finishTurn(state);

    const module = {
      ...state.modules[0],
      supports: [],
    };

    expect(
      isModuleProtected(module)
    ).toBe(false);
  });
});

describe("card play immutability", () => {
  it("does not mutate the original state when casting a spell", () => {
    const state = createGame();

    playCard(
      state,
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    expect(
      state.pendingSpells
    ).toHaveLength(0);

    expect(
      state.pendingActions
    ).toHaveLength(0);
  });

  it("does not mutate the original state when placing a support", () => {
    const state = createGame();

    playCard(
      state,
      "player1",
      0,
      "ancient-bastion",
      "support-1"
    );

    expect(
      state.modules[0].supports
    ).toHaveLength(0);
  });

  it("does not mutate pending spells during resolution", () => {
    const state = playCard(
      createGame(),
      "player1",
      0,
      "tidal-insight",
      "spell-1"
    );

    finishTurn(state);

    expect(
      state.pendingSpells
    ).toHaveLength(1);

    expect(
      state.pendingSpells?.[0].revealed
    ).toBe(false);

    expect(
      state.resolvedCards
    ).toHaveLength(0);
  });
});
