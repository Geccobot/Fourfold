import { useMemo } from "react";
import { ArrowLeft, CircleHelp, Crosshair, Home, RotateCcw, Swords, Trophy, WifiOff } from "lucide-react";
import { useTutorialStore } from "../components/tutorial/tutorialStore";
import { Battlefield } from "../components/battlefield/Battlefield";
import { PlayerHand } from "../components/hand/PlayerHand";
import { TurnIndicator } from "../components/game/TurnIndicator";
import { Button } from "../components/ui/button";
import { useGameStore } from "../stores/gameStore";
import { getCurrentActor } from "@fourfold/game-engine";
import { getCandidates } from "../lib/targeting";
import { RoundIndicator } from "../components/game/RoundIndicator";
import { RoundSummary } from "../components/game/RoundSummary";
import { DecisionPanel } from "../components/game/DecisionPanel";
import { TurnEvents } from "../components/game/TurnEvents";
import { playerLabel } from "../lib/decks";

interface GameScreenProps {
  onBack: () => void;
  onDecks: () => void;
}

export function GameScreen({ onBack, onDecks }: GameScreenProps) {
  const game = useGameStore((state) => state.game);
  const hands = useGameStore((state) => state.hands);
  const selectedCardId = useGameStore((state) => state.selectedCardId);
  const message = useGameStore((state) => state.message);
  const selectCard = useGameStore((state) => state.selectCard);
  const playSelectedCard = useGameStore((state) => state.playSelectedCard);
  const roundSummary = useGameStore((state) => state.roundSummary);
  const dismissRoundSummary = useGameStore((state) => state.dismissRoundSummary);
  const submitDeckOrder = useGameStore((state) => state.submitDeckOrder);
  const cardCatalog = useGameStore((state) => state.cardCatalog);
  const loading = useGameStore((state) => state.loading);
  const pendingPlay = useGameStore((state) => state.pendingPlay);
  const chooseTarget = useGameStore((state) => state.chooseTarget);
  const skipTarget = useGameStore((state) => state.skipTarget);
  const cancelTargeting = useGameStore((state) => state.cancelTargeting);
  const pass = useGameStore((state) => state.pass);
  const startGame = useGameStore((state) => state.startGame);
  const mode = useGameStore((state) => state.mode);
  const online = useGameStore((state) => state.online);
  const leaveOnline = useGameStore((state) => state.leaveOnline);
  const openTutorial = useTutorialStore((state) => state.openTutorial);
  const refreshMatch = useGameStore((state) => state.refreshMatch);
  const cardText = useMemo(
    () =>
      new Map(
        cardCatalog
          .filter((card) => card.description)
          .map((card) => [card.id, card.description as string]),
      ),
    [cardCatalog],
  );

  if (!game) return null;

  // Online, this device is one seat: the board is drawn from its side and it
  // only acts in its own windows. Locally both players share the screen.
  // The server decides the seat from this tab's secret token; trust it first.
  const viewer = mode === "online" && online ? (game.viewer ?? online.player) : null;
  const homePlayer = viewer ?? "player1";
  const awayPlayer = homePlayer === "player1" ? "player2" : "player1";
  const exitMatch = () => {
    leaveOnline();
    onBack();
  };

  // The names the players chose (sent by the server), e.g. "Ana" and "Ben".
  const names = {
    player1: playerLabel("player1", game.players?.player1.name),
    player2: playerLabel("player2", game.players?.player2.name),
  };
  const deckNames = {
    player1: game.players?.player1.deckName ?? "",
    player2: game.players?.player2.deckName ?? "",
  };
  const withDeck = (player: "player1" | "player2", name: string) =>
    deckNames[player] ? `${name} · ${deckNames[player]}` : name;

  if (game.status === "finished") {
    const youWon = viewer !== null && game.winner === viewer;
    const youLost = viewer !== null && game.winner !== null && game.winner !== viewer;

    return (
      <main className="game-screen">
        <section className={`match-result${youLost ? " is-defeat" : ""}`}>
          <p className="eyebrow"><Trophy size={14} /> MATCH COMPLETE</p>
          <h1>
            {youWon
              ? "Victory!"
              : youLost
                ? "Defeat"
                : game.winner
                  ? `${names[game.winner]} wins!`
                  : "Match drawn"}
          </h1>
          {youLost && game.endReason !== "forfeit" && (
            <p className="match-result-note">{names[game.winner!]} wins the match.</p>
          )}
          {game.endReason === "forfeit" && game.winner && (
            <p className="match-result-note">
              {viewer === game.winner
                ? `${names[game.winner === "player1" ? "player2" : "player1"]} left the match, so you win.`
                : `${names[game.winner === "player1" ? "player2" : "player1"]} left the match.`}
            </p>
          )}

          <div className="match-result-score">
            {(["player1", "player2"] as const).map((player) => (
              <div className={game.winner === player ? "is-winner" : ""} key={player}>
                <strong>{game.roundWins[player]}</strong>
                <span>{names[player]}{viewer === player ? " (you)" : ""}</span>
                {deckNames[player] && <small>{deckNames[player]}</small>}
              </div>
            ))}
          </div>

          {game.completedRounds.length > 0 && (
            <RoundSummary
              round={game.completedRounds[game.completedRounds.length - 1]}
              roundWins={game.roundWins}
              names={names}
              matchOver
            />
          )}

          <div className="match-result-actions">
            {!viewer && (
              <Button onClick={startGame}>
                <RotateCcw size={16} /> Play again
              </Button>
            )}
            <Button variant={viewer ? "default" : "ghost"} onClick={exitMatch}>
              <Home size={16} /> Back to home
            </Button>
          </div>
        </section>
      </main>
    );
  }
  const currentActor = getCurrentActor(game);
  const actor = viewer ? (currentActor === viewer ? viewer : null) : currentActor;

  // While a card is waiting for its targets, the board highlights what can be picked.
  const targetSlot = pendingPlay ? pendingPlay.slots[pendingPlay.index] : null;
  const targeting =
    pendingPlay && targetSlot && actor
      ? {
          kind: targetSlot.kind,
          validIds: new Set(
            getCandidates(targetSlot, { game, player: actor, chosen: pendingPlay.targets }),
          ),
        }
      : null;

  return (
    <main className="game-screen">
      <header className="site-header game-header">
        <Button variant="ghost" onClick={viewer ? exitMatch : onBack}><ArrowLeft size={16} /> {viewer ? "Leave match" : "Exit match"}</Button>
        <a className="brand" href="#" aria-label="Fourfold home" onClick={(event) => { event.preventDefault(); if (viewer) exitMatch(); else onBack(); }}>
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-name">FOURFOLD<small>THE ELEMENTAL CONFLICT</small></span>
        </a>
        <div className="header-actions">
          <Button variant="ghost" onClick={openTutorial}><CircleHelp size={15} /> How to play</Button>
          {!viewer && (
            <>
              <Button variant="ghost" onClick={onDecks}>Deck forge</Button>
              <Button variant="secondary" onClick={startGame}><RotateCcw size={15} /> New match</Button>
            </>
          )}
        </div>
      </header>

      <div className="match-title">
        <p className="eyebrow">
          <Swords size={14} />{" "}
          {viewer && online
            ? `ONLINE MATCH · YOU ARE ${viewer === "player1" ? "PLAYER ONE" : "PLAYER TWO"} · CODE ${online.code}`
            : "LOCAL MATCH"}
        </p>
        <h1>Claim the <em>lanes</em></h1>
      </div>

      {viewer && game.presence && !game.presence[awayPlayer].connected && (
        <div className="opponent-away" role="status">
          <WifiOff size={16} aria-hidden="true" />
          <span>
            <strong>{names[awayPlayer]} seems to have disconnected.</strong> The match is
            saved: they can rejoin by reopening the game on their device. You can wait,
            or leave (you won't get the win if you leave).
          </span>
        </div>
      )}

      <PlayerHand
        player={awayPlayer}
        hand={hands[awayPlayer]}
        count={viewer ? game.handCounts?.[awayPlayer] : undefined}
        label={withDeck(awayPlayer, viewer ? `${names[awayPlayer]} (opponent)` : names[awayPlayer])}
        active={actor === awayPlayer}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      <TurnIndicator
        game={game}
        onPass={pass}
        passDisabled={!!pendingPlay || loading}
        viewer={viewer}
        names={names}
        timer={game.turnTimer}
        onTimeUp={refreshMatch}
      />

      <RoundIndicator game={game} names={names} />

      <TurnEvents events={game.lastTurnEvents ?? []} names={names} />
      {game.pendingDecision && (!viewer || game.pendingDecision.player === viewer) && (
        <DecisionPanel
          key={game.pendingDecision.id}
          decision={game.pendingDecision}
          catalog={cardCatalog}
          busy={loading}
          onSubmit={submitDeckOrder}
          playerName={names[game.pendingDecision.player]}
        />
      )}

      {pendingPlay && targetSlot && (
        <section className="targeting-banner" role="status" aria-live="polite">
          <div>
            <p className="eyebrow">
              <Crosshair size={14} /> CHOOSE A TARGET
              {pendingPlay.slots.length > 1 ? ` · ${pendingPlay.index + 1} OF ${pendingPlay.slots.length}` : ""}
            </p>
            <strong>{pendingPlay.cardName}: {targetSlot.prompt}</strong>
          </div>
          <div className="targeting-actions">
            {targetSlot.optional && (
              <Button variant="secondary" onClick={skipTarget} disabled={loading}>Skip</Button>
            )}
            <Button variant="ghost" onClick={cancelTargeting}>Cancel</Button>
          </div>
        </section>
      )}

      <Battlefield
        game={game}
        actor={actor}
        selectedCardId={selectedCardId}
        onPlace={playSelectedCard}
        targeting={targeting}
        onTarget={chooseTarget}
        cardText={cardText}
        homePlayer={homePlayer}
        names={names}
      />

      <PlayerHand
        player={homePlayer}
        hand={hands[homePlayer]}
        label={withDeck(homePlayer, viewer ? `${names[homePlayer]} (you)` : names[homePlayer])}
        active={actor === homePlayer}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      {roundSummary && (
        <RoundSummary
          round={roundSummary}
          roundWins={game.roundWins}
          names={names}
          onContinue={dismissRoundSummary}
        />
      )}

      <div className={`game-message${message ? " has-message" : ""}`} aria-live="polite">
        {message ?? <><span className="message-dot" /> Select a card, then choose one of your modules to commit it face down.</>}
      </div>
    </main>
  );
}
