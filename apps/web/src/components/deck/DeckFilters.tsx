import { Search, X, SlidersHorizontal } from "lucide-react";

import { GameButton } from "../ui/GameButton";
import { GamePanel } from "../ui/GamePanel";

export type ElementFilter =
  | "all"
  | "fire"
  | "water"
  | "wind"
  | "earth";

export type TypeFilter =
  | "all"
  | "creature"
  | "spell"
  | "support";

export type CardSort =
  | "element"
  | "name"
  | "type"
  | "score";

export interface DeckFilterState {
  search: string;
  element: ElementFilter;
  type: TypeFilter;
  sort: CardSort;
}

export const DEFAULT_DECK_FILTERS: DeckFilterState = {
  search: "",
  element: "all",
  type: "all",
  sort: "element",
};

interface DeckFiltersProps {
  filters: DeckFilterState;
  onChange: (filters: DeckFilterState) => void;
  resultCount: number;
  totalCount: number;
}

const ELEMENTS: {
  value: ElementFilter;
  label: string;
  glyph: string;
}[] = [
  { value: "all", label: "All", glyph: "◇" },
  { value: "fire", label: "Fire", glyph: "✦" },
  { value: "water", label: "Water", glyph: "◒" },
  { value: "wind", label: "Wind", glyph: "⌁" },
  { value: "earth", label: "Earth", glyph: "⬡" },
];

const TYPES: {
  value: TypeFilter;
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "creature", label: "Creature" },
  { value: "spell", label: "Spell" },
  { value: "support", label: "Support" },
];

export function DeckFilters({
  filters,
  onChange,
  resultCount,
  totalCount,
}: DeckFiltersProps) {
  const update = (
    changes: Partial<DeckFilterState>,
  ) => {
    onChange({
      ...filters,
      ...changes,
    });
  };

  return (
    <GamePanel className="ff-deck-filters">
      <div className="ff-filter-heading">
        <SlidersHorizontal size={16} />
        <span>Card Catalog</span>
      </div>

      <div className="ff-filter-search">
        <Search size={18} aria-hidden="true" />

        <input
          type="search"
          aria-label="Search cards"
          placeholder="Search cards..."
          value={filters.search}
          onChange={(event) =>
            update({
              search: event.target.value,
            })
          }
        />

        {filters.search && (
          <button
            type="button"
            className="ff-filter-search-clear"
            aria-label="Clear search"
            onClick={() =>
              update({ search: "" })
            }
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="ff-filter-group">
        <span className="ff-filter-label">
          Element
        </span>

        <div
          className="ff-filter-options"
          role="group"
          aria-label="Filter by element"
        >
          {ELEMENTS.map((element) => (
            <button
              key={element.value}
              type="button"
              aria-pressed={
                filters.element === element.value
              }
              className={[
                "ff-filter-chip",
                `ff-filter-element-${element.value}`,
                filters.element === element.value
                  ? "is-active"
                  : "",
              ].join(" ")}
              onClick={() =>
                update({
                  element: element.value,
                })
              }
            >
              <span aria-hidden="true">
                {element.glyph}
              </span>

              {element.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ff-filter-group">
        <span className="ff-filter-label">
          Card Type
        </span>

        <div
          className="ff-filter-options"
          role="group"
          aria-label="Filter by card type"
        >
          {TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              aria-pressed={
                filters.type === type.value
              }
              className={[
                "ff-filter-chip",
                filters.type === type.value
                  ? "is-active"
                  : "",
              ].join(" ")}
              onClick={() =>
                update({ type: type.value })
              }
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ff-filter-footer">
        <span
          className="ff-filter-results"
          role="status"
        >
          {resultCount} of {totalCount} cards
        </span>

        <div className="ff-filter-footer-actions">
          <label className="ff-filter-sort">
            <span>Sort by</span>

            <select
              value={filters.sort}
              onChange={(event) =>
                update({
                  sort: event.target.value as CardSort,
                })
              }
            >
              <option value="element">
                Element
              </option>

              <option value="name">
                Name
              </option>

              <option value="type">
                Type
              </option>

              <option value="score">
                Score
              </option>
            </select>
          </label>

          <GameButton
            size="small"
            onClick={() =>
              onChange({
                ...DEFAULT_DECK_FILTERS,
              })
            }
          >
            Clear Filters
          </GameButton>
        </div>
      </div>
    </GamePanel>
  );
}