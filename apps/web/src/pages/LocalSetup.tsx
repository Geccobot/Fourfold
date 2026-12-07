import { ArrowLeft, Hammer, Swords } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";

import type { PlayerId } from "@fourfold/game-engine/types";

import { GameButton } from "../components/ui/GameButton";
import { GamePanel } from "../components/ui/GamePanel";

import {
  DeckChoice,
  STARTER_OPTIONS,
} from "../components/deck/DeckChoice";

import { getPlayerLabel } from "../components/game/TurnIndicator";
import { DECK_SIZE } from "../data/cards";

import {
  DECK_NAME_MAX,
  deckName,
  findStarterDeck,
  PLAYER_NAME_MAX,
  playerLabel,
} from "../lib/decks";

import { NameField } from "../components/ui/NameField";
import { useGameStore } from "../stores/gameStore";
import { FourfoldAtmosphere } from "./TitleScreen";

import "./TitleScreen.css";
import "./SetupPolish.css";

interface LocalSetupProps {
  onBack: () => void;
  onCustomize: (player: PlayerId) => void;
}

export function LocalSetup({
  onBack,
  onCustomize,
}: LocalSetupProps) {
  const decks = useGameStore((state) => state.decks);
  const loadDeck = useGameStore((state) => state.loadDeck);

  const playerNames = useGameStore(
    (state) => state.playerNames,
  );

  const deckNames = useGameStore(
    (state) => state.deckNames,
  );

  const setPlayerName = useGameStore(
    (state) => state.setPlayerName,
  );

  const setDeckName = useGameStore(
    (state) => state.setDeckName,
  );

  const startGame = useGameStore(
    (state) => state.startGame,
  );

  const loading = useGameStore(
    (state) => state.loading,
  );

  const message = useGameStore(
    (state) => state.message,
  );

  const reduceMotion = useReducedMotion();

  const ready =
    decks.player1.length === DECK_SIZE &&
    decks.player2.length === DECK_SIZE;

  return (
    <main className="ff-setup-screen">
      <FourfoldAtmosphere />

      <div className="ff-setup-shell">
        <header className="ff-setup-header">
          <GameButton
            size="small"
            onClick={onBack}
            data-audio-sound="back"
          >
            <ArrowLeft size={15} />
            Return
          </GameButton>

          <span className="ff-setup-status">
            <span />
            Same Device
          </span>
        </header>

        <motion.div
          className="ff-setup-heading"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, y: 12 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.45,
          }}
        >
          <p className="ff-setup-eyebrow">
            <Swords size={15} />
            Local Match
          </p>

          <h1>Choose your decks</h1>

          <div className="ff-setup-divider" />
        </motion.div>

        <div className="ff-setup-columns">
          {(["player1", "player2"] as const).map(
            (player, index) => {
              const deck = decks[player];

              const complete =
                deck.length === DECK_SIZE;

              return (
                <motion.div
                  key={player}
                  className="ff-setup-player-wrapper"
                  initial={
                    reduceMotion
                      ? false
                      : { opacity: 0, y: 18 }
                  }
                  animate={{
                    opacity: 1,
                    y: 0,
                  }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.4,
                    delay: reduceMotion
                      ? 0
                      : 0.15 + index * 0.12,
                  }}
                >
                  <GamePanel
                    className={`ff-setup-player ${player}`}
                    title={getPlayerLabel(player)}
                  >
                    <div className="ff-setup-fields">
                      <NameField
                        label="Name"
                        value={playerNames[player]}
                        placeholder={getPlayerLabel(player)}
                        maxLength={PLAYER_NAME_MAX}
                        onChange={(name) =>
                          setPlayerName(player, name)
                        }
                      />

                      <div className="ff-deck-summary">
                        <strong>
                          {deckName(
                            deck,
                            deckNames[player],
                          )}
                        </strong>

                        <span
                          className={
                            complete
                              ? "ff-deck-count complete"
                              : "ff-deck-count"
                          }
                        >
                          {deck.length}/{DECK_SIZE} cards
                        </span>
                      </div>

                      <div
                        className="ff-deck-progress"
                        role="progressbar"
                        aria-label="Deck completion"
                        aria-valuemin={0}
                        aria-valuemax={DECK_SIZE}
                        aria-valuenow={Math.min(
                          deck.length,
                          DECK_SIZE,
                        )}
                      >
                        <div
                          className={
                            complete
                              ? "ff-deck-progress-fill complete"
                              : "ff-deck-progress-fill"
                          }
                          style={{
                            width: `${Math.min(
                              100,
                              (deck.length / DECK_SIZE) *
                                100,
                            )}%`,
                          }}
                        />
                      </div>

                      <NameField
                        label="Deck name"
                        value={deckNames[player]}
                        placeholder={deckName(deck)}
                        maxLength={DECK_NAME_MAX}
                        onChange={(name) =>
                          setDeckName(name, player)
                        }
                      />

                      <DeckChoice
                        label={`${playerLabel(
                          player,
                          playerNames[player],
                        )}'s prebuilt decks`}
                        options={STARTER_OPTIONS}
                        selected={deck}
                        onSelect={(option) =>
                          loadDeck(option.cards, player)
                        }
                      />

                      <GameButton
                        size="small"
                        fullWidth
                        onClick={() =>
                          onCustomize(player)
                        }
                      >
                        <Hammer size={15} />

                        {findStarterDeck(deck)
                          ? "Customize this deck"
                          : "Edit custom deck"}
                      </GameButton>
                    </div>
                  </GamePanel>
                </motion.div>
              );
            },
          )}
        </div>

        {message && (
          <p
            className="ff-setup-message"
            role="status"
          >
            {message}
          </p>
        )}

        <motion.div
          className="ff-setup-actions"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, y: 10 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.4,
            delay: reduceMotion ? 0 : 0.4,
          }}
        >
          <GameButton
            variant="primary"
            size="large"
            onClick={startGame}
            disabled={!ready || loading}
          >
            {loading ? (
              <>
                <span className="ff-loading-spinner" />
                Starting…
              </>
            ) : (
              <>
                <Swords size={18} />
                Start Local Match
              </>
            )}
          </GameButton>
        </motion.div>
      </div>
    </main>
  );
}