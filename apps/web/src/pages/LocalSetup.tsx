import { ArrowLeft, Hammer, Swords } from "lucide-react";
import type { PlayerId } from "@fourfold/game-engine/types";
import { Button } from "../components/ui/button";
import { DeckChoice, STARTER_OPTIONS } from "../components/deck/DeckChoice";
import { getPlayerLabel } from "../components/game/TurnIndicator";
import { DECK_SIZE } from "../data/cards";
import { DECK_NAME_MAX, deckName, findStarterDeck, PLAYER_NAME_MAX, playerLabel } from "../lib/decks";
import { NameField } from "../components/ui/NameField";
import { useGameStore } from "../stores/gameStore";

interface LocalSetupProps {
  onBack: () => void;
  /** Open the deck forge on this player's deck. */
  onCustomize: (player: PlayerId) => void;
}

/** Same-device match: each player picks a prebuilt deck or their own custom deck. */
export function LocalSetup({ onBack, onCustomize }: LocalSetupProps) {
  const decks = useGameStore((state) => state.decks);
  const loadDeck = useGameStore((state) => state.loadDeck);
  const playerNames = useGameStore((state) => state.playerNames);
  const deckNames = useGameStore((state) => state.deckNames);
  const setPlayerName = useGameStore((state) => state.setPlayerName);
  const setDeckName = useGameStore((state) => state.setDeckName);
  const startGame = useGameStore((state) => state.startGame);
  const loading = useGameStore((state) => state.loading);
  const message = useGameStore((state) => state.message);
  const ready = decks.player1.length === DECK_SIZE && decks.player2.length === DECK_SIZE;

  return (
    <main className="setup-screen">
      <header className="site-header">
        <Button variant="ghost" onClick={onBack}><ArrowLeft size={16} /> Return</Button>
        <span className="save-label"><span /> SAME DEVICE</span>
      </header>

      <div className="page-heading">
        <p className="eyebrow"><Swords size={14} /> LOCAL MATCH</p>
        <h1>Choose your <em>decks</em></h1>
        <p>Both players share this screen and take turns. Each picks a prebuilt deck or forges their own.</p>
      </div>

      <div className="setup-columns">
        {(["player1", "player2"] as const).map((player) => {
          const deck = decks[player];
          return (
            <section className={`setup-player ${player}`} key={player}>
              <p className="eyebrow"><span className={`player-dot ${player}`} /> {getPlayerLabel(player).toUpperCase()}</p>
              <NameField
                label="Name"
                value={playerNames[player]}
                placeholder={getPlayerLabel(player)}
                maxLength={PLAYER_NAME_MAX}
                onChange={(name) => setPlayerName(player, name)}
              />
              <strong className="setup-deck-name">
                {deckName(deck, deckNames[player])} <small>{deck.length}/{DECK_SIZE} cards</small>
              </strong>
              <NameField
                label="Deck name"
                value={deckNames[player]}
                placeholder={deckName(deck)}
                maxLength={DECK_NAME_MAX}
                onChange={(name) => setDeckName(name, player)}
              />
              <DeckChoice
                label={`${playerLabel(player, playerNames[player])}'s prebuilt decks`}
                options={STARTER_OPTIONS}
                selected={deck}
                onSelect={(option) => loadDeck(option.cards, player)}
              />
              <Button variant="ghost" onClick={() => onCustomize(player)}>
                <Hammer size={15} /> {findStarterDeck(deck) ? "Customize this deck" : "Edit custom deck"}
              </Button>
            </section>
          );
        })}
      </div>

      {message && <p className="setup-message" role="status">{message}</p>}

      <Button className="setup-start" onClick={startGame} disabled={!ready || loading}>
        {loading ? "Starting…" : "Start local match"} <span>→</span>
      </Button>
    </main>
  );
}
