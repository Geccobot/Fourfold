import type {
  MatchStateResponse,
} from "../../services/api";

interface RoundIndicatorProps {
  game: MatchStateResponse;
  names?: Record<
    "player1" | "player2",
    string
  >;
}

export function RoundIndicator({
  game,
  names = {
    player1: "Player One",
    player2: "Player Two",
  },
}: RoundIndicatorProps) {
  const {
    round,
    roundWins,
  } = game;

  return (
    <section
      className="round-indicator"
      aria-label="Match score"
    >
      <div className="round-heading">
        <span>ROUND {round}</span>

        <span>FIRST TO 2</span>
      </div>

      <div className="round-scores">
        <div>
          <span>
            {names.player1}
          </span>

          <strong>
            {roundWins.player1}
          </strong>
        </div>

        <span className="round-versus">
          VS
        </span>

        <div>
          <strong>
            {roundWins.player2}
          </strong>

          <span>
            {names.player2}
          </span>
        </div>
      </div>
    </section>
  );
}