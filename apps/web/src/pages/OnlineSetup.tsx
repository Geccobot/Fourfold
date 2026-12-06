import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  LogIn,
  Radio,
  Hammer,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import { GameButton } from "../components/ui/GameButton";
import { GamePanel } from "../components/ui/GamePanel";

import {
  DeckChoice,
  STARTER_OPTIONS,
  type DeckOption,
} from "../components/deck/DeckChoice";

import { getPlayerLabel } from "../components/game/TurnIndicator";
import { DECK_SIZE } from "../data/cards";

import {
  deckName,
  PLAYER_NAME_MAX,
} from "../lib/decks";

import { NameField } from "../components/ui/NameField";
import { useGameStore } from "../stores/gameStore";
import { FourfoldAtmosphere } from "./TitleScreen";

import "./TitleScreen.css";
import "./SetupPolish.css";

interface OnlineSetupProps {
  onBack: () => void;
  onDecks: () => void;
  initialCode?: string;
}

export function OnlineSetup({
  onBack,
  onDecks,
  initialCode = "",
}: OnlineSetupProps) {
  const online = useGameStore((state) => state.online);
  const decks = useGameStore((state) => state.decks);
  const loading = useGameStore((state) => state.loading);
  const message = useGameStore((state) => state.message);

  const hostOnlineGame = useGameStore(
    (state) => state.hostOnlineGame,
  );

  const joinOnlineGame = useGameStore(
    (state) => state.joinOnlineGame,
  );

  const leaveOnline = useGameStore(
    (state) => state.leaveOnline,
  );

  const deckNames = useGameStore(
    (state) => state.deckNames,
  );

  const onlineName = useGameStore(
    (state) => state.onlineName,
  );

  const setOnlineName = useGameStore(
    (state) => state.setOnlineName,
  );

  const reduceMotion = useReducedMotion();

  const options = useMemo<DeckOption[]>(
    () => [
      {
        key: "saved-player1",
        name: deckName(
          decks.player1,
          deckNames.player1,
        ),
        detail: "My deck · slot 1",
        cards: decks.player1,
      },
      {
        key: "saved-player2",
        name: deckName(
          decks.player2,
          deckNames.player2,
        ),
        detail: "My deck · slot 2",
        cards: decks.player2,
      },
      ...STARTER_OPTIONS,
    ],
    [decks, deckNames],
  );

  const firstLegal = options.find(
    (option) => option.cards.length === DECK_SIZE,
  );

  const [deck, setDeck] = useState<
    readonly string[]
  >(firstLegal?.cards ?? []);

  const [chosenDeckName, setChosenDeckName] =
    useState(firstLegal?.name ?? "");

  const [code, setCode] = useState(initialCode);

  const [copied, setCopied] = useState<
    "code" | "link" | null
  >(null);

  const [copyError, setCopyError] = useState(false);

  const deckReady = deck.length === DECK_SIZE;

  useEffect(() => {
    setCode((current) => current || initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (!copied) return;

    const timer = window.setTimeout(
      () => setCopied(null),
      2000,
    );

    return () => window.clearTimeout(timer);
  }, [copied]);

  const copyText = async (
    value: string,
    type: "code" | "link",
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyError(false);
      setCopied(type);
    } catch {
      setCopyError(true);
    }
  };

  if (online?.status === "waiting") {
    const link =
      `${window.location.origin}/?join=${online.code}`;

    return (
      <main className="ff-setup-screen">
        <FourfoldAtmosphere />

        <div className="ff-setup-shell">
          <header className="ff-setup-header">
            <GameButton
              size="small"
              variant="danger"
              data-audio-sound="back"
              onClick={() => {
                leaveOnline();
                onBack();
              }}
            >
              <ArrowLeft size={15} />
              Cancel Game
            </GameButton>

            <span className="ff-setup-status online">
              <span />
              Online
            </span>
          </header>

          <motion.div
            className="ff-waiting-wrapper"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, scale: 0.97 }
            }
            animate={{
              opacity: 1,
              scale: 1,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.5,
            }}
          >
            <GamePanel className="ff-waiting-panel">
              <div className="ff-waiting-emblem">
                <div className="ff-waiting-ring" />
                <div className="ff-waiting-diamond" />
                <Radio size={25} />
              </div>

              <p
                className="ff-setup-eyebrow"
                role="status"
              >
                Waiting for an opponent
              </p>

              <h1>Share this code</h1>

              <div className="ff-setup-divider" />

              <span className="ff-code-label">
                Match Code
              </span>

              <div
                className="ff-match-code"
                aria-label={`Game code ${online.code
                  .split("")
                  .join(" ")}`}
              >
                {online.code}
              </div>

              <div className="ff-copy-actions">
                <GameButton
                  size="small"
                  onClick={() =>
                    copyText(online.code, "code")
                  }
                >
                  {copied === "code" ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}

                  {copied === "code"
                    ? "Copied"
                    : "Copy Code"}
                </GameButton>

                <GameButton
                  size="small"
                  onClick={() =>
                    copyText(link, "link")
                  }
                >
                  {copied === "link" ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}

                  {copied === "link"
                    ? "Copied"
                    : "Copy Link"}
                </GameButton>
              </div>

              <div className="ff-share-link">
                <code>{link}</code>
              </div>

              {copyError && (
                <p
                  className="ff-setup-message"
                  role="status"
                >
                  Unable to copy automatically.
                  Select and copy the code or link.
                </p>
              )}

              <p className="ff-waiting-note">
                You are {getPlayerLabel(online.player)}.
                The match starts when your opponent joins.
              </p>

              {message && (
                <p
                  className="ff-setup-message"
                  role="status"
                >
                  {message}
                </p>
              )}
            </GamePanel>
          </motion.div>
        </div>
      </main>
    );
  }

  return (
    <main className="ff-setup-screen">
      <FourfoldAtmosphere />

      <div className="ff-setup-shell">
        <header className="ff-setup-header">
          <GameButton
            size="small"
            onClick={onBack}
            data-audio-sound="back"
          >
            <ArrowLeft size={15} />
            Return
          </GameButton>

          <span className="ff-setup-status online">
            <span />
            Online
          </span>
        </header>

        <motion.div
          className="ff-setup-heading"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, y: 12 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.45,
          }}
        >
          <p className="ff-setup-eyebrow">
            <Globe size={15} />
            Online Match
          </p>

          <h1>Play across devices</h1>

          <div className="ff-setup-divider" />
        </motion.div>

        <motion.div
          className="ff-online-deck"
          initial={
            reduceMotion
              ? false
              : { opacity: 0, y: 18 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reduceMotion ? 0 : 0.4,
            delay: reduceMotion ? 0 : 0.12,
          }}
        >
          <GamePanel title="Your Deck">
            <div className="ff-setup-fields">
              <NameField
                label="Your name"
                value={onlineName}
                placeholder="Shown to your opponent"
                maxLength={PLAYER_NAME_MAX}
                onChange={setOnlineName}
              />

              <div className="ff-deck-summary">
                <strong>
                  {chosenDeckName || "Select a deck"}
                </strong>

                <span
                  className={
                    deckReady
                      ? "ff-deck-count complete"
                      : "ff-deck-count"
                  }
                >
                  {deck.length}/{DECK_SIZE} cards
                </span>
              </div>

              <div
                className="ff-deck-progress"
                role="progressbar"
                aria-label="Deck completion"
                aria-valuemin={0}
                aria-valuemax={DECK_SIZE}
                aria-valuenow={Math.min(
                  deck.length,
                  DECK_SIZE,
                )}
              >
                <div
                  className={
                    deckReady
                      ? "ff-deck-progress-fill complete"
                      : "ff-deck-progress-fill"
                  }
                  style={{
                    width: `${Math.min(
                      100,
                      (deck.length / DECK_SIZE) * 100,
                    )}%`,
                  }}
                />
              </div>

              <DeckChoice
                label="Your deck"
                options={options}
                selected={deck}
                onSelect={(option) => {
                  setDeck(option.cards);
                  setChosenDeckName(option.name);
                }}
              />

              <GameButton
                size="small"
                onClick={onDecks}
              >
                <Hammer size={15} />
                Edit My Decks
              </GameButton>
            </div>
          </GamePanel>
        </motion.div>

        <div className="ff-setup-columns">
          <motion.div
            className="ff-setup-player-wrapper"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 18 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
              delay: reduceMotion ? 0 : 0.24,
            }}
          >
            <GamePanel
              title="Host"
              className="ff-online-action-panel"
            >
              <div className="ff-online-action-content">
                <div className="ff-online-action-icon">
                  <Radio size={26} />
                </div>

                <p className="ff-online-description">
                  Create a game and share its code
                  with your opponent.
                </p>

                <GameButton
                  variant="primary"
                  fullWidth
                  onClick={() =>
                    hostOnlineGame(
                      deck,
                      chosenDeckName,
                    )
                  }
                  disabled={!deckReady || loading}
                >
                  {loading ? (
                    <span className="ff-loading-spinner" />
                  ) : (
                    <Radio size={16} />
                  )}

                  Host a Game
                </GameButton>
              </div>
            </GamePanel>
          </motion.div>

          <motion.div
            className="ff-setup-player-wrapper"
            initial={
              reduceMotion
                ? false
                : { opacity: 0, y: 18 }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
              delay: reduceMotion ? 0 : 0.36,
            }}
          >
            <GamePanel
              title="Join"
              className="ff-online-action-panel"
            >
              <form
                className="ff-online-action-content"
                onSubmit={(event) => {
                  event.preventDefault();

                  if (
                    !deckReady ||
                    loading ||
                    code.trim().length === 0
                  ) {
                    return;
                  }

                  joinOnlineGame(
                    code,
                    deck,
                    chosenDeckName,
                  );
                }}
              >
                <label className="ff-code-field">
                  <span>Game Code</span>

                  <input
                    value={code}
                    onChange={(event) =>
                      setCode(
                        event.target.value.toUpperCase(),
                      )
                    }
                    placeholder="ABC123"
                    maxLength={6}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                </label>

                <GameButton
                  type="submit"
                  fullWidth
                  disabled={
                    !deckReady ||
                    loading ||
                    code.trim().length === 0
                  }
                >
                  <LogIn size={16} />
                  Join Game
                </GameButton>
              </form>
            </GamePanel>
          </motion.div>
        </div>

        {message && (
          <p
            className="ff-setup-message"
            role="status"
          >
            {message}
          </p>
        )}
      </div>
    </main>
  );
}