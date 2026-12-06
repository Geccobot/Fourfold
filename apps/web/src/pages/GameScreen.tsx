import { useMemo } from "react";

import {
  ArrowLeft,
  CircleHelp,
  Crosshair,
  RotateCcw,
  WifiOff,
} from "lucide-react";

import {
  useTutorialStore,
} from "../components/tutorial/tutorialStore";

import {
  Battlefield,
} from "../components/battlefield/Battlefield";

import "./BattlefieldPolish.css";
import "./BattlefieldMotion.css";
import { MatchResult } from "../components/game/MatchResult";

import {
  PlayerHand,
} from "../components/hand/PlayerHand";

import {
  TurnIndicator,
} from "../components/game/TurnIndicator";

import {
  RoundIndicator,
} from "../components/game/RoundIndicator";

import {
  RoundSummary,
} from "../components/game/RoundSummary";

import {
  DecisionPanel,
} from "../components/game/DecisionPanel";

import {
  TurnEvents,
} from "../components/game/TurnEvents";

import {
  GameButton,
} from "../components/ui/GameButton";

import {
  useGameStore,
} from "../stores/gameStore";

import {
  getCurrentActor,
} from "@fourfold/game-engine";

import {
  getCandidates,
} from "../lib/targeting";

import {
  playerLabel,
} from "../lib/decks";

import "./BattlefieldPolish.css";

interface GameScreenProps {
  onBack: () => void;
  onDecks: () => void;
}

export function GameScreen({
  onBack,
  onDecks,
}: GameScreenProps) {
  const game = useGameStore(
    (state) => state.game,
  );

  const hands = useGameStore(
    (state) => state.hands,
  );

  const selectedCardId = useGameStore(
    (state) => state.selectedCardId,
  );

  const message = useGameStore(
    (state) => state.message,
  );

  const selectCard = useGameStore(
    (state) => state.selectCard,
  );

  const playSelectedCard = useGameStore(
    (state) => state.playSelectedCard,
  );

  const roundSummary = useGameStore(
    (state) => state.roundSummary,
  );

  const dismissRoundSummary = useGameStore(
    (state) => state.dismissRoundSummary,
  );

  const submitDeckOrder = useGameStore(
    (state) => state.submitDeckOrder,
  );

  const cardCatalog = useGameStore(
    (state) => state.cardCatalog,
  );

  const loading = useGameStore(
    (state) => state.loading,
  );

  const pendingPlay = useGameStore(
    (state) => state.pendingPlay,
  );

  const chooseTarget = useGameStore(
    (state) => state.chooseTarget,
  );

  const skipTarget = useGameStore(
    (state) => state.skipTarget,
  );

  const cancelTargeting = useGameStore(
    (state) => state.cancelTargeting,
  );

  const pass = useGameStore(
    (state) => state.pass,
  );

  const startGame = useGameStore(
    (state) => state.startGame,
  );

  const mode = useGameStore(
    (state) => state.mode,
  );

  const online = useGameStore(
    (state) => state.online,
  );

  const leaveOnline = useGameStore(
    (state) => state.leaveOnline,
  );

  const refreshMatch = useGameStore(
    (state) => state.refreshMatch,
  );

  const openTutorial = useTutorialStore(
    (state) => state.openTutorial,
  );

  const cardText = useMemo(
    () =>
      new Map(
        cardCatalog
          .filter((card) => card.description)
          .map((card) => [
            card.id,
            card.description as string,
          ]),
      ),
    [cardCatalog],
  );

  if (!game) return null;

  const viewer =
    mode === "online" && online
      ? game.viewer ?? online.player
      : null;

  const homePlayer =
    viewer ?? "player1";

  const awayPlayer =
    homePlayer === "player1"
      ? "player2"
      : "player1";

  const exitMatch = () => {
    leaveOnline();
    onBack();
  };

  const names = {
    player1: playerLabel(
      "player1",
      game.players?.player1.name,
    ),

    player2: playerLabel(
      "player2",
      game.players?.player2.name,
    ),
  };

  const deckNames = {
    player1:
      game.players?.player1.deckName ?? "",

    player2:
      game.players?.player2.deckName ?? "",
  };

  const withDeck = (
    player: "player1" | "player2",
    name: string,
  ) =>
    deckNames[player]
      ? `${name} · ${deckNames[player]}`
      : name;

  /* ========================================
     MATCH RESULT
     ======================================== */

  if (game.status === "finished") {
  return (
    <MatchResult
      game={game}
      viewer={viewer}
      names={names}
      deckNames={deckNames}
      onPlayAgain={startGame}
      onExit={exitMatch}
    />
  );
}

  /* ========================================
     CURRENT ACTOR AND TARGETING
     ======================================== */

  const currentActor =
    getCurrentActor(game);

  const actor = viewer
    ? currentActor === viewer
      ? viewer
      : null
    : currentActor;

  const targetSlot = pendingPlay
    ? pendingPlay.slots[pendingPlay.index]
    : null;

  const targeting =
    pendingPlay && targetSlot && actor
      ? {
          kind: targetSlot.kind,

          validIds: new Set(
            getCandidates(targetSlot, {
              game,
              player: actor,
              chosen: pendingPlay.targets,
            }),
          ),
        }
      : null;

  return (
    <main className="game-screen">
      {/* Header */}

      <header className="site-header game-header">
        <GameButton
          size="small"
          data-audio-sound="back"
          onClick={
            viewer ? exitMatch : onBack
          }
        >
          <ArrowLeft size={15} />

          {viewer
            ? "Leave Match"
            : "Exit Match"}
        </GameButton>

        <a
          className="brand"
          href="#"
          aria-label="Fourfold home"
          onClick={(event) => {
            event.preventDefault();

            if (viewer) {
              exitMatch();
            } else {
              onBack();
            }
          }}
        >
          <span className="brand-mark">
            <span>F</span>
          </span>

          <span className="brand-name">
            FOURFOLD
          </span>
        </a>

        <div className="header-actions">
          <GameButton
            size="small"
            onClick={openTutorial}
          >
            <CircleHelp size={15} />
            How to Play
          </GameButton>

          {!viewer && (
            <>
              <GameButton
                size="small"
                onClick={onDecks}
              >
                Deck Forge
              </GameButton>

              <GameButton
                size="small"
                onClick={startGame}
              >
                <RotateCcw size={15} />
                New Match
              </GameButton>
            </>
          )}
        </div>
      </header>

      {/* Match information */}

      <div className="match-title">
        <p className="eyebrow">
          {viewer && online
            ? `ONLINE MATCH · ${online.code}`
            : "LOCAL MATCH"}
        </p>
      </div>

      {/* Opponent connection status */}

      {viewer &&
        game.presence &&
        !game.presence[awayPlayer].connected && (
          <div
            className="opponent-away"
            role="status"
          >
            <WifiOff
              size={16}
              aria-hidden="true"
            />

            <span>
              <strong>
                {names[awayPlayer]} disconnected.
              </strong>{" "}
              They can reconnect by reopening
              the game. Leaving forfeits your
              match.
            </span>
          </div>
        )}

      {/* Match score */}

      <RoundIndicator
        game={game}
        names={names}
      />

      {/* Opponent hand */}

      <PlayerHand
        player={awayPlayer}
        hand={hands[awayPlayer]}
        count={
          viewer
            ? game.handCounts?.[awayPlayer]
            : undefined
        }
        label={withDeck(
          awayPlayer,
          viewer
            ? `${names[awayPlayer]} (opponent)`
            : names[awayPlayer],
        )}
        active={actor === awayPlayer}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      {/* Turn controls */}

      <TurnIndicator
        game={game}
        onPass={pass}
        passDisabled={
          !!pendingPlay || loading
        }
        viewer={viewer}
        names={names}
        timer={game.turnTimer}
        onTimeUp={refreshMatch}
      />

      {/* Interactive decisions */}

      {game.pendingDecision &&
        (
          !viewer ||
          game.pendingDecision.player === viewer
        ) && (
          <DecisionPanel
            key={game.pendingDecision.id}
            decision={game.pendingDecision}
            catalog={cardCatalog}
            busy={loading}
            onSubmit={submitDeckOrder}
            playerName={
              names[game.pendingDecision.player]
            }
          />
        )}

      {/* Target selection */}

      {pendingPlay && targetSlot && (
        <section
          className="targeting-banner"
          role="status"
          aria-live="polite"
        >
          <div>
            <p className="eyebrow">
              <Crosshair size={14} />
              CHOOSE TARGET

              {pendingPlay.slots.length > 1
                ? ` · ${pendingPlay.index + 1} OF ${pendingPlay.slots.length}`
                : ""}
            </p>

            <strong>
              {pendingPlay.cardName}:{" "}
              {targetSlot.prompt}
            </strong>
          </div>

          <div className="targeting-actions">
            {targetSlot.optional && (
              <GameButton
                size="small"
                onClick={skipTarget}
                disabled={loading}
              >
                Skip
              </GameButton>
            )}

            <GameButton
              size="small"
              data-audio-sound="back"
              onClick={cancelTargeting}
            >
              Cancel
            </GameButton>
          </div>
        </section>
      )}

      {/* Battlefield */}

      <Battlefield
        game={game}
        actor={actor}
        selectedCardId={selectedCardId}
        onPlace={playSelectedCard}
        targeting={targeting}
        onTarget={chooseTarget}
        cardText={cardText}
        homePlayer={homePlayer}
        names={names}
      />

      {/* Home player hand */}

      <PlayerHand
        player={homePlayer}
        hand={hands[homePlayer]}
        label={withDeck(
          homePlayer,
          viewer
            ? `${names[homePlayer]} (you)`
            : names[homePlayer],
        )}
        active={actor === homePlayer}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      {/* Game messages */}

      {message && (
        <div
          className="game-message has-message"
          aria-live="polite"
        >
          {message}
        </div>
      )}

      {/* Battle log */}

      <TurnEvents
        events={game.lastTurnEvents ?? []}
        names={names}
      />

      {/* Round result */}

      {roundSummary && (
        <RoundSummary
          round={roundSummary}
          roundWins={game.roundWins}
          names={names}
          onContinue={dismissRoundSummary}
        />
      )}
    </main>
  );
}