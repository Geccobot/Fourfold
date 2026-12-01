import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createMatch,
  fetchMatchState,
  passTurn,
  playCard,
  type MatchStateResponse,
  type PlayerId,
} from "../services/api";
import { CARD_BY_ID, DEFAULT_DECK } from "../data/cards";

function convertHand(hand: MatchStateResponse["hands"][PlayerId]) {
  return hand.map((card) => {
    const definition = CARD_BY_ID.get(card.cardId);

    if (!definition) {
      console.log("Missing backend card ID:", card.cardId);
      console.log("Frontend IDs:", [...CARD_BY_ID.keys()].join(", "));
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
  deckIds: string[];
  selectedCardId: string | null;
  message: string | null;
  loading: boolean;

  startGame: () => Promise<void>;
  openScreen: (screen: Screen) => void;
  toggleDeckCard: (cardId: string) => void;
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
      deckIds: DEFAULT_DECK,
      selectedCardId: null,
      message: null,
      loading: false,

      startGame: async () => {
        const deckIds = get().deckIds;

        if (deckIds.length < 5) {
          set({ message: "Your deck must contain at least 5 cards." });
          return;
        }



        set({ loading: true, message: null });



        try {
          const match = await createMatch({
            player1Deck: deckIds,
            player2Deck: deckIds,
            mode: "standard",
          });

          console.log("Match created:", match.matchId);

          const state = await fetchMatchState(match.matchId);

          console.log("Match state fetched:", state);

          const player1Hand = convertHand(state.hands.player1);
          const player2Hand = convertHand(state.hands.player2);

          console.log("Hands converted successfully");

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
            message: error instanceof Error ? error.message : "Failed to start the match.",
          });
        }
      },

      openScreen: (screen) => set({ screen }),

      toggleDeckCard: (cardId) => {
        const currentDeck = get().deckIds;

        if (currentDeck.length >= 20 && !currentDeck.includes(cardId)) {
          set({ message: "Your deck already contains 20 cards." });
          return;
        }

        set({
          deckIds: currentDeck.includes(cardId)
            ? currentDeck.filter((id) => id !== cardId)
            : [...currentDeck, cardId],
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

          set({
            game: updatedState,
            hands: {
              player1: convertHand(updatedState.hands.player1),
              player2: convertHand(updatedState.hands.player2),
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

        // Determine whose action window is currently open.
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

          set({
            game: updatedState,
            hands: {
              player1: convertHand(updatedState.hands.player1),
              player2: convertHand(updatedState.hands.player2),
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