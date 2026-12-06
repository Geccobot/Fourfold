import { Trophy } from "lucide-react";
import type { PlayerId } from "@fourfold/game-engine/types";
import type { CompletedRoundView } from "../../services/api";
import { laneNames } from "../battlefield/Battlefield";
import { Button } from "../ui/button";

const DEFAULT_NAMES: Record<PlayerId, string> = { player1: "Player One", player2: "Player Two" };

interface RoundSummaryProps {
  round: CompletedRoundView;
  roundWins: Record<PlayerId, number>;
  /** True when this round decided the whole match. */
  matchOver?: boolean;
  /** When given, the summary is shown as a pop-up the player closes to continue. */
  onContinue?: () => void;
  /** Display names. Defaults to Player One / Player Two. */
  names?: Record<PlayerId, string>;
}

/** Explains how a finished round was decided, lane by lane, before the board resets. */
export function RoundSummary({ round, roundWins, matchOver = false, onContinue, names = DEFAULT_NAMES }: RoundSummaryProps) {
  const playerName = (player: PlayerId) => names[player];
  const body = (
    <section className="round-summary" role={onContinue ? "dialog" : undefined} aria-modal={onContinue ? true : undefined} aria-label={`Round ${round.round} result`}>
      <p className="eyebrow"><Trophy size={14} /> ROUND {round.round} COMPLETE</p>
      <h2>{round.winner ? `${playerName(round.winner)} wins the round` : "The round is a draw"}</h2>
      <p className="round-summary-lede">
        {round.winner
          ? `${playerName(round.winner)} took ${round.lanesWon[round.winner]} of 3 lanes to ${round.lanesWon[round.winner === "player1" ? "player2" : "player1"]}.`
          : `Both players took ${round.lanesWon.player1} lane${round.lanesWon.player1 === 1 ? "" : "s"}, so no one scores.`}
        {" "}The highest total in a lane wins it, and the most lanes wins the round.
      </p>

      <div className="summary-lanes">
        {round.lanes.map((lane) => {
          const mine = round.modules.find((module) => module.id === lane.laneId);
          const theirs = round.modules.find((module) => module.id === lane.laneId + 3);
          const describe = (module: typeof mine) =>
            module && module.creatures.length > 0
              ? module.creatures
                  .map((creature) => `${creature.name ?? "Creature"} ${creature.currentScore ?? creature.baseScore}`)
                  .join(", ")
              : "No creatures";

          return (
            <div className={`summary-lane${lane.winner ? ` lane-won-${lane.winner}` : ""}`} key={lane.laneId}>
              <div className="summary-lane-head">
                <strong>{laneNames[lane.laneId]}</strong>
                <span>{lane.winner ? `${playerName(lane.winner)} wins` : "Tied"}</span>
              </div>
              <div className="summary-lane-scores">
                <div className={lane.winner === "player2" ? "is-winner" : ""}>
                  <b>{lane.scores.player2}</b>
                  <small>{names.player2} · {describe(theirs)}</small>
                </div>
                <div className={lane.winner === "player1" ? "is-winner" : ""}>
                  <b>{lane.scores.player1}</b>
                  <small>{names.player1} · {describe(mine)}</small>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {round.events.length > 0 && (
        <details className="summary-events">
          <summary>What happened on the final turn</summary>
          {round.events.map((event, index) => (
            <p key={`${event.turn}-${index}`}>{event.message}</p>
          ))}
        </details>
      )}

      <p className="round-summary-score">
        Match score: {names.player1} {roundWins.player1} – {roundWins.player2} {names.player2} (first to 2)
      </p>

      {onContinue && (
        <Button onClick={onContinue}>{matchOver ? "See final result" : `Start round ${round.round + 1}`}</Button>
      )}
    </section>
  );

  return onContinue ? <div className="modal-backdrop">{body}</div> : body;
}
