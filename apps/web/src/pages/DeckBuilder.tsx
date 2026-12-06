import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Plus, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/cards/Card";
import { DECK_SIZE, ELEMENT_LABELS } from "../data/cards";
import { DeckChoice, STARTER_OPTIONS } from "../components/deck/DeckChoice";
import { NameField } from "../components/ui/NameField";
import { DECK_NAME_MAX, deckName, playerLabel } from "../lib/decks";
import { fetchCardCatalog } from "../services/api";
import { useGameStore } from "../stores/gameStore";

interface DeckBuilderProps {
  onBack: () => void;
  onStart: () => void;
}

export function DeckBuilder({ onBack, onStart }: DeckBuilderProps) {
  const deckPlayer = useGameStore((state) => state.deckPlayer);
  const setDeckPlayer = useGameStore((state) => state.setDeckPlayer);
  const deckIds = useGameStore((state) => state.decks[state.deckPlayer]);
  const addDeckCard = useGameStore((state) => state.addDeckCard);
  const removeDeckCard = useGameStore((state) => state.removeDeckCard);
  const loadDeck = useGameStore((state) => state.loadDeck);
  const clearDeck = useGameStore((state) => state.clearDeck);
  const playerNames = useGameStore((state) => state.playerNames);
  const customName = useGameStore((state) => state.deckNames[state.deckPlayer]);
  const setDeckName = useGameStore((state) => state.setDeckName);
  const deckReady = deckIds.length === DECK_SIZE;
  const query = useQuery({ queryKey: ["cards"], queryFn: fetchCardCatalog });
  const cards = query.data ?? [];
  const elementCounts = cards.reduce<Record<string, number>>((counts, card) => {
    const quantity = deckIds.filter((id) => id === card.id).length;
    counts[card.element] = (counts[card.element] ?? 0) + quantity;
    return counts;
  }, {});

  return (
    <main className="deck-screen">
      <header className="site-header">
        <Button variant="ghost" onClick={onBack}><ArrowLeft size={16} /> Return</Button>
        <a className="brand" href="#" aria-label="Fourfold home" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-name">FOURFOLD<small>THE ELEMENTAL CONFLICT</small></span>
        </a>
        <span className="save-label"><span /> SAVED LOCALLY</span>
      </header>

      <div className="deck-layout">
        <section className="deck-main">
          <div className="page-heading">
            <p className="eyebrow"><Sparkles size={14} /> PREPARE FOR THE CONFLICT</p>
            <h1>Deck <em>forge</em></h1>
            <p>Start from a prebuilt deck or forge your own: exactly {DECK_SIZE} cards, at most 2 copies of each. Each player has their own deck; online, you can bring either one.</p>
          </div>

          <div className="deck-tabs" role="tablist" aria-label="Whose deck to edit">
            {(["player1", "player2"] as const).map((player) => (
              <button
                type="button"
                role="tab"
                key={player}
                aria-selected={deckPlayer === player}
                className={`deck-tab ${player}${deckPlayer === player ? " is-active" : ""}`}
                onClick={() => setDeckPlayer(player)}
              >
                <span className={`player-dot ${player}`} /> {playerLabel(player, playerNames[player])}'s deck
              </button>
            ))}
          </div>

          <section className="starter-decks" aria-label="Prebuilt decks">
            <p className="eyebrow">PREBUILT DECKS</p>
            <DeckChoice
              label="Prebuilt decks"
              options={STARTER_OPTIONS}
              selected={deckIds}
              onSelect={(option) => loadDeck(option.cards)}
            />
          </section>
          {query.isLoading && <p className="query-message">Gathering the card catalog…</p>}
          {query.isError && <p className="query-error" role="alert">{query.error.message}</p>}
          {!query.isLoading && !query.isError && (
            <div className="catalog-grid">
              {cards.map((card) => {
                const quantity = deckIds.filter((id) => id === card.id).length;
                const inDeck = quantity > 0;

                return (
                  <div
                    className={`catalog-card${inDeck ? " catalog-card-added" : ""}`}
                    key={card.id}
                  >
                    <Card card={card} />

                    <div className="card-actions">
                      <button
                        className="add-card"
                        onClick={() => removeDeckCard(card.id)}
                        disabled={quantity === 0}
                      >
                        − Remove
                      </button>

                      <button
                        className={`add-card ${inDeck ? "added" : ""}`}
                        onClick={() => addDeckCard(card.id)}
                        disabled={quantity >= 2 || deckIds.length >= DECK_SIZE}
                      >
                        {inDeck ? <Check size={15} /> : <Plus size={15} />}
                        {inDeck ? `In deck (${quantity})` : "Add"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="deck-sidebar">
          <div className="deck-summary">
            <p className="eyebrow">{playerLabel(deckPlayer, playerNames[deckPlayer]).toUpperCase()}'S DECK</p>
            <NameField
              label="Deck name"
              value={customName}
              placeholder={deckName(deckIds)}
              maxLength={DECK_NAME_MAX}
              onChange={(name) => setDeckName(name)}
            />
            <div className="deck-count">
              {deckIds.length}<span> / {DECK_SIZE} CARDS</span>
            </div>
            <div className="deck-elements">
              {(["fire", "water", "wind", "earth"] as const).map((element) => (
                <div className={`element-count element-${element}`} key={element}>
                  <span>{ELEMENT_LABELS[element]}</span><strong>{elementCounts[element] ?? 0}</strong>
                </div>
              ))}
            </div>
            <div className="deck-card-list">
              {deckIds.length ? deckIds.map((id, index) => {
                const card = cards.find((item) => item.id === id);
                return card ? (
                  <div className="deck-list-item" key={`${id}-${index}`}>
                    <span className={`player-dot element-${card.element}`} />
                    <span>{card.name}</span><b>{card.baseScore}</b>
                    <button onClick={() => removeDeckCard(id)} aria-label={`Remove ${card.name} from deck`}>×</button>
                  </div>
                ) : null;
              }) : <p className="deck-empty">Add creatures from the catalog to get started.</p>}
            </div>
            {!deckReady && (
              <p className="deck-requirement">
                Add {Math.max(DECK_SIZE - deckIds.length, 0)} more {DECK_SIZE - deckIds.length === 1 ? "card" : "cards"} to begin.
              </p>
            )}
            <Button className="launch-button" onClick={onStart} disabled={!deckReady}>
              Continue to local match <span>→</span>
            </Button>
            <button className="reset-deck" onClick={clearDeck} disabled={deckIds.length === 0}>
              <RotateCcw size={13} /> Clear deck
            </button>
            <p className="local-note">Deck changes are saved in this browser. Backend deck sync can be connected when the API is ready.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
