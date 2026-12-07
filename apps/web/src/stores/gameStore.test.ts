import { beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";
import { CARD_CATALOG, DEFAULT_DECK } from "../data/cards";
import * as api from "../services/api";
import type { MatchStateResponse } from "../services/api";
import { useGameStore } from "./gameStore";

vi.mock("../lib/audio", () => ({
  audioManager: {
    playSfx: vi.fn(),
  },
}));

// The store talks to the server through these functions, so replace them.
vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  fetchCardCatalog: vi.fn(),
  createMatch: vi.fn(),
  fetchMatchState: vi.fn(),
  playCard: vi.fn(),
  passTurn: vi.fn(),
  submitDecision: vi.fn(),
  createOnlineMatch: vi.fn(),
  joinOnlineMatch: vi.fn(),
  fetchOnlineMatch: vi.fn(),
  setPlayerToken: vi.fn(),
  leaveMatch: vi.fn(),
  cancelOnlineMatch: vi.fn(),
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
    const before = useGameStore.getState().decks.player1;
    useGameStore.getState().removeDeckCard(before[0]);

    expect(useGameStore.getState().decks.player1).toHaveLength(before.length - 1);
    expect(localStorage.getItem("fourfold-deck")).toContain("decks");
    expect(localStorage.getItem("fourfold-deck")).not.toContain("activePlayer");
  });

  it("allows at most two copies of a card", () => {
    useGameStore.getState().clearDeck();
    const { addDeckCard } = useGameStore.getState();
    addDeckCard(DEFAULT_DECK[0]);
    addDeckCard(DEFAULT_DECK[0]);
    addDeckCard(DEFAULT_DECK[0]);

    expect(useGameStore.getState().decks.player1).toHaveLength(2);
    expect(useGameStore.getState().message).toMatch(/2 copies/);
  });

  it("starts each player on a different legal 20-card prebuilt deck", () => {
    const { decks } = useGameStore.getState();
    expect(decks.player1).toEqual([...STARTER_DECKS[0].cards]);
    expect(decks.player2).toEqual([...STARTER_DECKS[3].cards]);
  });

  it("edits the deck of whichever player is selected in the forge", () => {
    useGameStore.getState().setDeckPlayer("player2");
    useGameStore.getState().loadDeck(STARTER_DECKS[2].cards);

    expect(useGameStore.getState().decks.player2).toEqual([...STARTER_DECKS[2].cards]);
    expect(useGameStore.getState().decks.player1).toEqual([...STARTER_DECKS[0].cards]);

    useGameStore.getState().clearDeck();
    expect(useGameStore.getState().decks.player2).toEqual([]);
    expect(useGameStore.getState().decks.player1).toHaveLength(20);
  });

  it("loads a prebuilt deck straight into a named player's slot", () => {
    useGameStore.getState().loadDeck(STARTER_DECKS[1].cards, "player2");
    expect(useGameStore.getState().decks.player2).toEqual([...STARTER_DECKS[1].cards]);
  });

  it("starts a local match with each player's own deck", async () => {
    vi.mocked(api.fetchCardCatalog).mockResolvedValue(CARD_CATALOG);
    vi.mocked(api.createMatch).mockResolvedValue({ matchId: "m1" } as never);
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));

    await useGameStore.getState().startGame();

    expect(api.createMatch).toHaveBeenCalledWith({
      player1Deck: [...STARTER_DECKS[0].cards],
      player2Deck: [...STARTER_DECKS[3].cards],
      mode: "standard",
      players: {
        player1: { name: "", deckName: "The Eternal Pyre" },
        player2: { name: "", deckName: "The Gilded Crucible" },
      },
    });
    expect(useGameStore.getState().screen).toBe("game");
  });

  it("sends the players' names and deck names with a local match", async () => {
    vi.mocked(api.fetchCardCatalog).mockResolvedValue(CARD_CATALOG);
    vi.mocked(api.createMatch).mockResolvedValue({ matchId: "m1" } as never);
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    const { setPlayerName, setDeckName } = useGameStore.getState();
    setPlayerName("player1", "Ana");
    setPlayerName("player2", "Ben");
    setDeckName("Ana's Inferno", "player1");

    await useGameStore.getState().startGame();

    expect(vi.mocked(api.createMatch).mock.calls[0][0].players).toEqual({
      player1: { name: "Ana", deckName: "Ana's Inferno" },
      player2: { name: "Ben", deckName: "The Gilded Crucible" },
    });
  });

  it("remembers names, and a newly loaded prebuilt deck drops the old custom deck name", () => {
    const { setPlayerName, setDeckName, loadDeck } = useGameStore.getState();
    setPlayerName("player2", "Ben");
    setDeckName("Tide Lock", "player2");

    expect(localStorage.getItem("fourfold-deck")).toContain("Ben");
    expect(localStorage.getItem("fourfold-deck")).toContain("Tide Lock");

    loadDeck(STARTER_DECKS[1].cards, "player2");
    expect(useGameStore.getState().deckNames.player2).toBe("");
  });

  it("will not start a match unless both decks have exactly 20 cards", async () => {
    vi.mocked(api.createMatch).mockClear();
    useGameStore.setState({ decks: { player1: [...DEFAULT_DECK], player2: DEFAULT_DECK.slice(0, 19) } });

    await useGameStore.getState().startGame();

    expect(api.createMatch).not.toHaveBeenCalled();
    expect(useGameStore.getState().message).toMatch(/Player Two's deck must contain exactly 20 cards/);
  });
});

describe("online matches", () => {
  const DECK = [...STARTER_DECKS[0].cards];

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    useGameStore.setState(useGameStore.getInitialState(), true);
    vi.mocked(api.fetchCardCatalog).mockResolvedValue(CARD_CATALOG);
  });

  it("hosting shows the waiting room, then the board once the opponent joins", async () => {
    vi.mocked(api.createOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", token: "t1" });

    await useGameStore.getState().hostOnlineGame(DECK);

    expect(api.setPlayerToken).toHaveBeenLastCalledWith("t1");
    expect(useGameStore.getState()).toMatchObject({
      mode: "online",
      screen: "online-setup",
      online: { code: "ABC234", player: "player1", status: "waiting" },
    });

    // Nobody yet.
    vi.mocked(api.fetchOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", status: "waiting", matchId: null });
    await useGameStore.getState().refreshOnline();
    expect(useGameStore.getState().screen).toBe("online-setup");

    // The opponent joins.
    vi.mocked(api.fetchOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", status: "started", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    await useGameStore.getState().refreshOnline();

    expect(useGameStore.getState()).toMatchObject({ screen: "game", matchId: "m1", online: { status: "started" } });
  });

  it("joining goes straight to the board as Player Two", async () => {
    vi.mocked(api.joinOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player2", token: "t2", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));

    await useGameStore.getState().joinOnlineGame("abc234", DECK);

    expect(api.joinOnlineMatch).toHaveBeenCalledWith("abc234", DECK, { name: "", deckName: "The Eternal Pyre" });
    expect(useGameStore.getState()).toMatchObject({ screen: "game", online: { player: "player2", token: "t2" } });
  });

  it("sends this device's name and the chosen deck's name when hosting", async () => {
    vi.mocked(api.createOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", token: "t1" });
    useGameStore.getState().setOnlineName("Ana");

    await useGameStore.getState().hostOnlineGame(DECK, "Ana's Inferno");

    expect(api.createOnlineMatch).toHaveBeenCalledWith(DECK, { name: "Ana", deckName: "Ana's Inferno" });
  });

  it("acts as its own seat, even in the other player's window", async () => {
    vi.mocked(api.joinOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player2", token: "t2", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    vi.mocked(api.passTurn).mockResolvedValue({});
    await useGameStore.getState().joinOnlineGame("ABC234", DECK);

    await useGameStore.getState().pass();

    // The server refuses it if it is not this seat's turn; the client never pretends to be player1.
    expect(api.passTurn).toHaveBeenCalledWith("m1", "player2");
  });

  it("keeps the selected card when a poll brings the opponent's move", async () => {
    vi.mocked(api.createOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", token: "t1" });
    await useGameStore.getState().hostOnlineGame(DECK);
    vi.mocked(api.fetchOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", status: "started", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    await useGameStore.getState().refreshOnline();

    useGameStore.getState().selectCard("p1-card-1");
    vi.mocked(api.fetchMatchState).mockResolvedValue({ ...makeState("ember-knight", true), turn: 2 });
    await useGameStore.getState().refreshOnline();

    expect(useGameStore.getState().game?.turn).toBe(2);
    expect(useGameStore.getState().selectedCardId).toBe("p1-card-1");
  });

  it("remembers the seat for this tab and resumes it after a refresh", async () => {
    vi.mocked(api.joinOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player2", token: "t2", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    await useGameStore.getState().joinOnlineGame("ABC234", DECK);

    // A page refresh: the store starts empty, sessionStorage survives.
    useGameStore.setState(useGameStore.getInitialState(), true);
    vi.mocked(api.fetchOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player2", status: "started", matchId: "m1" });
    await useGameStore.getState().resumeOnline();

    expect(api.setPlayerToken).toHaveBeenLastCalledWith("t2");
    expect(useGameStore.getState()).toMatchObject({ screen: "game", mode: "online", online: { player: "player2" } });
  });

  it("leaving a match in progress tells the server, which forfeits it", async () => {
    vi.mocked(api.joinOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player2", token: "t2", matchId: "m1" });
    vi.mocked(api.fetchMatchState).mockResolvedValue(makeState("ember-knight", false));
    vi.mocked(api.leaveMatch).mockResolvedValue(undefined);
    await useGameStore.getState().joinOnlineGame("ABC234", DECK);

    useGameStore.getState().leaveOnline();

    expect(api.leaveMatch).toHaveBeenCalledWith("m1");
    expect(api.cancelOnlineMatch).not.toHaveBeenCalled();
  });

  it("leaving forgets the seat, and cancels a game still waiting for an opponent", async () => {
    vi.mocked(api.createOnlineMatch).mockResolvedValue({ code: "ABC234", player: "player1", token: "t1" });
    vi.mocked(api.cancelOnlineMatch).mockResolvedValue(undefined);
    await useGameStore.getState().hostOnlineGame(DECK);

    useGameStore.getState().leaveOnline();

    expect(api.cancelOnlineMatch).toHaveBeenCalledWith("ABC234");

    expect(api.setPlayerToken).toHaveBeenLastCalledWith(null);
    expect(useGameStore.getState()).toMatchObject({ mode: "local", online: null });
    expect(sessionStorage.getItem("fourfold-online-seat")).toBeNull();
  });
});

describe("turn timer", () => {
  const timer = (deadline: number, serverNow: number) => ({ deadline, limitMs: 45_000, serverNow });

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    useGameStore.setState(useGameStore.getInitialState(), true);
  });

  it("fetches a local match again when time runs out, showing the server's pass", async () => {
    await startMatchWith("ember-knight", false);
    const passed = { ...makeState("ember-knight", false), phase: "first-response", turnTimer: timer(2, 1) };
    vi.mocked(api.fetchMatchState).mockResolvedValue(passed as never);

    await useGameStore.getState().refreshMatch();

    expect(api.fetchMatchState).toHaveBeenLastCalledWith("m1");
    expect(useGameStore.getState().game?.phase).toBe("first-response");
  });

  it("drops a half-chosen target once time runs out and a new move begins", async () => {
    await startMatchWith("ember-knight", true);
    useGameStore.getState().selectCard("p1-card-1");
    await useGameStore.getState().playSelectedCard(0);
    expect(useGameStore.getState().pendingPlay).not.toBeNull();

    vi.mocked(api.fetchMatchState).mockResolvedValue({
      ...makeState("ember-knight", true),
      phase: "first-response",
      turnTimer: timer(90_000, 45_000),
    } as never);
    await useGameStore.getState().refreshMatch();

    expect(useGameStore.getState().pendingPlay).toBeNull();
  });

  it("does not redraw the screen when only the server clock changed", async () => {
    await startMatchWith("ember-knight", false);
    const first = { ...makeState("ember-knight", false), turnTimer: timer(45_000, 1_000) };
    vi.mocked(api.fetchMatchState).mockResolvedValue(first as never);
    await useGameStore.getState().refreshMatch();
    const shown = useGameStore.getState().game;

    vi.mocked(api.fetchMatchState).mockResolvedValue({ ...first, turnTimer: timer(45_000, 2_500) } as never);
    await useGameStore.getState().refreshMatch();

    expect(useGameStore.getState().game).toBe(shown);
  });
});
