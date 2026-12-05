import { beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";
import { CARD_CATALOG, DEFAULT_DECK } from "../data/cards";
import * as api from "../services/api";
import type { MatchStateResponse } from "../services/api";
import { useGameStore } from "./gameStore";

// The store talks to the server through these functions, so replace them.
vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  fetchCardCatalog: vi.fn(),
  createMatch: vi.fn(),
  fetchMatchState: vi.fn(),
  playCard: vi.fn(),
  passTurn: vi.fn(),
  submitDecision: vi.fn(),
}));

function makeModules(enemyCreatureOnBoard: boolean) {
  return Array.from({ length: 6 }, (_, id) => ({
    id,
    owner: id < 3 ? "player1" : "player2",
    creatures:
      enemyCreatureOnBoard && id === 3
        ? [{ id: "enemy-1", owner: "player2", revealed: false }]
        : [],
    supports: [],
  }));
}

function makeState(cardId: string, enemyCreatureOnBoard: boolean): MatchStateResponse {
  return {
    matchId: "m1",
    status: "playing",
    round: 1,
    turn: 1,
    phase: "primary-action",
    activePlayer: "player1",
    startingPlayer: "player1",
    roundStartingPlayer: "player1",
    roundWins: { player1: 0, player2: 0 },
    winner: null,
    hands: {
      player1: [{ id: "p1-card-1", cardId, owner: "player1" }],
      player2: [],
    },
    modules: makeModules(enemyCreatureOnBoard),
    pendingActions: [],
    lastTurnEvents: [],
    createdAt: "",
    pendingSpells: [],
    completedRounds: [],
  } as unknown as MatchStateResponse;
}

async function startMatchWith(cardId: string, enemyCreatureOnBoard: boolean) {
  vi.mocked(api.fetchCardCatalog).mockResolvedValue(CARD_CATALOG);
  vi.mocked(api.createMatch).mockResolvedValue({ matchId: "m1" } as never);
  vi.mocked(api.fetchMatchState).mockResolvedValue(makeState(cardId, enemyCreatureOnBoard));
  vi.mocked(api.playCard).mockResolvedValue({});
  await useGameStore.getState().startGame();
}

describe("match store", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  it("asks for a target before playing a card that needs one, then sends it", async () => {
    await startMatchWith("ember-knight", true);

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    // Nothing is sent yet: the player has to choose the enemy creature first.
    expect(api.playCard).not.toHaveBeenCalled();
    expect(useGameStore.getState().pendingPlay).toMatchObject({
      moduleId: 0,
      index: 0,
    });

    await useGameStore.getState().chooseTarget("enemy-1");

    expect(api.playCard).toHaveBeenCalledWith("m1", {
      player: "player1",
      moduleId: 0,
      instanceId: "p1-card-1",
      targets: { targetCreatureId: "enemy-1" },
    });
    expect(useGameStore.getState().pendingPlay).toBeNull();
  });

  it("ignores a target that is not legal", async () => {
    await startMatchWith("ember-knight", true);

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);
    await useGameStore.getState().chooseTarget("not-a-real-id");

    expect(api.playCard).not.toHaveBeenCalled();
    expect(useGameStore.getState().pendingPlay).not.toBeNull();
  });

  it("can cancel targeting without playing the card", async () => {
    await startMatchWith("ember-knight", true);

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);
    useGameStore.getState().cancelTargeting();

    expect(api.playCard).not.toHaveBeenCalled();
    expect(useGameStore.getState().pendingPlay).toBeNull();
    expect(useGameStore.getState().selectedCardId).toBe("p1-card-1");
  });

  it("plays straight away when there is no valid target yet", async () => {
    await startMatchWith("ember-knight", false);

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    expect(api.playCard).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().pendingPlay).toBeNull();
  });

  it("plays straight away when a card needs no target", async () => {
    await startMatchWith("stone-warden", true);

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    expect(api.playCard).toHaveBeenCalledWith("m1", {
      player: "player1",
      moduleId: 0,
      instanceId: "p1-card-1",
    });
  });
});

describe("round results and deck decisions", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  it("shows a round summary when the server reports a newly finished round", async () => {
    await startMatchWith("stone-warden", false);

    vi.mocked(api.fetchMatchState).mockResolvedValue({
      ...makeState("stone-warden", false),
      round: 2,
      completedRounds: [
        {
          round: 1,
          startingPlayer: "player1",
          winner: "player1",
          lanes: [],
          lanesWon: { player1: 2, player2: 1 },
          modules: [],
          events: [],
        },
      ],
    });

    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    expect(useGameStore.getState().roundSummary).toMatchObject({ round: 1, winner: "player1" });

    useGameStore.getState().dismissRoundSummary();
    expect(useGameStore.getState().roundSummary).toBeNull();
  });

  it("does not show a summary again for a round the player already saw", async () => {
    await startMatchWith("stone-warden", false);
    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    expect(useGameStore.getState().roundSummary).toBeNull();
  });

  it("sends the chosen deck order when a card pauses the game", async () => {
    await startMatchWith("stone-warden", false);

    useGameStore.setState({
      game: {
        ...makeState("stone-warden", false),
        pendingDecision: {
          type: "reorder-deck",
          id: "d1",
          player: "player1",
          sourceCardId: "x",
          cardInstanceIds: ["a", "b"],
          cards: [
            { id: "a", cardId: "ember-knight" },
            { id: "b", cardId: "stone-warden" },
          ],
        },
      },
    });
    vi.mocked(api.submitDecision).mockResolvedValue({});

    await useGameStore.getState().submitDeckOrder(["b", "a"]);

    expect(api.submitDecision).toHaveBeenCalledWith("m1", {
      player: "player1",
      decisionId: "d1",
      order: ["b", "a"],
    });
    expect(useGameStore.getState().game?.pendingDecision).toBeUndefined();
  });
});

describe("double clicks", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  it("sends only one pass when Pass is clicked twice quickly", async () => {
    await startMatchWith("ember-knight", false);
    vi.mocked(api.passTurn).mockResolvedValue({});

    const { pass } = useGameStore.getState();
    await Promise.all([pass(), pass()]);

    expect(api.passTurn).toHaveBeenCalledTimes(1);
  });

  it("sends only one play when a target is clicked twice quickly", async () => {
    await startMatchWith("ember-knight", true);
    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);

    const { chooseTarget } = useGameStore.getState();
    await Promise.all([chooseTarget("enemy-1"), chooseTarget("enemy-1")]);

    expect(api.playCard).toHaveBeenCalledTimes(1);
  });
});

describe("deck editing", () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  it("persists deck edits without persisting an in-progress match", () => {
    const before = useGameStore.getState().deckIds;
    useGameStore.getState().removeDeckCard(before[0]);

    expect(useGameStore.getState().deckIds).toHaveLength(before.length - 1);
    expect(localStorage.getItem("fourfold-deck")).toContain("deckIds");
    expect(localStorage.getItem("fourfold-deck")).not.toContain("activePlayer");
  });

  it("allows at most two copies of a card", () => {
    useGameStore.setState({ deckIds: [] });
    const { addDeckCard } = useGameStore.getState();
    addDeckCard(DEFAULT_DECK[0]);
    addDeckCard(DEFAULT_DECK[0]);
    addDeckCard(DEFAULT_DECK[0]);

    expect(useGameStore.getState().deckIds).toHaveLength(2);
    expect(useGameStore.getState().message).toMatch(/2 copies/);
  });

  it("starts new players on a legal 20-card prebuilt deck", () => {
    expect(useGameStore.getState().deckIds).toEqual([...STARTER_DECKS[0].cards]);
    expect(useGameStore.getState().deckIds).toHaveLength(20);
  });

  it("loads a prebuilt deck and clears the deck", () => {
    useGameStore.getState().loadDeck(STARTER_DECKS[2].cards);
    expect(useGameStore.getState().deckIds).toEqual([...STARTER_DECKS[2].cards]);

    useGameStore.getState().clearDeck();
    expect(useGameStore.getState().deckIds).toEqual([]);
  });

  it("will not start a match unless the deck has exactly 20 cards", async () => {
    vi.mocked(api.createMatch).mockClear();
    useGameStore.setState({ deckIds: DEFAULT_DECK.slice(0, 19) });

    await useGameStore.getState().startGame();

    expect(api.createMatch).not.toHaveBeenCalled();
    expect(useGameStore.getState().message).toMatch(/exactly 20 cards/);
  });
});
