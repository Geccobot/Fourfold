import type { CSSProperties } from "react";

import type {
  PlayerId,
} from "@fourfold/game-engine/types";

import type {
  HandCard,
} from "../../stores/gameStore";

import {
  getPlayerLabel,
} from "../game/TurnIndicator";

import { Card } from "../cards/Card";

interface PlayerHandProps {
  player: PlayerId;
  hand: HandCard[];
  active: boolean;
  selectedCardId: string | null;
  onSelect: (id: string) => void;
  count?: number;
  label?: string;
}

export function PlayerHand({
  player,
  hand,
  active,
  selectedCardId,
  onSelect,
  count,
  label,
}: PlayerHandProps) {
  const size = count ?? hand.length;

  return (
    <section
      className={[
        "hand-panel",
        player,
        active
          ? "hand-active"
          : "hand-waiting",
      ].join(" ")}
    >
      <div className="hand-heading">
        <div className="hand-player">
          <span
            className={`player-dot ${player}`}
          />

          <strong>
            {label ?? getPlayerLabel(player)}
          </strong>

          <span className="hand-count">
            {size} {size === 1 ? "card" : "cards"}
          </span>
        </div>

        {active && (
          <span
            style={{
              color: "#e5cd99",
              fontSize: "0.7rem",
              letterSpacing: "0.12em",
            }}
          >
            ACTIVE
          </span>
        )}
      </div>

      {active ? (
        hand.length > 0 ? (
          <div className="hand-cards">
            {hand.map((card) => (
              <Card
                key={card.id}
                card={card}
                compact
                selected={
                  selectedCardId === card.id
                }
                onClick={() =>
                  onSelect(card.id)
                }
              />
            ))}
          </div>
        ) : (
          <p className="empty-hand">
            No cards remaining.
          </p>
        )
      ) : (
        <div
          className="concealed-hand"
          aria-label={`${size} concealed cards`}
        >
          {Array.from(
            {
              length: Math.min(size, 5),
            },
            (_, index) => (
              <span
                className="hand-back"
                key={index}
                style={
                  {
                    "--card-index": index,
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                ◇
              </span>
            ),
          )}

          {size > 5 && (
            <span className="concealed-copy">
              +{size - 5}
            </span>
          )}
        </div>
      )}
    </section>
  );
}