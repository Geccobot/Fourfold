import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  cancelOnlineMatch,
  createMatch,
  createOnlineMatch,
  fetchCardCatalog,
  fetchMatchState,
  fetchOnlineMatch,
  joinOnlineMatch,
  leaveMatch,
  passTurn,
  playCard,
  setPlayerToken,
  submitDecision,
  type CompletedRoundView,
  type MatchStateResponse,
  type OnlineSeat,
  type PlayerId,
} from "../services/api";
import type { CardDefinition, EffectTargets } from "@fourfold/game-engine/types";
import { DECK_SIZE, DEFAULT_DECKS } from "../data/cards";
import { deckName } from "../lib/decks";
import {
  findNextSlot,
  getCandidates,
  getTargetSlots,
  type TargetSlot,
  type TargetValue,
} from "../lib/targeting";

import { audioManager } from "../lib/audio";

function convertHand(
  hand: MatchStateResponse["hands"][PlayerId],
  cardCatalog: CardDefinition[],
) {
  const cardMap = new Map(
    cardCatalog.map((card) => [card.id, card]),
  );

  return hand.map((card) => {
    const definition = cardMap.get(card.cardId);

    if (!definition) {
      throw new Error(`Card definition not found: ${card.cardId}`);
    }

    return {
      ...definition,
      id: card.id,
      cardId: card.cardId,
      owner: card.owner,
      revealed: true,
    };
  });
}

export type HandCard = ReturnType<typeof convertHand>[number];

function sameState(a: MatchStateResponse, b: MatchStateResponse): boolean {
  const strip = (state: MatchStateResponse) =>
    JSON.stringify({ ...state, turnTimer: state.turnTimer && { ...state.turnTimer, serverNow: 0 } });
  return strip(a) === strip(b);
}

function getActingPlayer(game: MatchStateResponse): PlayerId {
  return game.phase === "first-response"
    ? game.activePlayer === "player1"
      ? "player2"
      : "player1"
    : game.activePlayer;
}

export interface PendingPlay {
  instanceId: string;
  moduleId: number;
  cardName: string;
  slots: TargetSlot[];
  index: number;
  targets: EffectTargets;
}

export interface OnlineSession {
  code: string;
  player: PlayerId;
  token: string;
  status: "waiting" | "started";
  matchId: string | null;
}

export type Screen = "home" | "game" | "decks" | "local-setup" | "online-setup";
export type MatchMode = "local" | "online";

export const ONLINE_POLL_MS = 1500;

const SESSION_KEY = "fourfold-online-seat";

function saveSession(session: OnlineSession | null) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
  }
}

function loadSession(): OnlineSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const value = raw ? (JSON.parse(raw) as OnlineSession) : null;
    return value?.code && value.token && value.player ? value : null;
  } catch {
    return null;
  }
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

interface GameStore {
  screen: Screen;
  mode: MatchMode;
  online: OnlineSession | null;
  matchId: string | null;
  game: MatchStateResponse | null;
  hands: Record<PlayerId, HandCard[]>;
  cardCatalog: CardDefinition[];
  decks: Record<PlayerId, string[]>;
  deckPlayer: PlayerId;
  playerNames: Record<PlayerId, string>;
  deckNames: Record<PlayerId, string>;
  onlineName: string;
  selectedCardId: string | null;
  pendingPlay: PendingPlay | null;
  roundSummary: CompletedRoundView | null;
  message: string | null;
  loading: boolean;

  loadCardCatalog: () => Promise<void>;
  startGame: () => Promise<void>;
  hostOnlineGame: (deck: readonly string[], deckName?: string) => Promise<void>;
  joinOnlineGame: (code: string, deck: readonly string[], deckName?: string) => Promise<void>;
  setPlayerName: (player: PlayerId, name: string) => void;
  setDeckName: (name: string, player?: PlayerId) => void;
  setOnlineName: (name: string) => void;
  refreshOnline: () => Promise<void>;
  refreshMatch: () => Promise<void>;
  resumeOnline: () => Promise<void>;
  leaveOnline: () => void;
  openScreen: (screen: Screen) => void;
  setDeckPlayer: (player: PlayerId) => void;
  addDeckCard: (cardId: string) => void;
  removeDeckCard: (cardId: string) => void;
  loadDeck: (cardIds: readonly string[], player?: PlayerId) => void;
  clearDeck: () => void;
  selectCard: (cardId: string | null) => void;
  playSelectedCard: (moduleId: number) => Promise<void>;
  chooseTarget: (value: TargetValue) => Promise<void>;
  skipTarget: () => Promise<void>;
  cancelTargeting: () => void;
  submitDeckOrder: (order: string[]) => Promise<void>;
  dismissRoundSummary: () => void;
  pass: () => Promise<void>;
  clearMessage: () => void;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => {
      function actingPlayer(game: MatchStateResponse): PlayerId {
        const { mode, online } = get();
        return mode === "online" && online ? online.player : getActingPlayer(game);
      }

      async function ensureCatalog(): Promise<CardDefinition[]> {
        let cardCatalog = get().cardCatalog;

        if (cardCatalog.length === 0) {
          cardCatalog = await fetchCardCatalog();
          set({ cardCatalog });
        }

        return cardCatalog;
      }

      function applyServerState(updatedState: MatchStateResponse) {
        const { game, cardCatalog, selectedCardId, roundSummary, pendingPlay } = get();
        const newMove = game?.turnTimer?.deadline !== updatedState.turnTimer?.deadline;
        const previousRounds = game?.completedRounds?.length ?? 0;
        const rounds = updatedState.completedRounds ?? [];
        const hands = {
          player1: convertHand(updatedState.hands.player1, cardCatalog),
          player2: convertHand(updatedState.hands.player2, cardCatalog),
        };
        const stillHeld =
          selectedCardId !== null &&
          [...hands.player1, ...hands.player2].some((card) => card.id === selectedCardId);

        set({
          game: updatedState,
          matchId: updatedState.matchId,
          hands,
          roundSummary:
            rounds.length > previousRounds
              ? rounds[rounds.length - 1]
              : roundSummary,
          selectedCardId: stillHeld ? selectedCardId : null,
          pendingPlay: newMove ? null : pendingPlay,
        });
      }

      async function syncMatchState(matchId: string, isStale: () => boolean) {
        const state = await fetchMatchState(matchId);
        const { game } = get();

        if (isStale()) return;
        if (game && sameState(state, game)) return;
        if (get().loading) return;

        applyServerState(state);
      }

      async function enterOnline(seat: OnlineSeat, status: OnlineSession["status"]) {
        const online: OnlineSession = {
          code: seat.code,
          player: seat.player,
          token: seat.token,
          status,
          matchId: seat.matchId ?? null,
        };

        setPlayerToken(online.token);
        saveSession(online);
        set({
          mode: "online",
          online,
          matchId: online.matchId,
          game: null,
          hands: { player1: [], player2: [] },
          selectedCardId: null,
          pendingPlay: null,
          roundSummary: null,
          message: null,
        });

        if (status === "started" && online.matchId) {
          applyServerState(await fetchMatchState(online.matchId));
          set({ screen: "game" });
        } else {
          set({ screen: "online-setup" });
        }
      }

      async function commitPlay(
        moduleId: number,
        instanceId: string,
        targets: EffectTargets,
        successMessage: string,
      ) {
        const { matchId, game } = get();

        if (!matchId || !game) return;

        const player = actingPlayer(game);

        set({ loading: true, pendingPlay: null, message: null });

        try {
          await playCard(matchId, {
            player,
            moduleId,
            instanceId,
            ...(Object.keys(targets).length > 0 ? { targets } : {}),
          });

          try {
            audioManager.playSfx("playCard");
          } catch (error) {
            console.warn("Could not play card sound:", error);
          }

          applyServerState(await fetchMatchState(matchId));
          set({ loading: false, message: successMessage });
        } catch (error) {
          set({ loading: false, message: errorMessage(error, "Failed to play card.") });
        }
      }

      async function advanceTargeting(targets: EffectTargets) {
        const { pendingPlay, game } = get();

        if (!pendingPlay || !game) return;

        const player = actingPlayer(game);
        const next = findNextSlot(pendingPlay.slots, pendingPlay.index + 1, {
          game,
          player,
          chosen: targets,
        });

        if (next === -1) {
          await commitPlay(
            pendingPlay.moduleId,
            pendingPlay.instanceId,
            targets,
            "Card played!",
          );
          return;
        }

        set({ pendingPlay: { ...pendingPlay, index: next, targets } });
      }

      function updateDeck(change: (deck: string[]) => string[] | string) {
        const { decks, deckPlayer } = get();
        const result = change(decks[deckPlayer]);

        if (typeof result === "string") {
          set({ message: result });
          return;
        }

        set({ decks: { ...decks, [deckPlayer]: result }, message: null });
      }

      return {
      screen: "home",
      mode: "local",
      online: null,
      matchId: null,
      game: null,
      hands: {
        player1: [],
        player2: [],
      },
      cardCatalog: [],
      decks: { player1: [...DEFAULT_DECKS.player1], player2: [...DEFAULT_DECKS.player2] },
      deckPlayer: "player1",
      playerNames: { player1: "", player2: "" },
      deckNames: { player1: "", player2: "" },
      onlineName: "",
      selectedCardId: null,
      pendingPlay: null,
      roundSummary: null,
      message: null,
      loading: false,

      loadCardCatalog: async () => {
        try {
          const cards = await fetchCardCatalog();
          set({ cardCatalog: cards });
        } catch (error) {
          set({ message: errorMessage(error, "Failed to load card catalog.") });
        }
      },

      startGame: async () => {
        const { decks, playerNames, deckNames } = get();

        for (const player of ["player1", "player2"] as const) {
          if (decks[player].length !== DECK_SIZE) {
            set({
              message: `${player === "player1" ? "Player One" : "Player Two"}'s deck must contain exactly ${DECK_SIZE} cards (it has ${decks[player].length}).`,
            });
            return;
          }
        }

        get().leaveOnline();
        set({ loading: true, message: null });

        try {
          const cardCatalog = await ensureCatalog();

          const match = await createMatch({
            player1Deck: decks.player1,
            player2Deck: decks.player2,
            mode: "standard",
            players: {
              player1: { name: playerNames.player1, deckName: deckName(decks.player1, deckNames.player1) },
              player2: { name: playerNames.player2, deckName: deckName(decks.player2, deckNames.player2) },
            },
          });

          const state = await fetchMatchState(match.matchId);

          set({
            mode: "local",
            matchId: match.matchId,
            game: state,
            hands: {
              player1: convertHand(state.hands.player1, cardCatalog),
              player2: convertHand(state.hands.player2, cardCatalog),
            },
            selectedCardId: null,
            pendingPlay: null,
            roundSummary: null,
            message: null,
            screen: "game",
            loading: false,
          });

        } catch (error) {
          console.error("START GAME ERROR:", error);
          set({ loading: false, message: errorMessage(error, "Failed to start the match.") });
        }
      },

      hostOnlineGame: async (deck, chosenDeckName = "") => {
        if (get().loading) return;

        set({ loading: true, message: null });

        try {
          await ensureCatalog();
          setPlayerToken(null);
          const seat = await createOnlineMatch([...deck], {
            name: get().onlineName,
            deckName: deckName(deck, chosenDeckName),
          });
          await enterOnline(seat, "waiting");
          set({ loading: false });
        } catch (error) {
          set({ loading: false, message: errorMessage(error, "Could not host the game.") });
        }
      },

      joinOnlineGame: async (code, deck, chosenDeckName = "") => {
        if (get().loading) return;

        if (!code.trim()) {
          set({ message: "Enter the game code your opponent shared." });
          return;
        }

        set({ loading: true, message: null });

        try {
          await ensureCatalog();
          setPlayerToken(null);
          const seat = await joinOnlineMatch(code, [...deck], {
            name: get().onlineName,
            deckName: deckName(deck, chosenDeckName),
          });
          await enterOnline(seat, "started");
          set({ loading: false });
        } catch (error) {
          set({ loading: false, message: errorMessage(error, "Could not join the game.") });
        }
      },

      refreshMatch: async () => {
        const { mode, matchId, loading } = get();

        if (mode === "online") return get().refreshOnline();
        if (!matchId || loading) return;

        try {
          await syncMatchState(matchId, () => get().matchId !== matchId);
        } catch (error) {
          set({ message: errorMessage(error, "Could not refresh the match.") });
        }
      },

      refreshOnline: async () => {
        const { online, mode, loading } = get();

        if (mode !== "online" || !online || loading) return;

        const stale = () => get().online?.token !== online.token;

        try {
          if (online.status === "waiting") {
            const status = await fetchOnlineMatch(online.code);

            if (stale()) return;

            if (status.status === "started" && status.matchId) {
              const started: OnlineSession = { ...online, status: "started", matchId: status.matchId };
              saveSession(started);
              set({ online: started, matchId: status.matchId });
              applyServerState(await fetchMatchState(status.matchId));
              set({ screen: "game", message: "Your opponent joined. The match has begun!" });
            }
            return;
          }

          if (!online.matchId) return;

          await syncMatchState(online.matchId, stale);
        } catch (error) {
          if (stale()) return;
          set({ message: errorMessage(error, "Lost contact with the online match.") });
        }
      },

      resumeOnline: async () => {
        const session = loadSession();

        if (!session || get().online) return;

        try {
          await ensureCatalog();
          setPlayerToken(session.token);
          const status = await fetchOnlineMatch(session.code);
          await enterOnline(
            { code: session.code, player: session.player, token: session.token, matchId: status.matchId ?? undefined },
            status.status,
          );
        } catch {
          get().leaveOnline();
        }
      },

      leaveOnline: () => {
        const { online } = get();

        if (!online) return;

        const notify =
          online.status === "waiting"
            ? cancelOnlineMatch(online.code)
            : online.matchId
              ? leaveMatch(online.matchId)
              : Promise.resolve();
        notify.catch(() => undefined);

        setPlayerToken(null);
        saveSession(null);
        set({
          mode: "local",
          online: null,
          matchId: null,
          game: null,
          hands: { player1: [], player2: [] },
          selectedCardId: null,
          pendingPlay: null,
          roundSummary: null,
        });
      },

      openScreen: (screen) => set({ screen }),

      setDeckPlayer: (player) => set({ deckPlayer: player, message: null }),

      setPlayerName: (player, name) =>
        set({ playerNames: { ...get().playerNames, [player]: name } }),

      setDeckName: (name, player) => {
        const slot = player ?? get().deckPlayer;
        set({ deckNames: { ...get().deckNames, [slot]: name } });
      },

      setOnlineName: (name) => set({ onlineName: name }),

      addDeckCard: (cardId) =>
        updateDeck((deck) => {
          if (deck.filter((id) => id === cardId).length >= 2) {
            return "You can only have 2 copies of each card.";
          }
          if (deck.length >= DECK_SIZE) {
            return `This deck already contains ${DECK_SIZE} cards.`;
          }
          return [...deck, cardId];
        }),

      removeDeckCard: (cardId) =>
        updateDeck((deck) => {
          const index = deck.indexOf(cardId);
          return index === -1 ? deck : deck.filter((_, i) => i !== index);
        }),

      loadDeck: (cardIds, player) => {
        const { decks, deckNames, deckPlayer } = get();
        const slot = player ?? deckPlayer;
        set({
          decks: { ...decks, [slot]: [...cardIds] },
          deckNames: { ...deckNames, [slot]: "" },
          message: null,
        });
      },

      clearDeck: () => updateDeck(() => []),

      selectCard: (cardId) =>
        set({
          selectedCardId: cardId,
          pendingPlay: null,
          message: null,
        }),

      playSelectedCard: async (moduleId) => {
        const { matchId, game, selectedCardId, hands, loading } = get();

        if (!matchId || !game || !selectedCardId || loading) return;

        const player = actingPlayer(game);
        const card = hands[player].find((item) => item.id === selectedCardId);
        const slots = card ? getTargetSlots(card) : [];
        const index = findNextSlot(slots, 0, { game, player, chosen: {} });

        if (index === -1) {
          await commitPlay(
            moduleId,
            selectedCardId,
            {},
            slots.length > 0
              ? "Card played, but its effect has no valid target right now."
              : "Card played!",
          );
          return;
        }

        set({
          pendingPlay: {
            instanceId: selectedCardId,
            moduleId,
            cardName: card?.name ?? "Card",
            slots,
            index,
            targets: {},
          },
          message: null,
        });
      },

      chooseTarget: async (value) => {
        const { pendingPlay, game, loading } = get();

        if (!pendingPlay || !game || loading) return;

        const slot = pendingPlay.slots[pendingPlay.index];
        const player = actingPlayer(game);
        const legal = getCandidates(slot, {
          game,
          player,
          chosen: pendingPlay.targets,
        });

        if (!legal.includes(value)) return;

        await advanceTargeting({ ...pendingPlay.targets, [slot.key]: value });
      },

      skipTarget: async () => {
        const { pendingPlay, loading } = get();

        if (!pendingPlay || loading) return;

        const slot = pendingPlay.slots[pendingPlay.index];

        if (!slot.optional) return;

        await advanceTargeting(pendingPlay.targets);
      },

      cancelTargeting: () => set({ pendingPlay: null, message: null }),

      submitDeckOrder: async (order) => {
        const { matchId, game, loading } = get();
        const decision = game?.pendingDecision;

        if (!matchId || !decision || loading) return;

        set({ loading: true, message: null });

        try {
          await submitDecision(matchId, {
            player: decision.player,
            decisionId: decision.id,
            order,
          });

          applyServerState(await fetchMatchState(matchId));
          set({ loading: false, message: "Deck rearranged." });
        } catch (error) {
          set({ loading: false, message: errorMessage(error, "Failed to submit the deck order.") });
        }
      },

      dismissRoundSummary: () => set({ roundSummary: null }),

      pass: async () => {
        const { matchId, game, loading } = get();

        if (!matchId || !game || loading) return;

        const player = actingPlayer(game);

        set({ loading: true, pendingPlay: null, message: null });

        try {
          await passTurn(matchId, player);

          applyServerState(await fetchMatchState(matchId));
          set({
            loading: false,
            message: `${player === "player1" ? "Player 1" : "Player 2"} passed.`,
          });
        } catch (error) {
          set({ loading: false, message: errorMessage(error, "Failed to pass turn.") });
        }
      },

      clearMessage: () => set({ message: null }),
      };
    },
    {
      name: "fourfold-deck",
      version: 2,
      migrate: (persisted, version) => {
        const saved = (persisted ?? {}) as { deckIds?: unknown; decks?: Record<string, unknown> };
        const legal = (value: unknown): value is string[] =>
          Array.isArray(value) && value.length <= DECK_SIZE && value.every((id) => typeof id === "string");

        if (version < 2) {
          const deck = legal(saved.deckIds) ? saved.deckIds : DEFAULT_DECKS.player1;
          return { decks: { player1: [...deck], player2: [...DEFAULT_DECKS.player2] } } as unknown as GameStore;
        }

        return {
          ...saved,
          decks: {
            player1: legal(saved.decks?.player1) ? saved.decks.player1 : [...DEFAULT_DECKS.player1],
            player2: legal(saved.decks?.player2) ? saved.decks.player2 : [...DEFAULT_DECKS.player2],
          },
        } as unknown as GameStore;
      },
      partialize: (state) => ({
        decks: state.decks,
        playerNames: state.playerNames,
        deckNames: state.deckNames,
        onlineName: state.onlineName,
      }),
    },
  ),
);
