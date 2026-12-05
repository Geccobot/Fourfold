import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Copy, Globe, LogIn, Radio } from "lucide-react";
import { Button } from "../components/ui/button";
import { DeckChoice, STARTER_OPTIONS, type DeckOption } from "../components/deck/DeckChoice";
import { getPlayerLabel } from "../components/game/TurnIndicator";
import { DECK_SIZE } from "../data/cards";
import { deckName, PLAYER_NAME_MAX } from "../lib/decks";
import { NameField } from "../components/ui/NameField";
import { useGameStore } from "../stores/gameStore";

interface OnlineSetupProps {
  onBack: () => void;
  onDecks: () => void;
  /** A join code from the page link (?join=CODE), to prefill the form. */
  initialCode?: string;
}

/** Two-device match: host and share a code, or join with one. Then wait for the opponent. */
export function OnlineSetup({ onBack, onDecks, initialCode = "" }: OnlineSetupProps) {
  const online = useGameStore((state) => state.online);
  const decks = useGameStore((state) => state.decks);
  const loading = useGameStore((state) => state.loading);
  const message = useGameStore((state) => state.message);
  const hostOnlineGame = useGameStore((state) => state.hostOnlineGame);
  const joinOnlineGame = useGameStore((state) => state.joinOnlineGame);
  const leaveOnline = useGameStore((state) => state.leaveOnline);
  const deckNames = useGameStore((state) => state.deckNames);
  const onlineName = useGameStore((state) => state.onlineName);
  const setOnlineName = useGameStore((state) => state.setOnlineName);

  const options = useMemo<DeckOption[]>(
    () => [
      { key: "saved-player1", name: deckName(decks.player1, deckNames.player1), detail: "My deck · slot 1", cards: decks.player1 },
      { key: "saved-player2", name: deckName(decks.player2, deckNames.player2), detail: "My deck · slot 2", cards: decks.player2 },
      ...STARTER_OPTIONS,
    ],
    [decks, deckNames],
  );

  const firstLegal = options.find((option) => option.cards.length === DECK_SIZE);
  const [deck, setDeck] = useState<readonly string[]>(firstLegal?.cards ?? []);
  // The chosen option's name, sent to the opponent with the deck.
  const [chosenDeckName, setChosenDeckName] = useState(firstLegal?.name ?? "");
  const [code, setCode] = useState(initialCode);
  const [copied, setCopied] = useState(false);
  const deckReady = deck.length === DECK_SIZE;

  useEffect(() => setCode((current) => current || initialCode), [initialCode]);

  if (online?.status === "waiting") {
    const link = `${window.location.origin}/?join=${online.code}`;
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      } catch {
        // Clipboard needs https or localhost; the link is on screen to copy by hand.
      }
    };

    return (
      <main className="setup-screen">
        <header className="site-header">
          <Button variant="ghost" onClick={() => { leaveOnline(); onBack(); }}><ArrowLeft size={16} /> Cancel game</Button>
          <span className="save-label"><span /> ONLINE</span>
        </header>
        <section className="waiting-room" aria-live="polite">
          <p className="eyebrow"><Radio size={14} /> WAITING FOR AN OPPONENT</p>
          <h1>Share this <em>code</em></h1>
          <div className="join-code" aria-label={`Game code ${online.code.split("").join(" ")}`}>{online.code}</div>
          <p>Your opponent chooses <strong>Online game → Join</strong> on their device and enters the code, or opens this link:</p>
          <div className="join-link">
            <code>{link}</code>
            <Button variant="secondary" onClick={copy}><Copy size={14} /> {copied ? "Copied" : "Copy link"}</Button>
          </div>
          <p className="setup-note">You are {getPlayerLabel(online.player)}. The match starts as soon as they join.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="setup-screen">
      <header className="site-header">
        <Button variant="ghost" onClick={onBack}><ArrowLeft size={16} /> Return</Button>
        <span className="save-label"><span /> ONLINE</span>
      </header>

      <div className="page-heading">
        <p className="eyebrow"><Globe size={14} /> ONLINE MATCH</p>
        <h1>Play across <em>devices</em></h1>
        <p>Each player uses their own device and only sees their own hand. Pick your deck, then host a game or join one.</p>
      </div>

      <section className="setup-section">
        <NameField
          label="Your name"
          value={onlineName}
          placeholder="Shown to your opponent"
          maxLength={PLAYER_NAME_MAX}
          onChange={setOnlineName}
        />
        <p className="eyebrow">YOUR DECK</p>
        <DeckChoice
          label="Your deck"
          options={options}
          selected={deck}
          onSelect={(option) => {
            setDeck(option.cards);
            setChosenDeckName(option.name);
          }}
        />
        <Button variant="ghost" onClick={onDecks}>Edit my decks in the deck forge</Button>
      </section>

      <div className="setup-columns">
        <section className="setup-player">
          <p className="eyebrow">HOST</p>
          <p>Create a game and share its code with your opponent.</p>
          <Button onClick={() => hostOnlineGame(deck, chosenDeckName)} disabled={!deckReady || loading}>
            <Radio size={15} /> Host a game
          </Button>
        </section>

        <form
          className="setup-player"
          onSubmit={(event) => {
            event.preventDefault();
            joinOnlineGame(code, deck, chosenDeckName);
          }}
        >
          <p className="eyebrow">JOIN</p>
          <label className="code-field">
            <span>Game code</span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={6}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </label>
          <Button type="submit" disabled={!deckReady || loading || code.trim().length === 0}>
            <LogIn size={15} /> Join game
          </Button>
        </form>
      </div>

      {message && <p className="setup-message" role="status">{message}</p>}
    </main>
  );
}
