
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createMatch,
  fetchMatchState,
  fetchCardCatalog,
  passTurn,
  playCard,
  type MatchStateResponse,
  type PlayerId,
} from "../services/api";
import type { CardDefinition } from "@fourfold/game-engine/types";
import { DEFAULT_DECK } from "../data/cards";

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
      owner: card.owner,
      revealed: true,
    };
  });
}

type Screen = "home" | "game" | "decks";

interface GameStore {
  screen: Screen;
  matchId: string | null;
  game: MatchStateResponse | null;
  hands: Record<PlayerId, ReturnType<typeof convertHand>>;
  cardCatalog: CardDefinition[];
  deckIds: string[];
  selectedCardId: string | null;
  message: string | null;
  loading: boolean;

  loadCardCatalog: () => Promise<void>;
  startGame: () => Promise<void>;
  openScreen: (screen: Screen) => void;
  addDeckCard: (cardId: string) => void;
  removeDeckCard: (cardId: string) => void;
  selectCard: (cardId: string | null) => void;
  playSelectedCard: (moduleId: number) => Promise<void>;
  pass: () => Promise<void>;
  clearMessage: () => void;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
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

        if (deckIds.length < 5) {
          set({ message: "Your deck must contain at least 5 cards." });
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

          console.log("Match created:", match.matchId);

          const state = await fetchMatchState(match.matchId);

          console.log("Match state fetched:", state);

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
            message: null,
            screen: "game",
            loading: false,
          });

          console.log("Screen after update:", get().screen);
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
      
        if (currentDeck.length >= 20) {
          set({ message: "Your deck already contains 20 cards." });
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

      selectCard: (cardId) =>
        set({
          selectedCardId: cardId,
          message: null,
        }),

      playSelectedCard: async (moduleId) => {
        const { matchId, game, selectedCardId } = get();

        if (!matchId || !game || !selectedCardId) return;

        const player =
          game.phase === "first-response"
            ? game.activePlayer === "player1"
              ? "player2"
              : "player1"
            : game.activePlayer;

        set({ loading: true, message: null });

        try {
          await playCard(matchId, {
            player,
            moduleId,
            instanceId: selectedCardId,
          });

          const updatedState = await fetchMatchState(matchId);
          console.log("UPDATED GAME STATE:", updatedState);
console.log("LAST TURN EVENTS:", updatedState.lastTurnEvents);
          const cardCatalog = get().cardCatalog;

          set({
            game: updatedState,
            hands: {
              player1: convertHand(
                updatedState.hands.player1,
                cardCatalog,
              ),
              player2: convertHand(
                updatedState.hands.player2,
                cardCatalog,
              ),
            },
            selectedCardId: null,
            loading: false,
            message: "Card played!",
          });
        } catch (error) {
          set({
            loading: false,
            message:
              error instanceof Error
                ? error.message
                : "Failed to play card.",
          });
        }
      },

      pass: async () => {
        const { matchId, game } = get();

        if (!matchId || !game) return;

        const player =
          game.phase === "first-response"
            ? game.activePlayer === "player1"
              ? "player2"
              : "player1"
            : game.activePlayer;

        set({ loading: true, message: null });

        try {
          await passTurn(matchId, player);

          const updatedState = await fetchMatchState(matchId);
          const cardCatalog = get().cardCatalog;

          set({
            game: updatedState,
            hands: {
              player1: convertHand(
                updatedState.hands.player1,
                cardCatalog,
              ),
              player2: convertHand(
                updatedState.hands.player2,
                cardCatalog,
              ),
            },
            selectedCardId: null,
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
    }),
    {
      name: "fourfold-deck",
      partialize: (state) => ({
        deckIds: state.deckIds,
      }),
    },
  ),
);
