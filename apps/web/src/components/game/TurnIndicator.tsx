import { ArrowDown, ArrowLeftRight, Check, Hand } from "lucide-react";
import type { GameState, PlayerId } from "@fourfold/game-engine/types";
import { getCurrentActor } from "@fourfold/game-engine";
import type { TurnTimerInfo } from "../../lib/turnTimer";
import { TurnClock } from "./TurnClock";

const phaseNames: Record<GameState["phase"], string> = {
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
  /** Online: the player at this device. Only they can pass, and the text speaks to them. */
  viewer?: PlayerId | null;
  /** Display names (the players' chosen names). Defaults to Player One / Player Two. */
  names?: Record<PlayerId, string>;
  /** Time limit on the current move, if the server set one. */
  timer?: TurnTimerInfo | null;
  /** Called when the current move's time runs out. */
  onTimeUp?: () => void;
}

export function TurnIndicator({ game, onPass, passDisabled = false, viewer = null, names, timer = null, onTimeUp = () => undefined }: TurnIndicatorProps) {
  const actor = getCurrentActor(game);
  const myTurn = !viewer || actor === viewer;
  const nameOf = (player: PlayerId) => names?.[player] ?? getPlayerLabel(player);
  const activePlayerName = nameOf(game.activePlayer);
  const actorName = actor ? nameOf(actor) : "";

  return (
    <section className="turn-strip" aria-label="Turn controls">
      <div className="turn-state">
        <span className={`turn-avatar ${actor ?? game.activePlayer}`}>
          <Hand size={17} />
        </span>
        <div>
          <p className="eyebrow">{phaseNames[game.phase]} · Turn {game.turn}</p>
          <strong>
            {actor
              ? myTurn
                ? viewer ? "Your move" : `${actorName}, your move`
                : `Waiting for ${actorName}…`
              : game.pendingDecision
                ? viewer && game.pendingDecision.player !== viewer
                  ? `Waiting for ${nameOf(game.pendingDecision.player)} to arrange their deck…`
                  : viewer ? "Choose your deck order" : `${nameOf(game.pendingDecision.player)}, choose your deck order`
                : "Resolving the turn"}
          </strong>
        </div>
      </div>
      {timer && <TurnClock timer={timer} onTimeUp={onTimeUp} />}
      <div className="turn-context">
        <ArrowLeftRight size={15} />
        <span>{activePlayerName} opened this turn</span>
      </div>
      <button className="button button-quiet pass-button" onClick={onPass} disabled={!actor || !myTurn || passDisabled}>
        <Check size={16} />
        Pass
        <ArrowDown size={14} />
      </button>
    </section>
  );
}

export function getPlayerLabel(player: PlayerId) {
  return player === "player1" ? "Player One" : "Player Two";
}
