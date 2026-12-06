import {
  Trophy,
  ShieldOff,
  Swords,
  Home,
  RotateCcw,
  ChevronDown,
  ScrollText,
  Crown,
} from "lucide-react";

import type {
  PlayerId,
} from "@fourfold/game-engine/types";

import type {
  MatchStateResponse,
} from "../../services/api";

import { GameButton } from "../ui/GameButton";
import { RoundSummary } from "./RoundSummary";

import {
  FourfoldAtmosphere,
} from "../../pages/TitleScreen";

import "../../pages/MatchResult.css";

interface MatchResultProps {
  game: MatchStateResponse;
  viewer: PlayerId | null;
  names: Record<PlayerId, string>;
  deckNames: Record<PlayerId, string>;
  onPlayAgain: () => void;
  onExit: () => void;
}

export function MatchResult({
  game,
  viewer,
  names,
  deckNames,
  onPlayAgain,
  onExit,
}: MatchResultProps) {
  const winner = game.winner;

  const isDraw = !winner;

  const isDefeat =
    !!viewer &&
    !!winner &&
    winner !== viewer;

  const resultClass = isDraw
    ? "ff-result-draw"
    : isDefeat
      ? "ff-result-defeat"
      : "ff-result-victory";

  const heading = isDraw
    ? "Match Drawn"
    : viewer
      ? isDefeat
        ? "Defeat"
        : "Victory"
      : `${names[winner!]} Wins`;

  const ResultIcon = isDraw
    ? Swords
    : isDefeat
      ? ShieldOff
      : Trophy;

  const players: PlayerId[] = viewer
    ? [
        viewer,
        viewer === "player1"
          ? "player2"
          : "player1",
      ]
    : ["player1", "player2"];

  const losingPlayer: PlayerId | null =
    winner
      ? winner === "player1"
        ? "player2"
        : "player1"
      : null;

  const rounds = game.completedRounds;

  const renderPlayer = (
    player: PlayerId,
  ) => {
    const won = winner === player;

    return (
      <div
        className={[
          "ff-result-player",
          won ? "is-winner" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <strong>
          {game.roundWins[player]}
        </strong>

        <span>
          {names[player]}

          {viewer === player
            ? " (You)"
            : ""}
        </span>

        {deckNames[player] && (
          <small>
            {deckNames[player]}
          </small>
        )}

        {won && (
          <span className="ff-result-winner-label">
            <Crown
              size={13}
              aria-hidden="true"
            />
            Winner
          </span>
        )}
      </div>
    );
  };

  return (
    <main
      className={[
        "game-screen",
        "ff-result-screen",
        resultClass,
      ].join(" ")}
    >
      <FourfoldAtmosphere />

      <section
        className={[
          "match-result",
          isDefeat ? "is-defeat" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label="Match result"
      >
        {/* Result emblem */}

        <div
          className="ff-result-emblem"
          aria-hidden="true"
        >
          <ResultIcon
            size={54}
            strokeWidth={1.25}
          />
        </div>

        {/* Result heading */}

        <h1>{heading}</h1>

        <div
          className="ff-result-divider"
          aria-hidden="true"
        />

        {/* Forfeit notification */}

        {game.endReason === "forfeit" &&
          losingPlayer && (
            <p className="match-result-note">
              {names[losingPlayer]} left the match.
            </p>
          )}

        {/* Final score */}

        <div
          className="match-result-score"
          aria-label="Final match score"
        >
          {renderPlayer(players[0])}

          <span
            className="ff-result-score-separator"
            aria-hidden="true"
          >
            —
          </span>

          {renderPlayer(players[1])}
        </div>

        {/* Expandable round history */}

        {rounds.length > 0 && (
          <details className="ff-result-rounds">
            <summary>
              <span>
                <ScrollText size={17} />

                Round Breakdown
                ({rounds.length})
              </span>

              <ChevronDown size={17} />
            </summary>

            <div className="ff-result-rounds-content">
              {rounds.map((round, index) => {
                const winsThroughRound = {
                  player1: 0,
                  player2: 0,
                };

                for (
                  const completed of rounds.slice(
                    0,
                    index + 1,
                  )
                ) {
                  if (completed.winner) {
                    winsThroughRound[
                      completed.winner
                    ] += 1;
                  }
                }

                return (
                  <details
                    className="ff-result-round-entry"
                    key={`${round.round}-${index}`}
                  >
                    <summary>
                      <span>
                        Round {round.round}
                      </span>

                      <strong>
                        {round.winner
                          ? `${names[round.winner]} wins`
                          : "Draw"}
                      </strong>

                      <ChevronDown size={15} />
                    </summary>

                    <RoundSummary
                      round={round}
                      roundWins={winsThroughRound}
                      names={names}
                      matchOver
                    />
                  </details>
                );
              })}
            </div>
          </details>
        )}

        {/* Match actions */}

        <div className="match-result-actions">
          {!viewer && (
            <GameButton
              variant="primary"
              size="large"
              onClick={onPlayAgain}
            >
              <RotateCcw size={17} />
              Play Again
            </GameButton>
          )}

          <GameButton
            variant={
              viewer
                ? "primary"
                : "secondary"
            }
            size="large"
            data-audio-sound="back"
            onClick={onExit}
          >
            <Home size={17} />
            Main Menu
          </GameButton>
        </div>
      </section>
    </main>
  );
}