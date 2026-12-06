
import type { MatchStateResponse } from "../../services/api";

interface RoundIndicatorProps {
  game: MatchStateResponse;
  /** Display names. Defaults to Player One / Player Two. */
  names?: Record<"player1" | "player2", string>;
}

export function RoundIndicator({ game, names = { player1: "Player One", player2: "Player Two" } }: RoundIndicatorProps) {
  const { round, roundWins, status, winner } = game;

  const leadingPlayer =
    roundWins.player1 > roundWins.player2
      ? names.player1
      : roundWins.player2 > roundWins.player1
        ? names.player2
        : null;

  return (
    <section className="round-indicator">
      <div className="round-heading">
        <span>ROUND {round}</span>
        <span>
          {status === "finished"
            ? winner
              ? `${names[winner]} wins the match`
              : "Match drawn"
            : "First to 2 round wins"}
        </span>
      </div>

      <div className="round-scores">
        <div>
          <span>{names.player1.toUpperCase()}</span>
          <strong>{roundWins.player1}</strong>
        </div>

        <span className="round-versus">VS</span>

        <div>
          <span>{names.player2.toUpperCase()}</span>
          <strong>{roundWins.player2}</strong>
        </div>
      </div>

      {leadingPlayer && status !== "finished" && (
        <p className="round-leader">{leadingPlayer} currently leads</p>
      )}
    </section>
  );
}
