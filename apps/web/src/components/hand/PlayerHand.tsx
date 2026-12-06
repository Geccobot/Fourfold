import type { PlayerId } from "@fourfold/game-engine/types";
import type { HandCard } from "../../stores/gameStore";
import type { CSSProperties } from "react";
import { getPlayerLabel } from "../game/TurnIndicator";
import { Card } from "../cards/Card";

interface PlayerHandProps {
  player: PlayerId;
  hand: HandCard[];
  active: boolean;
  selectedCardId: string | null;
  onSelect: (id: string) => void;
  /** Hand size when the cards themselves are not sent (the opponent's hand online). */
  count?: number;
  /** Shown instead of "Player One" / "Player Two", e.g. "You". */
  label?: string;
}

export function PlayerHand({ player, hand, active, selectedCardId, onSelect, count, label }: PlayerHandProps) {
  const size = count ?? hand.length;

  return (
    <section className={`hand-panel ${player}${active ? " hand-active" : " hand-waiting"}`}>
      <div className="hand-heading">
        <div className="hand-player">
          <span className={`player-dot ${player}`} />
          <strong>{label ?? getPlayerLabel(player)}</strong>
          <span className="hand-count">{active ? size : `${size} hidden`}</span>
        </div>
        <span className="hand-hint">{active ? "Choose a card to commit" : "Waiting for their turn"}</span>
      </div>
      {active ? (
        hand.length > 0 ? (
          <div className="hand-cards">
            {hand.map((card) => (
              <Card
                key={card.id}
                card={card}
                compact
                selected={selectedCardId === card.id}
                onClick={() => onSelect(card.id)}
              />
            ))}
          </div>
        ) : (
          <p className="empty-hand">Your hand is empty. Pass to resolve this response window.</p>
        )
      ) : (
        <div className="concealed-hand" aria-label={`${size} cards concealed`}>
          {Array.from({ length: Math.min(size, 5) }, (_, index) => <span className="hand-back" key={index} style={{ "--card-index": index } as CSSProperties}>✦</span>)}
          <span className="concealed-copy">Cards concealed</span>
        </div>
      )}
    </section>
  );
}
