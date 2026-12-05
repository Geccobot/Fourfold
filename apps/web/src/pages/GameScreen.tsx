import { useMemo } from "react";
import { ArrowLeft, Crosshair, RotateCcw, Swords } from "lucide-react";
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
  if (game.status === "finished") {
    return (
      <main className="game-screen">
        <section className="match-result">
          <p className="eyebrow">MATCH COMPLETE</p>
          <h1>
            {game.winner
              ? `${game.winner === "player1" ? "Player One" : "Player Two"} Wins!`
              : "Match Drawn"}
          </h1>
  
          <p>
            Final score: {game.roundWins.player1} – {game.roundWins.player2}
          </p>

          {game.completedRounds.length > 0 && (
            <RoundSummary
              round={game.completedRounds[game.completedRounds.length - 1]}
              roundWins={game.roundWins}
              matchOver
            />
          )}
  
          <Button onClick={startGame}>
            <RotateCcw size={16} /> Play Again
          </Button>
  
          <Button variant="ghost" onClick={onBack}>
            Back to Home
          </Button>
        </section>
      </main>
    );
  }
  const actor = getCurrentActor(game);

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
        <Button variant="ghost" onClick={onBack}><ArrowLeft size={16} /> Exit match</Button>
        <a className="brand" href="#" aria-label="Fourfold home" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-name">FOURFOLD<small>THE ELEMENTAL CONFLICT</small></span>
        </a>
        <div className="header-actions">
          <Button variant="ghost" onClick={onDecks}>Deck forge</Button>
          <Button variant="secondary" onClick={startGame}><RotateCcw size={15} /> New match</Button>
        </div>
      </header>

      <div className="match-title">
        <p className="eyebrow"><Swords size={14} /> LOCAL MATCH</p>
        <h1>Claim the <em>lanes</em></h1>
      </div>

      <PlayerHand
        player="player2"
        hand={hands.player2}
        active={actor === "player2"}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      <TurnIndicator
        game={game}
        onPass={pass}
        passDisabled={!!pendingPlay || loading}
      />

      <RoundIndicator game={game} />

      {game.lastTurnEvents?.length > 0 && (
  <div className="effect-log">
    <h3>Turn Effects</h3>

    {game.lastTurnEvents.map((event, index) => (
      <p key={`${event.turn}-${index}`}>
        {event.message}
      </p>
    ))}
  </div>
)}
      {game.pendingDecision && (
        <DecisionPanel
          key={game.pendingDecision.id}
          decision={game.pendingDecision}
          catalog={cardCatalog}
          busy={loading}
          onSubmit={submitDeckOrder}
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
      />

      <PlayerHand
        player="player1"
        hand={hands.player1}
        active={actor === "player1"}
        selectedCardId={selectedCardId}
        onSelect={selectCard}
      />

      {roundSummary && (
        <RoundSummary
          round={roundSummary}
          roundWins={game.roundWins}
          onContinue={dismissRoundSummary}
        />
      )}

      <div className={`game-message${message ? " has-message" : ""}`} aria-live="polite">
        {message ?? <><span className="message-dot" /> Select a card, then choose one of your modules to commit it face down.</>}
      </div>
    </main>
  );
}
