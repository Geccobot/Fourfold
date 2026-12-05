import { useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import type { CardDefinition } from "@fourfold/game-engine/types";
import type { PendingDecisionView } from "../../services/api";
import { ELEMENT_LABELS } from "../../data/cards";
import { getPlayerLabel } from "./TurnIndicator";
import { Button } from "../ui/button";

interface DecisionPanelProps {
  decision: PendingDecisionView;
  catalog: CardDefinition[];
  busy: boolean;
  onSubmit: (order: string[]) => void;
  /** The deciding player's display name. */
  playerName?: string;
}

/** Lets a player rearrange the top cards of their deck when a card effect asks them to. */
export function DecisionPanel({ decision, catalog, busy, onSubmit, playerName }: DecisionPanelProps) {
  const [order, setOrder] = useState<string[]>(decision.cardInstanceIds);
  const byInstance = new Map(decision.cards.map((card) => [card.id, card.cardId]));
  const source = catalog.find((card) => card.id === byInstance.get(decision.sourceCardId));

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  };

  return (
    <section className="decision-panel" role="dialog" aria-label="Rearrange your deck">
      <p className="eyebrow"><Layers size={14} /> {(playerName ?? getPlayerLabel(decision.player)).toUpperCase()} · REARRANGE YOUR DECK</p>
      <strong>
        {source ? `${source.name}: ` : ""}put the top {order.length} cards of your deck in the order you want to draw them.
      </strong>
      <ol className="decision-list">
        {order.map((instanceId, index) => {
          const card = catalog.find((item) => item.id === byInstance.get(instanceId));
          return (
            <li key={instanceId} className={`decision-row${card ? ` element-${card.element}` : ""}`}>
              <span className="decision-position">{index === 0 ? "NEXT" : `#${index + 1}`}</span>
              <span className="decision-name">
                {card ? card.name : "Unknown card"}
                {card && <small>{ELEMENT_LABELS[card.element]} {card.type ?? "creature"}</small>}
              </span>
              <span className="decision-moves">
                <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}><ChevronUp size={14} /></button>
                <button type="button" aria-label="Move down" disabled={index === order.length - 1} onClick={() => move(index, 1)}><ChevronDown size={14} /></button>
              </span>
            </li>
          );
        })}
      </ol>
      <Button disabled={busy} onClick={() => onSubmit(order)}>Confirm order</Button>
    </section>
  );
}
