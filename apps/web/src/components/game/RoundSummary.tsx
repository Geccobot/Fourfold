import { Trophy } from "lucide-react";

import type {
  PlayerId,
} from "@fourfold/game-engine/types";

import type {
  CompletedRoundView,
} from "../../services/api";

import {
  laneNames,
} from "../battlefield/Battlefield";

import { GameButton } from "../ui/GameButton";
import { TurnEventList } from "./TurnEvents";

const DEFAULT_NAMES: Record<PlayerId, string> = {
  player1: "Player One",
  player2: "Player Two",
};

interface RoundSummaryProps {
  round: CompletedRoundView;
  roundWins: Record<PlayerId, number>;
  matchOver?: boolean;
  onContinue?: () => void;
  names?: Record<PlayerId, string>;
}

export function RoundSummary({
  round,
  roundWins,
  matchOver = false,
  onContinue,
  names = DEFAULT_NAMES,
}: RoundSummaryProps) {
  const body = (
    <section
      className="round-summary ff-round-result"
      role={onContinue ? "dialog" : undefined}
      aria-modal={onContinue ? true : undefined}
      aria-label={`Round ${round.round} result`}
    >
      <div className="ff-round-result-heading">
        <Trophy size={32} />

        <p className="eyebrow">
          ROUND {round.round} COMPLETE
        </p>

        <h2>
          {round.winner
            ? `${names[round.winner]} wins`
            : "Round drawn"}
        </h2>

        <p className="round-summary-lede">
          {round.winner
            ? `${round.lanesWon[round.winner]} of 3 lanes won`
            : "No round points awarded"}
        </p>
      </div>

      <div className="ff-round-match-score">
        <div>
          <strong>
            {roundWins.player1}
          </strong>

          <span>{names.player1}</span>
        </div>

        <span>—</span>

        <div>
          <strong>
            {roundWins.player2}
          </strong>

          <span>{names.player2}</span>
        </div>
      </div>

      <div className="summary-lanes">
        {round.lanes.map((lane) => {
          const mine = round.modules.find(
            (module) =>
              module.id === lane.laneId,
          );

          const theirs = round.modules.find(
            (module) =>
              module.id === lane.laneId + 3,
          );

          const describe = (
            module: typeof mine,
          ) =>
            module &&
            module.creatures.length > 0
              ? module.creatures
                  .map(
                    (creature) =>
                      `${creature.name ?? "Creature"} ${
                        creature.currentScore ??
                        creature.baseScore
                      }`,
                  )
                  .join(", ")
              : "No creatures";

          return (
            <div
              className={`summary-lane${lane.winner ? ` lane-won-${lane.winner}` : ""}`}
              key={lane.laneId}
            >
              <div className="summary-lane-head">
                <strong>
                  {laneNames[lane.laneId]}
                </strong>

                <span>
                  {lane.winner
                    ? `${names[lane.winner]} wins`
                    : "Tied"}
                </span>
              </div>

              <div className="summary-lane-scores">
                <div
                  className={
                    lane.winner === "player2"
                      ? "is-winner"
                      : ""
                  }
                >
                  <b>
                    {lane.scores.player2}
                  </b>

                  <small>
                    {names.player2} ·{" "}
                    {describe(theirs)}
                  </small>
                </div>

                <div
                  className={
                    lane.winner === "player1"
                      ? "is-winner"
                      : ""
                  }
                >
                  <b>
                    {lane.scores.player1}
                  </b>

                  <small>
                    {names.player1} ·{" "}
                    {describe(mine)}
                  </small>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {round.events.length > 0 && (
        <details className="summary-events">
          <summary>
            Final Turn Battle Log
          </summary>

          <TurnEventList
            events={round.events}
            names={names}
          />
        </details>
      )}

      {onContinue && (
        <GameButton
          variant="primary"
          size="large"
          fullWidth
          onClick={onContinue}
        >
          {matchOver
            ? "See Final Result"
            : `Start Round ${round.round + 1}`}
        </GameButton>
      )}
    </section>
  );

  return onContinue ? (
    <div className="modal-backdrop">
      {body}
    </div>
  ) : (
    body
  );
}