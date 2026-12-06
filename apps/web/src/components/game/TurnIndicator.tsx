import { Hand, Check } from "lucide-react";

import type {
  GameState,
  PlayerId,
} from "@fourfold/game-engine/types";

import {
  getCurrentActor,
} from "@fourfold/game-engine";

import type {
  TurnTimerInfo,
} from "../../lib/turnTimer";

import { TurnClock } from "./TurnClock";
import { GameButton } from "../ui/GameButton";

const phaseNames: Record<
  GameState["phase"],
  string
> = {
  "primary-action": "Opening move",
  "first-response": "First response",
  "final-response": "Final response",
  reveal: "Reveal",
  resolution: "Resolution",
  "turn-end": "Turn end",
};

interface TurnIndicatorProps {
  game: GameState;
  onPass: () => void;
  passDisabled?: boolean;
  viewer?: PlayerId | null;
  names?: Record<PlayerId, string>;
  timer?: TurnTimerInfo | null;
  onTimeUp?: () => void;
}

export function TurnIndicator({
  game,
  onPass,
  passDisabled = false,
  viewer = null,
  names,
  timer = null,
  onTimeUp = () => undefined,
}: TurnIndicatorProps) {
  const actor = getCurrentActor(game);

  const myTurn =
    !viewer || actor === viewer;

  const nameOf = (player: PlayerId) =>
    names?.[player] ?? getPlayerLabel(player);

  let status = "Resolving turn";

  if (actor) {
    status = myTurn
      ? viewer
        ? "Your move"
        : `${nameOf(actor)}'s move`
      : `Waiting for ${nameOf(actor)}`;
  } else if (game.pendingDecision) {
    const decisionPlayer =
      game.pendingDecision.player;

    status =
      viewer && decisionPlayer !== viewer
        ? `Waiting for ${nameOf(decisionPlayer)}`
        : viewer
          ? "Choose your deck order"
          : `${nameOf(decisionPlayer)}: Deck order`;
  }

  return (
    <section
      className="turn-strip"
      aria-label="Turn controls"
    >
      <div className="turn-state">
        <span
          className={`turn-avatar ${actor ?? game.activePlayer}`}
        >
          <Hand size={18} />
        </span>

        <div>
          <p className="eyebrow">
            Turn {game.turn} ·{" "}
            {phaseNames[game.phase]}
          </p>

          <strong aria-live="polite">
            {status}
          </strong>
        </div>
      </div>

      {timer && (
        <TurnClock
          timer={timer}
          onTimeUp={onTimeUp}
        />
      )}

      <GameButton
        variant={actor && myTurn
          ? "primary"
          : "secondary"}
        onClick={onPass}
        disabled={
          !actor ||
          !myTurn ||
          passDisabled
        }
      >
        <Check size={16} />
        Pass
      </GameButton>
    </section>
  );
}

export function getPlayerLabel(
  player: PlayerId,
) {
  return player === "player1"
    ? "Player One"
    : "Player Two";
}