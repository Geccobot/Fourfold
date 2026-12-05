
import type { MatchStateResponse } from "../../services/api";

interface RoundIndicatorProps {
  game: MatchStateResponse;
}

export function RoundIndicator({ game }: RoundIndicatorProps) {
  const { round, roundWins, status, winner } = game;

  const leadingPlayer =
    roundWins.player1 > roundWins.player2
      ? "Player One"
      : roundWins.player2 > roundWins.player1
        ? "Player Two"
        : null;

  return (
    <section className="round-indicator">
      <div className="round-heading">
        <span>ROUND {round}</span>
        <span>
          {status === "finished"
            ? winner
              ? `${winner === "player1" ? "Player One" : "Player Two"} wins the match`
              : "Match drawn"
            : "First to 2 round wins"}
        </span>
      </div>

      <div className="round-scores">
        <div>
          <span>PLAYER ONE</span>
          <strong>{roundWins.player1}</strong>
        </div>

        <span className="round-versus">VS</span>

        <div>
          <span>PLAYER TWO</span>
          <strong>{roundWins.player2}</strong>
        </div>
      </div>

      {leadingPlayer && status !== "finished" && (
        <p className="round-leader">{leadingPlayer} currently leads</p>
      )}
    </section>
  );
}
