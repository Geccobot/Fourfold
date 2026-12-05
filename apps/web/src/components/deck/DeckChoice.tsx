import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";
import { DECK_SIZE, ELEMENT_LABELS } from "../../data/cards";
import { sameCards } from "../../lib/decks";

export interface DeckOption {
  key: string;
  name: string;
  detail: string;
  cards: readonly string[];
  element?: string;
}

/** The four prebuilt decks, as choices. */
export const STARTER_OPTIONS: DeckOption[] = STARTER_DECKS.map((deck) => ({
  key: deck.id,
  name: deck.name,
  detail: `${ELEMENT_LABELS[deck.element]} · prebuilt`,
  cards: deck.cards,
  element: deck.element,
}));

interface DeckChoiceProps {
  label: string;
  options: DeckOption[];
  /** The deck currently chosen; the option with the same cards is highlighted. */
  selected: readonly string[];
  onSelect: (option: DeckOption) => void;
}

/** A row of deck buttons. Decks that are not exactly 20 cards cannot be picked. */
export function DeckChoice({ label, options, selected, onSelect }: DeckChoiceProps) {
  return (
    <div className="deck-choice" role="group" aria-label={label}>
      {options.map((option) => {
        const legal = option.cards.length === DECK_SIZE;
        const active = legal && sameCards(option.cards, selected);

        return (
          <button
            type="button"
            key={option.key}
            className={`starter-deck${option.element ? ` element-${option.element}` : " deck-custom"}${active ? " is-active" : ""}`}
            onClick={() => onSelect(option)}
            aria-pressed={active}
            disabled={!legal}
            title={legal ? undefined : `Needs exactly ${DECK_SIZE} cards`}
          >
            <strong>{option.name}</strong>
            <small>{legal ? option.detail : `${option.cards.length}/${DECK_SIZE} cards · not ready`}</small>
          </button>
        );
      })}
    </div>
  );
}
