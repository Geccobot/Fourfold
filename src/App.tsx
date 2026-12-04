
import { useEffect, useState } from "react";

import {
  CARD_REGISTRY,
  getCardType,
} from "../Packages/game-engine/src/cards";

import {
  getLaneScores,
  getModuleScore,
  getRoundResult,
} from "../Packages/game-engine/src/engine";

import {
  isModuleProtected,
} from "../Packages/game-engine/src/effects";

import {
  DEFAULT_DECK_RULES,
} from "../Packages/game-engine/src/deck";

import {
  createMatch,
  getMatchActor,
  passMatchAction,
  playMatchCard,
  getPlayerCardCounts,
  TURNS_PER_ROUND,
  WINS_TO_FINISH,
} from "../Packages/game-engine/src/match";

import type {
  MatchState,
} from "../Packages/game-engine/src/match";

import type {
  CardType,
  Creature,
  EffectTargets,
  Element,
  GameState,
  PlayerId,
} from "../Packages/game-engine/src/types";

import "./App.css";
import { registerAlphaCards } from "../Packages/game-engine/src/registerAlpha";
import DeckBuilder from "./DeckBuilder";
import { defaultDecks, type Decks } from "./alphaDecks";
registerAlphaCards();

const PLAYER_NAMES: Record<PlayerId, string> = {
  player1: "Player 1",
  player2: "Player 2",
};

const DECK_SIZE = DEFAULT_DECK_RULES.deckSize;

type BoardCreature = {
  creature: Creature;
  moduleId: number;
  owner: PlayerId;
};

type BoardCard = {
  id: string;
  cardId?: string;
  name: string;
  element: Element;
  owner: PlayerId;
  moduleId: number;
  revealed: boolean;
  type: CardType;
  score?: number;
};

// =========================
// SANDBOX MATCH
// =========================

function createSandboxMatch(decks: Decks = defaultDecks()): MatchState {
  return createMatch({ decks, deckRules: DEFAULT_DECK_RULES });
}

// =========================
// BOARD HELPERS
// =========================

function isLocked(module: GameState["modules"][number], turn: number) {
  return module.lockedThroughTurn === "round" || (typeof module.lockedThroughTurn === "number" && turn <= module.lockedThroughTurn);
}

function getCreatures(
  game: GameState
): BoardCreature[] {
  return game.modules.flatMap((module) =>
    module.creatures.map((creature) => ({
      creature,
      moduleId: module.id,
      owner: creature.owner ?? module.owner,
    }))
  );
}

function getBoardCards(
  game: GameState
): BoardCard[] {
  const cards: BoardCard[] = [];

  for (const module of game.modules) {
    for (const creature of module.creatures) {
      cards.push({
        id: creature.id,
        cardId: creature.cardId,
        name: creature.name,
        element: creature.element,
        owner: creature.owner ?? module.owner,
        moduleId: module.id,
        revealed: creature.revealed,
        type: "creature",
        score:
          creature.currentScore ??
          creature.baseScore,
      });
    }

    for (const support of module.supports ?? []) {
      cards.push({
        id: support.id,
        cardId: support.cardId,
        name: support.name,
        element: support.element,
        owner: support.owner,
        moduleId: module.id,
        revealed: support.revealed,
        type: "support",
      });
    }
  }

  for (const spell of game.pendingSpells ?? []) {
    cards.push({
      id: spell.id,
      cardId: spell.cardId,
      name: spell.name,
      element: spell.element,
      owner: spell.owner,
      moduleId: spell.moduleId,
      revealed: spell.revealed,
      type: "spell",
    });
  }

  return cards;
}

function isCardVisible(
  card: BoardCard,
  actor: PlayerId | null
): boolean {
  return card.revealed || card.owner === actor;
}

function getVisibleCardName(
  card: BoardCard,
  actor: PlayerId | null
): string {
  if (isCardVisible(card, actor)) {
    return card.name;
  }

  return `Face-down ${card.type}`;
}

// =========================
// BOARD CARD TILE
// =========================

function BoardCardTile({
  card,
  actor,
}: {
  card: BoardCard;
  actor: PlayerId | null;
}) {
  const visible = isCardVisible(card, actor);

  const definition =
    visible && card.cardId
      ? CARD_REGISTRY[card.cardId]
      : undefined;

  return (
    <div
      className={[
        "creature-tile",
        "board-card",
        `${card.type}-tile`,
        visible ? card.element : "hidden-card",
      ].join(" ")}
    >
      <div className="board-card-header">
        <span className={`type-label ${card.type}`}>
          {card.type}
        </span>

        {card.type === "creature" && (
          <strong className="board-score">
            {visible ? card.score : "?"}
          </strong>
        )}
      </div>

      <div className="creature-name">
        {getVisibleCardName(card, actor)}
      </div>
      <div className="instance-id">{card.id}</div>

      <div className="creature-details">
        <span>
          {visible ? card.element : "Hidden"}
        </span>

        <span>
          {card.type === "spell"
            ? "Pending"
            : card.revealed
              ? card.type === "support"
                ? "Active"
                : "Revealed"
              : "Face-down"}
        </span>
      </div>

      <div className="board-card-owner">
        {PLAYER_NAMES[card.owner]}
      </div>

      {definition?.description && (
        <p className="board-card-description">
          {definition.description}
        </p>
      )}
    </div>
  );
}

// =========================
// MODULE PANEL
// =========================

function ModulePanel({
  game,
  moduleId,
  actor,
  cards,
  onCardDrop,
}: {
  game: GameState;
  moduleId: number;
  actor: PlayerId | null;
  cards: BoardCard[];
  onCardDrop: (cardInstanceId: string, moduleId: number) => void;
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const module = game.modules[moduleId];

  const score = getModuleScore(module);
  const protectedModule = isModuleProtected(module);
  const locked = isLocked(module, game.turn);

  const moduleCards = cards.filter(
    (card) => card.moduleId === moduleId
  );

  const creatures = moduleCards.filter(
    (card) => card.type === "creature"
  );

  const supports = moduleCards.filter(
    (card) => card.type === "support"
  );

  const spells = moduleCards.filter(
    (card) => card.type === "spell"
  );

  return (
    <div
      className={[
        "module-panel",
        module.owner,
        protectedModule ? "protected-module" : "",
        locked ? "locked-module" : "",
        isDragOver ? "drag-over" : "",
      ].join(" ")}
      onDragOver={(event) => event.preventDefault()}
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragOver(false);
        const cardInstanceId = event.dataTransfer.getData("text/plain");
        if (cardInstanceId) onCardDrop(cardInstanceId, module.id);
      }}
    >
      <div className="module-heading">
        <span>Module {module.id + 1}</span>
        <strong>{score} pts</strong>
      </div>

      {locked && <div className="lock-label">Locked {module.lockedThroughTurn === "round" ? "for round" : `through turn ${module.lockedThroughTurn}`}</div>}
      {protectedModule && (
        <div className="protection-label">
          Protected from reduction
        </div>
      )}

      {moduleCards.length === 0 && (
        <span className="empty-module">
          Empty module
        </span>
      )}

      {creatures.length > 0 && (
        <div className="module-card-group">
          <div className="module-zone-heading">
            Creatures
          </div>

          <div className="module-creatures">
            {creatures.map((card) => (
              <BoardCardTile
                key={card.id}
                card={card}
                actor={actor}
              />
            ))}
          </div>
        </div>
      )}

      {supports.length > 0 && (
        <div className="module-card-group">
          <div className="module-zone-heading">
            Supports
          </div>

          <div className="module-creatures">
            {supports.map((card) => (
              <BoardCardTile
                key={card.id}
                card={card}
                actor={actor}
              />
            ))}
          </div>
        </div>
      )}

      {spells.length > 0 && (
        <div className="module-card-group">
          <div className="module-zone-heading">
            Pending spells
          </div>

          <div className="module-creatures">
            {spells.map((card) => (
              <BoardCardTile
                key={card.id}
                card={card}
                actor={actor}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =========================
// PLAYER RESOURCES
// =========================

function ResourcePanel({
  match,
  player,
}: {
  match: MatchState;
  player: PlayerId;
}) {
  const counts = getPlayerCardCounts(
    match,
    player
  );

  return (
    <div className="resource-panel">
      <div className="section-heading">
        <h2>{PLAYER_NAMES[player]}</h2>

        <span>
          {match.roundWins[player]} /{" "}
          {WINS_TO_FINISH} wins
        </span>
      </div>

      <div className="resource-grid">
        <div>
          <span>Deck</span>
          <strong>{counts.deck}</strong>
        </div>

        <div>
          <span>Hand</span>
          <strong>{counts.hand}</strong>
        </div>

        <div>
          <span>In play</span>
          <strong>{counts.battlefield}</strong>
        </div>

        <div>
          <span>Discard</span>
          <strong>{counts.discard}</strong>
        </div>
      </div>

      <p
        className={`conservation-label ${
          counts.total === DECK_SIZE
            ? "conservation-valid"
            : "conservation-invalid"
        }`}
      >
        Card conservation: {counts.total}/{DECK_SIZE}
      </p>
    </div>
  );
}

// =========================
// APPLICATION
// =========================

function HowToPlayGuide() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <>
      <button
        className="how-to-play-button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
      >
        How to Play
      </button>

      {isOpen && (
        <div
          className="guide-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            className="how-to-play-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-to-play-title"
            aria-describedby="how-to-play-intro"
          >
            <div className="guide-heading">
              <div>
                <p className="eyebrow">FOURFOLD · QUICK GUIDE</p>
                <h2 id="how-to-play-title">How to Play</h2>
              </div>
              <button
                className="guide-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close How to Play"
                autoFocus
              >
                ×
              </button>
            </div>

            <p id="how-to-play-intro" className="guide-intro">
              Two players compete across three lanes. Build your score, win
              more lanes than your opponent, and claim the round. The first
              player to win two rounds wins the match.
            </p>

            <div className="guide-section">
              <h3>On your turn</h3>
              <ol>
                <li>
                  During a match, check the current actor at the top of the
                  board. Players take turns playing a card or passing.
                </li>
                <li>
                  Choose a card in your hand. Click it to select it, or drag
                  it onto a module on the battlefield to choose where to play
                  it. Creatures go on your own modules; spells and supports
                  can go on either side. Locked modules cannot be used.
                </li>
                <li>
                  If the card has a targeted effect, choose any targets in
                  the controls below your hand. Then press <strong>Play</strong>{" "}
                  to confirm. A drag-and-drop only selects the card and
                  placement; it does not play the card automatically.
                </li>
                <li>
                  Press <strong>Pass Window</strong> if you want to pass
                  instead of playing a card. Passing conserves cards. Both
                  players draw a card at the start of each subsequent turn.
                </li>
              </ol>
            </div>

            <div className="guide-section">
              <h3>Winning lanes and rounds</h3>
              <p>
                Each lane compares the points in the opposing modules. The
                higher score wins that lane; a tie awards it to neither
                player. Win more lanes to take the round. The board shows
                Player 2 above the lanes and Player 1 below them.
              </p>
            </div>

            <p className="guide-footnote">
              Either player can reopen this guide at any time using the
              How to Play button.
            </p>
          </section>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [match, setMatch] =
    useState<MatchState>(() => createSandboxMatch());
  const [decks, setDecks] = useState<Decks>(defaultDecks);
  const [building, setBuilding] = useState(false);
  const [secondaryCreatureId, setSecondaryCreatureId] = useState("");
  const [targetSpellId, setTargetSpellId] = useState("");
  const [targetSupportId, setTargetSupportId] = useState("");
  const [targetModuleId, setTargetModuleId] = useState("");

  const [selectedInstanceId, setSelectedInstanceId] =
    useState("");

  const [selectedModule, setSelectedModule] =
    useState("");

  const [targetCreatureId, setTargetCreatureId] =
    useState("");

  const [destinationModuleId, setDestinationModuleId] =
    useState("");

  const [error, setError] = useState("");

  const game = match.game;
  const actor = getMatchActor(match);
  const finished = match.status === "finished";

  const creatures = getCreatures(game);
  const boardCards = getBoardCards(game);
  const roundResult = getRoundResult(game);

  const hand = actor
    ? match.players[actor].hand
    : [];

  const selectedInstance = hand.find(
    (card) => card.id === selectedInstanceId
  );

  const selectedCard = selectedInstance
    ? CARD_REGISTRY[selectedInstance.cardId]
    : undefined;

  const selectedType = selectedCard
    ? getCardType(selectedCard.id)
    : undefined;

  // =========================
  // PLACEMENT OPTIONS
  // =========================

  const placementModules = actor
    ? game.modules.filter(
        (module) =>
          !isLocked(module, game.turn) && (selectedType !== "creature" ||
          module.owner === actor)
      )
    : [];

  const selectedPlacementModule =
    placementModules.find(
      (module) =>
        String(module.id) === selectedModule
    ) ??
    placementModules.find(
      (module) => module.owner === actor
    ) ??
    placementModules[0];

  // =========================
  // DYNAMIC EFFECT TARGETING
  // =========================

  const effectActions =
    selectedCard?.effects.flatMap(
      (effect) => effect.actions
    ) ?? [];

  const primaryActions = effectActions.filter(action => !("target" in action) || !action.target || action.target === "selected");
  const needsEnemyTarget = primaryActions.some(action => ["reduce-score", "reveal-creature", "move-enemy-creature", "destroy-creature"].includes(action.type));
  const needsFriendlyTarget = primaryActions.some(action => ["move-creature", "increase-score", "sacrifice-creature"].includes(action.type));
  const needsEither = primaryActions.some(action => action.type === "swap-creatures" || (action.type === "return-to-hand" && action.cardType === "creature"));
  const needsSwap = effectActions.some(action => action.type === "swap-creatures");
  const needsSecondary = needsSwap || effectActions.some(action => "target" in action && action.target === "secondary");
  const needsSupport = effectActions.some(action => action.type === "remove-support" || (action.type === "return-to-hand" && action.cardType === "support"));
  const spellAction = effectActions.find(a => a.type === "prevent-spell" || a.type === "return-spell-to-hand");
  const spellOptions = boardCards.filter(c => c.type === "spell" && (spellAction && "relationship" in spellAction && spellAction.relationship === "friendly" ? c.owner === actor : c.owner !== actor));
  const needsModule = selectedCard?.id !== "oathbound-sentinel" && effectActions.some(action => action.type === "lock-module");
  const needsDestination = primaryActions.some(action => action.type === "move-creature" || action.type === "move-enemy-creature");
  const needsCreatureTarget = needsEnemyTarget || needsFriendlyTarget || needsEither;
  const targetOptions = creatures.filter(item => needsEither || (needsEnemyTarget && item.owner !== actor) || (needsFriendlyTarget && item.owner === actor));
  const selectedTarget = targetOptions.find(
    (item) =>
      item.creature.id === targetCreatureId
  );

  const secondaryOptions = creatures.filter(item => needsSwap ? selectedTarget && item.owner === selectedTarget.owner && item.moduleId !== selectedTarget.moduleId : item.owner !== actor);
  const supportOptions = boardCards.filter(card => card.type === "support" && (card.owner !== actor || effectActions.some(action => action.type === "return-to-hand" && action.cardType === "support")));
  const destinationOptions = selectedTarget
    ? game.modules.filter(
        (module) =>
          module.owner === selectedTarget.owner &&
          module.id !== selectedTarget.moduleId
      )
    : [];

  const selectedDestination =
    destinationOptions.find(
      (module) =>
        String(module.id) === destinationModuleId
    );

  // =========================
  // RESOLUTION HISTORY
  // =========================

  const latestRound =
    match.completedRounds[
      match.completedRounds.length - 1
    ];

  const showPreviousRoundEvents =
    game.turn === 1 &&
    game.lastTurnEvents.length === 0 &&
    latestRound !== undefined;

  const events = showPreviousRoundEvents
    ? latestRound.finalGame.lastTurnEvents
    : game.lastTurnEvents;

  const eventRound = showPreviousRoundEvents
    ? latestRound.round
    : game.round;

  // =========================
  // ACTION HANDLERS
  // =========================

  function clearSelection() {
    setSelectedInstanceId("");
    setSelectedModule("");
    setTargetCreatureId("");
    setSecondaryCreatureId("");
    setTargetSpellId("");
    setTargetSupportId("");
    setTargetModuleId("");
    setDestinationModuleId("");
    setError("");
  }

  function selectCard(instanceId: string, moduleId = "") {
    setSelectedInstanceId(instanceId);
    setSelectedModule(moduleId);
    setTargetCreatureId("");
    setSecondaryCreatureId("");
    setTargetSpellId("");
    setTargetSupportId("");
    setTargetModuleId("");
    setDestinationModuleId("");
    setError("");
  }

  function handleCardDrop(cardInstanceId: string, moduleId: number) {
    if (!actor) return;

    const instance = hand.find(
      (card) => card.id === cardInstanceId
    );
    const module = game.modules[moduleId];
    if (!instance || !module) return;

    const card = CARD_REGISTRY[instance.cardId];
    const type = getCardType(card.id);
    if (
      isLocked(module, game.turn) ||
      (type === "creature" && module.owner !== actor)
    ) {
      selectCard(instance.id);
      setError(
        "That module is not a valid placement for this card. Choose an available module below."
      );
      return;
    }

    selectCard(instance.id, String(module.id));
  }

  function resetMatch() {
    setMatch(createSandboxMatch(decks));
    clearSelection();
  }

  function handlePass() {
    if (!actor) return;

    try {
      const updated = passMatchAction(
        match,
        actor
      );

      setMatch(updated);
      clearSelection();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pass failed."
      );
    }
  }

  function handlePlay() {
    if (
      !actor ||
      !selectedInstance ||
      !selectedPlacementModule
    ) {
      return;
    }

    const targets: EffectTargets = {};
    if (secondaryOptions.some(item => item.creature.id === secondaryCreatureId)) targets.secondaryCreatureId = secondaryCreatureId;
    if (spellAction && spellOptions.some(c => c.id === targetSpellId)) targets.targetSpellId = targetSpellId;
    if (supportOptions.some(card => card.id === targetSupportId)) targets.targetSupportId = targetSupportId;
    if (targetModuleId !== "") targets.targetModuleId = Number(targetModuleId);

    if (selectedTarget) {
      targets.targetCreatureId =
        selectedTarget.creature.id;
    }

    if (
      needsDestination &&
      selectedTarget &&
      selectedDestination
    ) {
      targets.destinationModuleId =
        selectedDestination.id;
    }

    try {
      const updated = playMatchCard(
        match,
        actor,
        selectedPlacementModule.id,
        selectedInstance.id,
        targets
      );

      setMatch(updated);
      clearSelection();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Play failed."
      );
    }
  }

  // =========================
  // RENDER
  // =========================

  if (building) return <div className="sandbox"><DeckBuilder initial={decks} onCancel={()=>setBuilding(false)} onStart={next=>{setMatch(createSandboxMatch(next));setDecks(next);clearSelection();setBuilding(false);}} /><HowToPlayGuide /></div>;

  return (
    <div className="sandbox">
      <header className="app-header">
        <div>
          <p className="eyebrow">
            Engine development sandbox
          </p>

          <h1>FOURFOLD</h1>

          <p className="subtitle">
            Three turns per round · First to two
            round wins
          </p>

          <div className="sandbox-deck-label">
            Alpha decks · 20 cards each
          </div>
        </div>

        <button onClick={() => setBuilding(true)}>Deck Builder</button>
        <button
          className="reset-button"
          onClick={resetMatch}
        >
          New Match
        </button>
      </header>

      <section className="status-bar">
        <div>
          <span className="status-label">
            Round
          </span>
          <strong>{game.round}</strong>
        </div>

        <div>
          <span className="status-label">
            Turn
          </span>

          <strong>
            {Math.min(
              game.turn,
              TURNS_PER_ROUND
            )}{" "}
            / {TURNS_PER_ROUND}
          </strong>
        </div>

        <div>
          <span className="status-label">
            Action window
          </span>

          <strong>
            {finished
              ? "Match complete"
              : game.phase.replaceAll("-", " ")}
          </strong>
        </div>

        <div>
          <span className="status-label">
            {finished ? "Winner" : "Current actor"}
          </span>

          <strong>
            {finished && match.winner
              ? PLAYER_NAMES[match.winner]
              : actor
                ? PLAYER_NAMES[actor]
                : "Resolving"}
          </strong>
        </div>
      </section>

      <div className="main-layout">
        <main className="game-column">
          <section className="battlefield">
            <ResourcePanel
              match={match}
              player="player2"
            />

            <div className="player-heading">
              <span>PLAYER 2</span>

              <span>
                {match.roundStartingPlayer ===
                "player2"
                  ? "Round starter"
                  : "Modules"}
              </span>
            </div>

            <div className="module-grid">
              {[3, 4, 5].map((id) => (
                <ModulePanel
                  key={id}
                  game={game}
                  moduleId={id}
                  actor={actor}
                  cards={boardCards}
                  onCardDrop={handleCardDrop}
                />
              ))}
            </div>

            <div className="lane-grid">
              {[0, 1, 2].map((laneId) => {
                const scores = getLaneScores(
                  game,
                  laneId
                );

                const lane =
                  roundResult.lanes[laneId];

                return (
                  <div
                    className={`lane ${
                      lane.winner ?? "tied"
                    }`}
                    key={laneId}
                  >
                    <span>LANE {laneId + 1}</span>

                    <strong>
                      {scores.player2} —{" "}
                      {scores.player1}
                    </strong>

                    <small>
                      {lane.winner
                        ? `${
                            PLAYER_NAMES[lane.winner]
                          } leads`
                        : "Tied"}
                    </small>
                  </div>
                );
              })}
            </div>

            <div className="module-grid">
              {[0, 1, 2].map((id) => (
                <ModulePanel
                  key={id}
                  game={game}
                  moduleId={id}
                  actor={actor}
                  cards={boardCards}
                  onCardDrop={handleCardDrop}
                />
              ))}
            </div>

            <div className="player-heading bottom">
              <span>PLAYER 1</span>

              <span>
                {match.roundStartingPlayer ===
                "player1"
                  ? "Round starter"
                  : "Modules"}
              </span>
            </div>

            <ResourcePanel
              match={match}
              player="player1"
            />
          </section>

          {finished && match.winner && (
            <section className="play-panel">
              <h2>Match Complete</h2>

              <p>
                {PLAYER_NAMES[match.winner]} wins
                the match{" "}
                {match.roundWins.player1}–
                {match.roundWins.player2}.
              </p>

              <button
                className="play-button"
                onClick={resetMatch}
              >
                Start New Match
              </button>
            </section>
          )}

          {!finished && (
            <section className="play-panel">
              <div className="section-heading">
                <h2>
                  {actor
                    ? `${PLAYER_NAMES[actor]}'s Hand`
                    : "Hand"}
                </h2>

                <span>
                  {hand.length} cards available
                </span>
              </div>

              {hand.length === 0 ? (
                <p className="empty-text">
                  No cards in hand. Pass to continue.
                </p>
              ) : (
                <div className="hand-grid">
                  {hand.map((instance) => {
                    const card =
                      CARD_REGISTRY[instance.cardId];

                    const type = getCardType(
                      card.id
                    );

                    return (
                      <button
                        key={instance.id}
                        className={[
                          "hand-card",
                          card.element,
                          `${type}-hand-card`,
                          selectedInstanceId ===
                          instance.id
                            ? "selected"
                            : "",
                        ].join(" ")}
                        aria-pressed={
                          selectedInstanceId ===
                          instance.id
                        }
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", instance.id);
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={() => {
                          selectCard(instance.id);
                        }}
                      >
                        <div className="hand-card-header">
                          <span className="card-element">
                            {card.element}
                          </span>

                          <span
                            className={`type-label ${type}`}
                          >
                            {type}
                          </span>
                        </div>

                        <strong>{card.name}</strong>

                        <span className="card-score">
                          {type === "creature"
                            ? `${card.baseScore} score`
                            : type === "spell"
                              ? "Single use"
                              : "Persistent"}
                        </span>

                        <small>
                          {card.description ??
                            "No card description."}
                        </small>

                        <span className="instance-id">
                          {instance.id}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedCard && (
                <>
                  <div className="selected-card-summary">
                    <strong>
                      {selectedCard.name}
                    </strong>

                    <span
                      className={`type-label ${selectedType}`}
                    >
                      {selectedType}
                    </span>

                    <p>{selectedCard.description}</p>
                  </div>

                  <div className="play-controls">
                    <label>
                      Placement module

                      <select
                        value={
                          selectedPlacementModule?.id ??
                          ""
                        }
                        onChange={(event) =>
                          setSelectedModule(
                            event.target.value
                          )
                        }
                      >
                        {placementModules.map(
                          (module) => (
                            <option
                              key={module.id}
                              value={module.id}
                            >
                              Module {module.id + 1}
                              {" — "}
                              {PLAYER_NAMES[module.owner]}
                            </option>
                          )
                        )}
                      </select>
                    </label>

                    {needsCreatureTarget && (
                      <label>
                        Target creature (optional)

                        <select
                          value={
                            selectedTarget?.creature.id ??
                            ""
                          }
                          onChange={(event) => {
                            setTargetCreatureId(
                              event.target.value
                            );

                            setDestinationModuleId("");
                            setSecondaryCreatureId("");
                          }}
                        >
                          <option value="">
                            No target
                          </option>

                          {targetOptions.map(
                            (item, index) => {
                              const visible =
                                item.creature.revealed ||
                                item.owner === actor;

                              return (
                                <option
                                  key={item.creature.id}
                                  value={item.creature.id}
                                >
                                  {visible
                                    ? item.creature.name
                                    : `Face-down Creature ${index + 1}`}
                                  {" — "}
                                  Module {item.moduleId + 1} · {item.creature.id}
                                </option>
                              );
                            }
                          )}
                        </select>
                      </label>
                    )}

                    {needsSecondary && <label>Secondary creature (optional)<select value={secondaryCreatureId} onChange={event => setSecondaryCreatureId(event.target.value)}><option value="">No target</option>{secondaryOptions.map(item => <option key={item.creature.id} value={item.creature.id}>{item.creature.revealed || item.owner === actor ? item.creature.name : "Face-down creature"} — Module {item.moduleId + 1} · {item.creature.id}</option>)}</select></label>}
                    {spellAction && <label>Target pending spell (optional)<select value={targetSpellId} onChange={e => setTargetSpellId(e.target.value)}><option value="">No target</option>{spellOptions.map((c,i) => <option key={c.id} value={c.id}>{getVisibleCardName(c, actor)} — Module {c.moduleId + 1} · Spell {i+1}</option>)}</select></label>}
                    {needsSupport && <label>Target support (optional)<select value={targetSupportId} onChange={event => setTargetSupportId(event.target.value)}><option value="">No target</option>{supportOptions.map(card => <option key={card.id} value={card.id}>{getVisibleCardName(card, actor)} — Module {card.moduleId + 1} · {card.id}</option>)}</select></label>}
                    {needsModule && <label>Target module<select value={targetModuleId} onChange={event => setTargetModuleId(event.target.value)}><option value="">Placement module</option>{game.modules.map(module => <option key={module.id} value={module.id}>Module {module.id + 1}</option>)}</select></label>}
                    {needsDestination &&
                      selectedTarget && (
                        <label>
                          Destination module (optional)

                          <select
                            value={
                              selectedDestination?.id ??
                              ""
                            }
                            onChange={(event) =>
                              setDestinationModuleId(
                                event.target.value
                              )
                            }
                          >
                            <option value="">
                              No destination
                            </option>

                            {destinationOptions.map(
                              (module) => (
                                <option
                                  key={module.id}
                                  value={module.id}
                                >
                                  Module {module.id + 1}
                                  {" — "}
                                  {PLAYER_NAMES[module.owner]}
                                </option>
                              )
                            )}
                          </select>
                        </label>
                      )}
                  </div>

                  <p className="help-text">
                    {selectedType === "creature"
                      ? "Creatures can only be placed on friendly modules."
                      : "Spells and supports can be placed on either player's modules."}
                  </p>

                  {needsCreatureTarget &&
                    !selectedTarget && (
                      <p className="target-warning">
                        No creature selected. The
                        targeted effect may fizzle.
                      </p>
                    )}

                  {needsDestination &&
                    selectedTarget &&
                    !selectedDestination && (
                      <p className="target-warning">
                        No destination selected. The
                        movement effect may fizzle.
                      </p>
                    )}
                </>
              )}

              {error && (
                <p className="error-message">
                  {error}
                </p>
              )}

              <div className="action-buttons">
                <button
                  className="play-button"
                  onClick={handlePlay}
                  disabled={
                    !selectedInstance ||
                    !actor ||
                    !selectedPlacementModule
                  }
                >
                  {selectedCard
                    ? `Play ${selectedCard.name}`
                    : "Select a Card"}
                </button>

                <button
                  className="pass-button"
                  onClick={handlePass}
                  disabled={!actor}
                >
                  Pass Window
                </button>
              </div>

              <p className="help-text">
                Both players draw one card at the
                start of each subsequent turn.
                Passing conserves cards.
              </p>
            </section>
          )}
        </main>

        <aside className="sidebar">
          <section className="sidebar-panel">
            <h2>Match Score</h2>

            {(["player1", "player2"] as const).map(
              (player) => (
                <div
                  className="standings-row"
                  key={player}
                >
                  <span>
                    {PLAYER_NAMES[player]}
                  </span>

                  <strong>
                    {match.roundWins[player]} /{" "}
                    {WINS_TO_FINISH} wins
                  </strong>
                </div>
              )
            )}

            <p className="help-text">
              Match opener:{" "}
              {PLAYER_NAMES[match.startingPlayer]}
              <br />
              Round starter:{" "}
              {PLAYER_NAMES[match.roundStartingPlayer]}
            </p>
          </section>

          <section className="sidebar-panel">
            <h2>Current Round</h2>

            {(["player1", "player2"] as const).map(
              (player) => (
                <div
                  className="standings-row"
                  key={player}
                >
                  <span>
                    {PLAYER_NAMES[player]}
                  </span>

                  <strong>
                    {roundResult.lanesWon[player]} lanes
                  </strong>
                </div>
              )
            )}

            <p className="help-text">
              {roundResult.winner
                ? `${
                    PLAYER_NAMES[roundResult.winner]
                  } currently leads.`
                : "The round is currently tied."}
            </p>
          </section>

          <section className="sidebar-panel">
            <h2>Round History</h2>

            {match.completedRounds.length === 0 ? (
              <p className="empty-text">
                No completed rounds.
              </p>
            ) : (
              <ol className="event-list">
                {match.completedRounds.map(
                  (round) => (
                    <li key={round.round}>
                      <span className="event-meta">
                        Round {round.round}
                      </span>

                      <span>
                        {round.result.winner
                          ? `${
                              PLAYER_NAMES[
                                round.result.winner
                              ]
                            } won`
                          : "Draw — replayed"}
                      </span>

                      <span>
                        Lanes:{" "}
                        {round.result.lanesWon.player1}
                        –
                        {round.result.lanesWon.player2}
                      </span>
                    </li>
                  )
                )}
              </ol>
            )}
          </section>

          <section className="sidebar-panel">
            <h2>Current Turn Actions</h2>

            {game.pendingActions.length === 0 ? (
              <p className="empty-text">
                No actions submitted.
              </p>
            ) : (
              <ol className="event-list">
                {game.pendingActions.map(
                  (action, index) => {
                    const playedCard =
                      boardCards.find(
                        (card) =>
                          card.id === action.cardId
                      );

                    return (
                      <li key={index}>
                        <span className="event-meta">
                          {PLAYER_NAMES[action.player]}
                          {" · "}
                          {action.phase.replaceAll(
                            "-",
                            " "
                          )}
                        </span>

                        <span>
                          {action.type === "pass"
                            ? "Passed"
                            : `Played ${
                                playedCard
                                  ? getVisibleCardName(
                                      playedCard,
                                      actor
                                    )
                                  : "card"
                              } in Module ${
                                (action.moduleId ?? 0) + 1
                              }`}
                        </span>
                      </li>
                    );
                  }
                )}
              </ol>
            )}
          </section>

          <section className="sidebar-panel">
            <h2>Recent Resolution</h2>

            {events.length === 0 ? (
              <p className="empty-text">
                No resolution events recorded.
              </p>
            ) : (
              <ol className="event-list">
                {events.map((event, index) => (
                  <li
                    key={index}
                    className={`resolution-event ${event.type}`}
                  >
                    <span className="event-meta">
                      Round {eventRound}
                      {" · "}
                      Turn {event.turn}
                      {" · "}
                      {event.type.replaceAll("-", " ")}

                      {event.timing
                        ? ` · ${event.timing}`
                        : ""}
                    </span>

                    <span>{event.message}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="sidebar-panel">
            <h2>Discard Piles</h2>

            {(["player1", "player2"] as const).map(
              (player) => (
                <div
                  className="discard-section"
                  key={player}
                >
                  <h3>
                    {PLAYER_NAMES[player]}{" "}
                    ({match.players[player].discard.length})
                  </h3>

                  {match.players[player].discard
                    .length === 0 ? (
                    <p className="empty-text">
                      No discarded cards.
                    </p>
                  ) : (
                    <ul className="discard-list">
                      {match.players[player].discard.map(
                        (instance) => {
                          const card =
                            CARD_REGISTRY[
                              instance.cardId
                            ];

                          return (
                            <li
                              key={instance.id}
                              className="discard-card"
                            >
                              <span>{card.name}</span>

                              <span
                                className={`type-label ${
                                  getCardType(card.id)
                                }`}
                              >
                                {getCardType(card.id)}
                              </span>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  )}
                </div>
              )
            )}
          </section>
        </aside>
      </div>
      <HowToPlayGuide />
    </div>
  );
}
