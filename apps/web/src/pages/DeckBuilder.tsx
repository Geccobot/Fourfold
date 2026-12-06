import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  ArrowLeft,
  Check,
  Plus,
  Minus,
  RotateCcw,
  Sparkles,
  SearchX,
  LayoutGrid,
  Grid3X3,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import { GameButton } from "../components/ui/GameButton";
import { GamePanel } from "../components/ui/GamePanel";
import { Card } from "../components/cards/Card";

import {
  DECK_SIZE,
  ELEMENT_LABELS,
} from "../data/cards";

import {
  DeckChoice,
  STARTER_OPTIONS,
} from "../components/deck/DeckChoice";

import {
  DeckFilters,
  DEFAULT_DECK_FILTERS,
  type DeckFilterState,
} from "../components/deck/DeckFilters";

import { NameField } from "../components/ui/NameField";

import {
  DECK_NAME_MAX,
  deckName,
  playerLabel,
} from "../lib/decks";

import { fetchCardCatalog } from "../services/api";
import { useGameStore } from "../stores/gameStore";

import "./DeckForgePolish.css";

interface DeckBuilderProps {
  onBack: () => void;
  onStart: () => void;
}

type CatalogDensity = "comfortable" | "compact";

const ELEMENT_ORDER = [
  "fire",
  "water",
  "wind",
  "earth",
];

const TYPE_ORDER = [
  "creature",
  "spell",
  "support",
];

export function DeckBuilder({
  onBack,
  onStart,
}: DeckBuilderProps) {
  const deckPlayer = useGameStore(
    (state) => state.deckPlayer,
  );

  const setDeckPlayer = useGameStore(
    (state) => state.setDeckPlayer,
  );

  const deckIds = useGameStore(
    (state) => state.decks[state.deckPlayer],
  );

  const addDeckCard = useGameStore(
    (state) => state.addDeckCard,
  );

  const removeDeckCard = useGameStore(
    (state) => state.removeDeckCard,
  );

  const loadDeck = useGameStore(
    (state) => state.loadDeck,
  );

  const clearDeck = useGameStore(
    (state) => state.clearDeck,
  );

  const playerNames = useGameStore(
    (state) => state.playerNames,
  );

  const customName = useGameStore(
    (state) => state.deckNames[state.deckPlayer],
  );

  const setDeckName = useGameStore(
    (state) => state.setDeckName,
  );

  const reduceMotion = useReducedMotion();

  const [filters, setFilters] =
    useState<DeckFilterState>({
      ...DEFAULT_DECK_FILTERS,
    });

  const [catalogDensity, setCatalogDensity] =
    useState<CatalogDensity>("comfortable");

  const [confirmClear, setConfirmClear] =
    useState(false);

  const deckReady = deckIds.length === DECK_SIZE;

  const query = useQuery({
    queryKey: ["cards"],
    queryFn: fetchCardCatalog,
  });

  const cards = useMemo(
    () => query.data ?? [],
    [query.data],
  );

  const cardById = useMemo(
    () =>
      new Map(
        cards.map((card) => [
          card.id,
          card,
        ]),
      ),
    [cards],
  );

  const quantities = useMemo(() => {
    const counts = new Map<string, number>();

    for (const id of deckIds) {
      counts.set(
        id,
        (counts.get(id) ?? 0) + 1,
      );
    }

    return counts;
  }, [deckIds]);

  const elementCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const id of deckIds) {
      const card = cardById.get(id);

      if (!card) continue;

      counts[card.element] =
        (counts[card.element] ?? 0) + 1;
    }

    return counts;
  }, [deckIds, cardById]);

  const filteredCards = useMemo(() => {
    const searchTerms = filters.search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const results = cards.filter((card) => {
      const cardType = card.type ?? "creature";

      const matchesElement =
        filters.element === "all" ||
        card.element === filters.element;

      const matchesType =
        filters.type === "all" ||
        cardType === filters.type;

      const searchableText = [
        card.name,
        card.description ?? "",
        card.element,
        cardType,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchTerms.every(
        (term) => searchableText.includes(term),
      );

      return (
        matchesElement &&
        matchesType &&
        matchesSearch
      );
    });

    return results.sort((a, b) => {
      const byName = a.name.localeCompare(b.name);

      switch (filters.sort) {
        case "name":
          return byName;

        case "type":
          return (
            TYPE_ORDER.indexOf(
              a.type ?? "creature",
            ) -
              TYPE_ORDER.indexOf(
                b.type ?? "creature",
              ) ||
            byName
          );

        case "score":
          return (
            b.baseScore - a.baseScore ||
            byName
          );

        case "element":
        default:
          return (
            ELEMENT_ORDER.indexOf(a.element) -
              ELEMENT_ORDER.indexOf(b.element) ||
            TYPE_ORDER.indexOf(
              a.type ?? "creature",
            ) -
              TYPE_ORDER.indexOf(
                b.type ?? "creature",
              ) ||
            byName
          );
      }
    });
  }, [cards, filters]);

  const completion = Math.min(
    100,
    (deckIds.length / DECK_SIZE) * 100,
  );

  return (
    <main className="deck-screen ff-deck-forge">
      {/* Header */}

      <header className="ff-forge-header">
        <GameButton
          size="small"
          onClick={onBack}
          data-audio-sound="back"
        >
          <ArrowLeft size={15} />
          Return
        </GameButton>

        <span className="ff-forge-brand">
          FOURFOLD
        </span>

        <span className="ff-forge-saved">
          <span />
          Saved Locally
        </span>
      </header>

      <div className="deck-layout ff-forge-layout">
        <section className="deck-main ff-forge-main">
          {/* Page heading */}

          <motion.div
            className="ff-forge-heading"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 12 }
            }
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
            }}
          >
            <p className="ff-forge-eyebrow">
              <Sparkles size={14} />
              Deck Building
            </p>

            <h1>Deck Forge</h1>

            <p>
              {DECK_SIZE} cards per deck.
              Maximum 2 copies of each card.
            </p>
          </motion.div>

          {/* Player deck selection */}

          <div
            className="ff-forge-tabs"
            role="group"
            aria-label="Whose deck to edit"
          >
            {(["player1", "player2"] as const).map(
              (player) => (
                <GameButton
                  key={player}
                  fullWidth
                  variant={
                    deckPlayer === player
                      ? "primary"
                      : "secondary"
                  }
                  aria-pressed={
                    deckPlayer === player
                  }
                  onClick={() => {
                    setConfirmClear(false);
                    setDeckPlayer(player);
                  }}
                >
                  <span
                    className={`player-dot ${player}`}
                  />

                  {playerLabel(
                    player,
                    playerNames[player],
                  )}
                  's Deck
                </GameButton>
              ),
            )}
          </div>

          {/* Prebuilt decks */}

          <GamePanel
            title="Prebuilt Decks"
            className="ff-forge-starters"
          >
            <DeckChoice
              label="Prebuilt decks"
              options={STARTER_OPTIONS}
              selected={deckIds}
              onSelect={(option) => {
                setConfirmClear(false);
                loadDeck(option.cards);
              }}
            />
          </GamePanel>

          {/* Search and filters */}

          <DeckFilters
            filters={filters}
            onChange={setFilters}
            resultCount={filteredCards.length}
            totalCount={cards.length}
          />

          {/* Catalog density controls */}

          <div className="ff-catalog-view-options">
            <span>Card Size</span>

            <div
              className="ff-catalog-view-buttons"
              role="group"
              aria-label="Catalog card size"
            >
              <GameButton
                size="small"
                variant={
                  catalogDensity === "comfortable"
                    ? "primary"
                    : "secondary"
                }
                aria-pressed={
                  catalogDensity === "comfortable"
                }
                onClick={() =>
                  setCatalogDensity("comfortable")
                }
              >
                <LayoutGrid size={14} />
                Comfortable
              </GameButton>

              <GameButton
                size="small"
                variant={
                  catalogDensity === "compact"
                    ? "primary"
                    : "secondary"
                }
                aria-pressed={
                  catalogDensity === "compact"
                }
                onClick={() =>
                  setCatalogDensity("compact")
                }
              >
                <Grid3X3 size={14} />
                Compact
              </GameButton>
            </div>
          </div>

          {/* Loading state */}

          {query.isLoading && (
            <GamePanel className="ff-forge-empty">
              <span className="ff-forge-spinner" />

              <p>Loading card catalog...</p>
            </GamePanel>
          )}

          {/* Error state */}

          {query.isError && (
            <GamePanel className="ff-forge-empty">
              <p role="alert">
                {query.error.message}
              </p>

              <GameButton
                size="small"
                onClick={() => void query.refetch()}
              >
                Try Again
              </GameButton>
            </GamePanel>
          )}

          {/* Empty search results */}

          {!query.isLoading &&
            !query.isError &&
            filteredCards.length === 0 && (
              <GamePanel className="ff-forge-empty">
                <SearchX size={30} />

                <h3>No matching cards</h3>

                <p>
                  Try a different search or clear
                  your filters.
                </p>

                <GameButton
                  size="small"
                  onClick={() =>
                    setFilters({
                      ...DEFAULT_DECK_FILTERS,
                    })
                  }
                >
                  Clear Filters
                </GameButton>
              </GamePanel>
            )}

          {/* Card catalog */}

          {!query.isLoading &&
            !query.isError &&
            filteredCards.length > 0 && (
              <div
                className={[
                  "catalog-grid",
                  "ff-forge-catalog",
                  `ff-catalog-${catalogDensity}`,
                ].join(" ")}
              >
                {filteredCards.map((card) => {
                  const quantity =
                    quantities.get(card.id) ?? 0;

                  const inDeck = quantity > 0;

                  return (
                    <div
                      className={[
                        "catalog-card",
                        "ff-forge-card",
                        `ff-forge-card-${card.element}`,
                        inDeck
                          ? "catalog-card-added"
                          : "",
                      ].join(" ")}
                      key={card.id}
                    >
                      <div className="ff-forge-card-display">
                        <Card card={card} />

                        {inDeck && (
                          <span className="ff-card-quantity">
                            {quantity}/2
                          </span>
                        )}
                      </div>

                      <div className="ff-forge-card-actions">
                        <GameButton
                          size="small"
                          className="ff-card-remove"
                          aria-label={`Remove ${card.name}`}
                          onClick={() =>
                            removeDeckCard(card.id)
                          }
                          disabled={quantity === 0}
                        >
                          <Minus size={15} />
                        </GameButton>

                        <GameButton
                          size="small"
                          fullWidth
                          variant={
                            inDeck
                              ? "primary"
                              : "secondary"
                          }
                          onClick={() =>
                            addDeckCard(card.id)
                          }
                          disabled={
                            quantity >= 2 ||
                            deckIds.length >= DECK_SIZE
                          }
                          aria-label={`Add ${card.name}`}
                        >
                          {quantity >= 2 ? (
                            <Check size={14} />
                          ) : (
                            <Plus size={14} />
                          )}

                          {quantity >= 2
                            ? "Max"
                            : "Add"}
                        </GameButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </section>

        {/* Deck summary sidebar */}

        <aside className="deck-sidebar ff-forge-sidebar">
          <GamePanel
            title={`${playerLabel(
              deckPlayer,
              playerNames[deckPlayer],
            )}'s Deck`}
            className="ff-forge-summary"
          >
            <NameField
              label="Deck name"
              value={customName}
              placeholder={deckName(deckIds)}
              maxLength={DECK_NAME_MAX}
              onChange={(name) =>
                setDeckName(name)
              }
            />

            {/* Deck completion */}

            <div className="ff-forge-count">
              <strong>{deckIds.length}</strong>

              <span>/ {DECK_SIZE} Cards</span>
            </div>

            <div
              className="ff-forge-progress"
              role="progressbar"
              aria-label="Deck completion"
              aria-valuemin={0}
              aria-valuemax={DECK_SIZE}
              aria-valuenow={Math.min(
                deckIds.length,
                DECK_SIZE,
              )}
            >
              <div
                className={
                  deckReady
                    ? "ff-forge-progress-fill complete"
                    : "ff-forge-progress-fill"
                }
                style={{
                  width: `${completion}%`,
                }}
              />
            </div>

            {/* Element distribution */}

            <div className="ff-forge-elements">
              {(
                [
                  "fire",
                  "water",
                  "wind",
                  "earth",
                ] as const
              ).map((element) => (
                <div
                  className={`ff-forge-element ff-filter-element-${element}`}
                  key={element}
                >
                  <span>
                    {ELEMENT_LABELS[element]}
                  </span>

                  <strong>
                    {elementCounts[element] ?? 0}
                  </strong>
                </div>
              ))}
            </div>

            {/* Selected cards */}

            <div className="ff-forge-deck-list">
              {deckIds.length > 0 ? (
                Array.from(
                  quantities.entries(),
                ).map(([id, quantity]) => {
                  const card = cardById.get(id);

                  if (!card) return null;

                  return (
                    <div
                      className="ff-forge-list-item"
                      key={id}
                    >
                      <span
                        className={`ff-forge-list-dot ff-filter-element-${card.element}`}
                      />

                      <span className="ff-forge-list-name">
                        {card.name}
                      </span>

                      <span className="ff-forge-list-quantity">
                        ×{quantity}
                      </span>

                      <button
                        type="button"
                        className="ff-forge-list-remove"
                        onClick={() =>
                          removeDeckCard(id)
                        }
                        aria-label={`Remove ${card.name} from deck`}
                      >
                        <Minus size={14} />
                      </button>
                    </div>
                  );
                })
              ) : (
                <p className="ff-forge-list-empty">
                  Your deck is empty.
                </p>
              )}
            </div>

            {/* Deck validation */}

            <p
              className={[
                "ff-forge-requirement",
                deckReady ? "complete" : "",
              ].join(" ")}
              role="status"
            >
              {deckReady ? (
                <>
                  <Check size={15} />
                  Deck Ready
                </>
              ) : (
                <>
                  Add{" "}
                  {Math.max(
                    DECK_SIZE - deckIds.length,
                    0,
                  )}{" "}
                  more{" "}
                  {DECK_SIZE - deckIds.length === 1
                    ? "card"
                    : "cards"}
                </>
              )}
            </p>

            {/* Deck actions */}

            <div className="ff-forge-summary-actions">
              <GameButton
                variant="primary"
                fullWidth
                onClick={onStart}
                disabled={!deckReady}
              >
                Continue to Local Match
              </GameButton>

              {!confirmClear ? (
                <GameButton
                  size="small"
                  variant="danger"
                  fullWidth
                  onClick={() =>
                    setConfirmClear(true)
                  }
                  disabled={deckIds.length === 0}
                >
                  <RotateCcw size={14} />
                  Clear Deck
                </GameButton>
              ) : (
                <div className="ff-forge-clear-confirm">
                  <p>
                    Clear all cards from this deck?
                  </p>

                  <GameButton
                    variant="danger"
                    size="small"
                    fullWidth
                    onClick={() => {
                      clearDeck();
                      setConfirmClear(false);
                    }}
                  >
                    Confirm Clear
                  </GameButton>

                  <GameButton
                    size="small"
                    fullWidth
                    data-audio-sound="back"
                    onClick={() =>
                      setConfirmClear(false)
                    }
                  >
                    Cancel
                  </GameButton>
                </div>
              )}
            </div>
          </GamePanel>
        </aside>
      </div>
    </main>
  );
}