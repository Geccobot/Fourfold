
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createMatch,
  fetchMatchState,
  fetchCardCatalog,
  passTurn,
  playCard,
  submitDecision,
  type CompletedRoundView,
  type MatchStateResponse,
  type PlayerId,
} from "../services/api";
import type { CardDefinition, EffectTargets } from "@fourfold/game-engine/types";
import { DECK_SIZE, DEFAULT_DECK } from "../data/cards";
import {
  findNextSlot,
  getCandidates,
  getTargetSlots,
  type TargetSlot,
  type TargetValue,
} from "../lib/targeting";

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

/** A card in a player's hand: its full definition, with `id` being the instance id. */
export type HandCard = ReturnType<typeof convertHand>[number];

/** The player whose action window is open (the responder during first-response). */
function getActingPlayer(game: MatchStateResponse): PlayerId {
  return game.phase === "first-response"
    ? game.activePlayer === "player1"
      ? "player2"
      : "player1"
    : game.activePlayer;
}

/** A card that has been chosen and is waiting for the player to pick its targets. */
export interface PendingPlay {
  instanceId: string;
  moduleId: number;
  cardName: string;
  slots: TargetSlot[];
  /** Index of the slot the player is currently choosing for. */
  index: number;
  targets: EffectTargets;
}

type Screen = "home" | "game" | "decks";

interface GameStore {
  screen: Screen;
  matchId: string | null;
  game: MatchStateResponse | null;
  hands: Record<PlayerId, HandCard[]>;
  cardCatalog: CardDefinition[];
  deckIds: string[];
  selectedCardId: string | null;
  pendingPlay: PendingPlay | null;
  /** Set when a round has just finished, so the player can see why it was won. */
  roundSummary: CompletedRoundView | null;
  message: string | null;
  loading: boolean;

  loadCardCatalog: () => Promise<void>;
  startGame: () => Promise<void>;
  openScreen: (screen: Screen) => void;
  addDeckCard: (cardId: string) => void;
  removeDeckCard: (cardId: string) => void;
  /** Replace the whole deck, e.g. with a prebuilt starter deck. */
  loadDeck: (cardIds: readonly string[]) => void;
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
      /** Store a fresh server state, and flag a round summary if a round just ended. */
      function applyServerState(updatedState: MatchStateResponse) {
        const previousRounds = get().game?.completedRounds?.length ?? 0;
        const rounds = updatedState.completedRounds ?? [];
        const cardCatalog = get().cardCatalog;

        set({
          game: updatedState,
          hands: {
            player1: convertHand(updatedState.hands.player1, cardCatalog),
            player2: convertHand(updatedState.hands.player2, cardCatalog),
          },
          roundSummary:
            rounds.length > previousRounds
              ? rounds[rounds.length - 1]
              : get().roundSummary,
          selectedCardId: null,
        });
      }

      /** Send the card (and any chosen targets) to the server, then refresh the board. */
      async function commitPlay(
        moduleId: number,
        instanceId: string,
        targets: EffectTargets,
        successMessage: string,
      ) {
        const { matchId, game } = get();

        if (!matchId || !game) return;

        const player = getActingPlayer(game);

        set({ loading: true, pendingPlay: null, message: null });

        try {
          await playCard(matchId, {
            player,
            moduleId,
            instanceId,
            ...(Object.keys(targets).length > 0 ? { targets } : {}),
          });

          applyServerState(await fetchMatchState(matchId));
          set({ loading: false, message: successMessage });
        } catch (error) {
          set({
            loading: false,
            message:
              error instanceof Error
                ? error.message
                : "Failed to play card.",
          });
        }
      }

      /** Move to the next choice the card needs, or play it once every choice is made. */
      async function advanceTargeting(targets: EffectTargets) {
        const { pendingPlay, game } = get();

        if (!pendingPlay || !game) return;

        const player = getActingPlayer(game);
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

      return {
      screen: "home",
      matchId: null,
      game: null,
      hands: {
        player1: [],
        player2: [],
      },
      cardCatalog: [],
      deckIds: DEFAULT_DECK,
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
          set({
            message:
              error instanceof Error
                ? error.message
                : "Failed to load card catalog.",
          });
        }
      },

      startGame: async () => {
        const deckIds = get().deckIds;

        if (deckIds.length !== DECK_SIZE) {
          set({
            message: `Your deck must contain exactly ${DECK_SIZE} cards (it has ${deckIds.length}).`,
          });
          return;
        }

        set({ loading: true, message: null });

        try {
          let cardCatalog = get().cardCatalog;

          if (cardCatalog.length === 0) {
            cardCatalog = await fetchCardCatalog();
            set({ cardCatalog });
          }

          const match = await createMatch({
            player1Deck: deckIds,
            player2Deck: deckIds,
            mode: "standard",
          });


          const state = await fetchMatchState(match.matchId);


          const player1Hand = convertHand(
            state.hands.player1,
            cardCatalog,
          );

          const player2Hand = convertHand(
            state.hands.player2,
            cardCatalog,
          );

          set({
            matchId: match.matchId,
            game: state,
            hands: {
              player1: player1Hand,
              player2: player2Hand,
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

          set({
            loading: false,
            message:
              error instanceof Error
                ? error.message
                : "Failed to start the match.",
          });
        }
      },

      openScreen: (screen) => set({ screen }),

      addDeckCard: (cardId) => {
        const currentDeck = get().deckIds;
        const cardCount = currentDeck.filter((id) => id === cardId).length;
      
        if (cardCount >= 2) {
          set({ message: "You can only have 2 copies of each card." });
          return;
        }
      
        if (currentDeck.length >= DECK_SIZE) {
          set({ message: `Your deck already contains ${DECK_SIZE} cards.` });
          return;
        }
      
        set({
          deckIds: [...currentDeck, cardId],
          message: null,
        });
      },
      
      removeDeckCard: (cardId) => {
        const currentDeck = get().deckIds;
        const cardIndex = currentDeck.indexOf(cardId);
      
        if (cardIndex === -1) return;
      
        set({
          deckIds: currentDeck.filter((_, index) => index !== cardIndex),
          message: null,
        });
      },

      loadDeck: (cardIds) => set({ deckIds: [...cardIds], message: null }),

      clearDeck: () => set({ deckIds: [], message: null }),

      selectCard: (cardId) =>
        set({
          selectedCardId: cardId,
          pendingPlay: null,
          message: null,
        }),

      playSelectedCard: async (moduleId) => {
        const { matchId, game, selectedCardId, hands, loading } = get();

        if (!matchId || !game || !selectedCardId || loading) return;

        const player = getActingPlayer(game);
        const card = hands[player].find((item) => item.id === selectedCardId);
        const slots = card ? getTargetSlots(card) : [];
        const index = findNextSlot(slots, 0, { game, player, chosen: {} });

        // Nothing to choose (or nothing legal to choose yet): play straight away.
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

        // A request is already in flight (e.g. a double-click): ignore the repeat.
        if (!pendingPlay || !game || loading) return;

        const slot = pendingPlay.slots[pendingPlay.index];
        const player = getActingPlayer(game);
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
          set({
            loading: false,
            message:
              error instanceof Error
                ? error.message
                : "Failed to submit the deck order.",
          });
        }
      },

      dismissRoundSummary: () => set({ roundSummary: null }),

      pass: async () => {
        const { matchId, game, loading } = get();

        // A request is already in flight (e.g. a double-click on Pass): ignore the repeat.
        if (!matchId || !game || loading) return;

        const player = getActingPlayer(game);

        set({ loading: true, pendingPlay: null, message: null });

        try {
          await passTurn(matchId, player);

          applyServerState(await fetchMatchState(matchId));
          set({
            loading: false,
            message: `${player === "player1" ? "Player 1" : "Player 2"} passed.`,
          });
        } catch (error) {
          set({
            loading: false,
            message:
              error instanceof Error
                ? error.message
                : "Failed to pass turn.",
          });
        }
      },

      clearMessage: () => set({ message: null }),
      };
    },
    {
      name: "fourfold-deck",
      // Version 0 defaulted to the whole catalog, which is not a legal deck.
      version: 1,
      migrate: (persisted) => {
        const deckIds = (persisted as { deckIds?: unknown } | undefined)?.deckIds;
        return {
          deckIds:
            Array.isArray(deckIds) && deckIds.length <= DECK_SIZE
              ? (deckIds as string[])
              : DEFAULT_DECK,
        } as GameStore;
      },
      partialize: (state) => ({
        deckIds: state.deckIds,
      }),
    },
  ),
);
