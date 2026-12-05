
import { resolveEffects, submitEffectDecision } from "./effects";

import {
  createCreature,
  createSpell,
  createSupport,
  getCardDefinition,
  getCardType,
} from "./cards";

import type {
  ActionPhase,
  Creature,
  EffectTargets,
  GameState,
  LaneResult,
  LaneScores,
  Module,
  PendingAction,
  PendingSpell,
  Phase,
  PlayerId,
  ResolutionEvent,
  RoundResult,
  Support,
} from "./types";

export const LANE_COUNT = 3;

export function getOpponent(player: PlayerId): PlayerId {
  return player === "player1"
    ? "player2"
    : "player1";
}

export function createGame(): GameState {
  const modules: Module[] = Array.from(
    { length: LANE_COUNT * 2 },
    (_, index) => ({
      id: index,
      owner:
        index < LANE_COUNT
          ? "player1"
          : "player2",
      creatures: [],
      supports: [],
      protectedFromReduction: false,
    })
  );

  return {
    modules,
    activePlayer: "player1",
    phase: "primary-action",
    round: 1,
    turn: 1,
    pendingActions: [],
    pendingSpells: [],
    resolvedCards: [],
    resourceEffects: [],
    lastTurnEvents: [],
  };
}

export function getCurrentActor(
  state: GameState
): PlayerId | null {
  if (state.pendingDecision) return null;
  switch (state.phase) {
    case "primary-action":
    case "final-response":
      return state.activePlayer;

    case "first-response":
      return getOpponent(state.activePlayer);

    default:
      return null;
  }
}

function validateAction(
  state: GameState,
  player: PlayerId
): ActionPhase {
  const actor = getCurrentActor(state);

  if (actor === null) {
    throw new Error(
      "No player can act during this phase."
    );
  }

  if (actor !== player) {
    throw new Error(
      "Not this player's action window."
    );
  }

  return state.phase as ActionPhase;
}

function requireModule(
  state: GameState,
  moduleId: number
): Module {
  const module = state.modules.find(
    (item) => item.id === moduleId
  );

  if (!module) {
    throw new Error("Module does not exist.");
  }

  if (isModuleLocked(module, state.turn)) {
    throw new Error("Module is locked.");
  }
  return module;
}

/**
 * True while no card can be played into this module: for the rest of the
 * round, or through the given turn of this round.
 */
export function isModuleLocked(
  module: Pick<Module, "lockedThroughTurn">,
  turn: number
): boolean {
  return (
    module.lockedThroughTurn === "round" ||
    (typeof module.lockedThroughTurn === "number" && turn <= module.lockedThroughTurn)
  );
}

function isCardInPlay(
  state: GameState,
  instanceId: string
): boolean {
  return (
    state.modules.some(
      (module) =>
        module.creatures.some(
          (card) => card.id === instanceId
        ) ||
        (module.supports ?? []).some(
          (card) => card.id === instanceId
        )
    ) ||
    (state.pendingSpells ?? []).some(
      (card) => card.id === instanceId
    ) ||
    (state.resolvedCards ?? []).some(
      (card) => card.id === instanceId
    )
  );
}

function completeTurn(state: GameState): GameState {
  const revealEvents: ResolutionEvent[] = [];

  const modules = state.modules.map((module) => ({
    ...module,

    creatures: module.creatures.map((creature) => {
      if (!creature.revealed) {
        revealEvents.push({
          type: "creature-revealed",
          turn: state.turn,
          sourceCreatureId: creature.id,
          sourceCardId: creature.id,
          sourceCardType: "creature",
          moduleId: module.id,
          message:
            `${creature.name} was revealed ` +
            `in Module ${module.id + 1}.`,
        });
      }

      return {
        ...creature,
        revealed: true,
      };
    }),

    supports: (module.supports ?? []).map(
      (support) => {
        if (!support.revealed) {
          revealEvents.push({
            type: "support-revealed",
            turn: state.turn,
            sourceCardId: support.id,
            sourceCardType: "support",
            moduleId: module.id,
            player: support.owner,
            message:
              `${support.name} was revealed ` +
              `in Module ${module.id + 1}.`,
          });
        }

        return {
          ...support,
          revealed: true,
        };
      }
    ),
  }));

  const pendingSpells = (
    state.pendingSpells ?? []
  ).map((spell) => {
    if (!spell.revealed) {
      revealEvents.push({
        type: "spell-revealed",
        turn: state.turn,
        sourceCardId: spell.id,
        sourceCardType: "spell",
        moduleId: spell.moduleId,
        player: spell.owner,
        message:
          `${spell.name} was revealed ` +
          `in Module ${spell.moduleId + 1}.`,
      });
    }

    return {
      ...spell,
      revealed: true,
    };
  });

  const revealedState: GameState = {
    ...state,
    phase: "resolution",
    modules,
    pendingSpells,
    lastTurnEvents: revealEvents,
    gameplayEvents: [],
  };

  const resolvedState = resolveEffects(
    revealedState, (state.pendingSpells ?? []).map(spell => ({
      type: "onSpellPlayed" as const, round: state.round, turn: state.turn,
      player: spell.owner, card: {id:spell.id, cardId:spell.cardId, owner:spell.owner}, moduleId:spell.moduleId,
      eligibleListenerIds: state.modules.flatMap(m => [...m.creatures, ...(m.supports ?? [])]).filter(c => c.revealed).map(c=>c.id),
    })), true, true
  );

  return finishResolvedTurn(resolvedState);
}

function finishResolvedTurn(resolvedState: GameState): GameState {
  if (resolvedState.pendingDecision) return resolvedState;
  const state = resolvedState;
  const resolvedSpells = resolvedState.pendingSpells ?? [];

  const spellEvents: ResolutionEvent[] =
    resolvedSpells.map((spell) => ({
      type: "spell-resolved",
      turn: state.turn,
      sourceCardId: spell.id,
      sourceCardType: "spell",
      player: spell.owner,
      moduleId: spell.moduleId,
      message:
        `${spell.name} finished resolving.`,
    }));

  return {
    ...resolvedState,

    activePlayer: getOpponent(
      state.activePlayer
    ),

    phase: "primary-action",
    turn: state.turn + 1,
    triggerCounts: {},

    pendingActions: [],
    pendingSpells: [],

    resolvedCards: [
      ...(resolvedState.resolvedCards ?? []),
      ...resolvedSpells.map((spell) => ({
        id: spell.id,
        cardId: spell.cardId,
        owner: spell.owner,
      })),
    ],

    lastTurnEvents: [
      ...resolvedState.lastTurnEvents,
      ...spellEvents,
    ],
  };
}

function advancePhase(
  state: GameState
): GameState {
  let nextPhase: Phase;

  switch (state.phase) {
    case "primary-action":
      nextPhase = "first-response";
      break;

    case "first-response":
      nextPhase = "final-response";
      break;

    case "final-response":
      return completeTurn(state);

    default:
      throw new Error(
        "Cannot advance this phase manually."
      );
  }

  return {
    ...state,
    phase: nextPhase,
  };
}

export function passAction(
  state: GameState,
  player: PlayerId
): GameState {
  const phase = validateAction(state, player);

  const action: PendingAction = {
    player,
    phase,
    type: "pass",
  };

  return advancePhase({
    ...state,
    pendingActions: [
      ...state.pendingActions,
      action,
    ],
  });
}

export function placeCreature(
  state: GameState,
  player: PlayerId,
  moduleId: number,
  creature: Creature,
  targets: EffectTargets = {}
): GameState {
  const phase = validateAction(state, player);

  const module = requireModule(
    state,
    moduleId
  );

  if (module.owner !== player) {
    throw new Error(
      "Cannot place in opponent module."
    );
  }

  if (
    creature.owner &&
    creature.owner !== player
  ) {
    throw new Error(
      "Cannot play another player's creature."
    );
  }

  if (isCardInPlay(state, creature.id)) {
    throw new Error(
      "Creature is already in play."
    );
  }

  const action: PendingAction = {
    player,
    phase,
    type: "place-creature",
    cardId: creature.id,
    moduleId,
    targets: { ...targets },
  };

  return advancePhase({
    ...state,

    modules: state.modules.map((item) =>
      item.id === moduleId
        ? {
            ...item,
            creatures: [
              ...item.creatures,
              {
                ...creature,
                owner: player,
                currentScore:
                  creature.currentScore ??
                  creature.baseScore,
                revealed: false,
              },
            ],
          }
        : item
    ),

    pendingActions: [
      ...state.pendingActions,
      action,
    ],
  });
}

export function castSpell(
  state: GameState,
  player: PlayerId,
  moduleId: number,
  spell: PendingSpell,
  targets: EffectTargets = {}
): GameState {
  const phase = validateAction(state, player);

  requireModule(state, moduleId);

  if (spell.owner !== player) {
    throw new Error(
      "Cannot play another player's spell."
    );
  }

  if (getCardType(spell.cardId) !== "spell") {
    throw new Error(
      "Card is not a spell."
    );
  }

  if (isCardInPlay(state, spell.id)) {
    throw new Error(
      "Card is already in play."
    );
  }

  const action: PendingAction = {
    player,
    phase,
    type: "cast-spell",
    cardId: spell.id,
    moduleId,
    targets: { ...targets },
  };

  return advancePhase({
    ...state,

    pendingSpells: [
      ...(state.pendingSpells ?? []),
      {
        ...spell,
        moduleId,
        revealed: false,
      },
    ],

    pendingActions: [
      ...state.pendingActions,
      action,
    ],
  });
}

export function placeSupport(
  state: GameState,
  player: PlayerId,
  moduleId: number,
  support: Support,
  targets: EffectTargets = {}
): GameState {
  const phase = validateAction(state, player);

  requireModule(state, moduleId);

  if (support.owner !== player) {
    throw new Error(
      "Cannot play another player's support."
    );
  }

  if (
    getCardType(support.cardId) !== "support"
  ) {
    throw new Error(
      "Card is not a support."
    );
  }

  if (isCardInPlay(state, support.id)) {
    throw new Error(
      "Card is already in play."
    );
  }

  const action: PendingAction = {
    player,
    phase,
    type: "place-support",
    cardId: support.id,
    moduleId,
    targets: { ...targets },
  };

  return advancePhase({
    ...state,

    modules: state.modules.map((module) =>
      module.id === moduleId
        ? {
            ...module,
            supports: [
              ...(module.supports ?? []),
              {
                ...support,
                revealed: false,
              },
            ],
          }
        : module
    ),

    pendingActions: [
      ...state.pendingActions,
      action,
    ],
  });
}

export function playCard(
  state: GameState,
  player: PlayerId,
  moduleId: number,
  cardId: string,
  instanceId: string,
  targets: EffectTargets = {}
): GameState {
  const type = getCardType(cardId);

  return revealOnPlay(
    playCardOfType(state, type, player, moduleId, cardId, instanceId, targets),
    player,
    cardId,
    targets
  );
}

/**
 * "Reveal an enemy creature" (Drowned Oracle) happens the moment the card is
 * played, not at end of turn: every card is flipped at end of turn anyway, so
 * a delayed reveal could never matter. The chosen face-down enemy creature is
 * turned face up immediately, so both players see it for the rest of the turn.
 * The revealing card itself stays face down until the turn resolves.
 */
function revealOnPlay(
  state: GameState,
  player: PlayerId,
  cardId: string,
  targets: EffectTargets
): GameState {
  const targetId = targets.targetCreatureId;

  const revealsOnPlay = getCardDefinition(cardId).effects.some(
    (effect) =>
      effect.trigger === "onReveal" &&
      effect.actions.some(
        (action) =>
          action.type === "reveal-creature" &&
          (action.target === undefined || action.target === "selected")
      )
  );

  if (!revealsOnPlay || !targetId) return state;

  return {
    ...state,
    modules: state.modules.map((module) => ({
      ...module,
      creatures: module.creatures.map((creature) =>
        creature.id === targetId &&
        !creature.revealed &&
        (creature.owner ?? module.owner) !== player
          ? { ...creature, revealed: true }
          : creature
      ),
    })),
  };
}

function playCardOfType(
  state: GameState,
  type: ReturnType<typeof getCardType>,
  player: PlayerId,
  moduleId: number,
  cardId: string,
  instanceId: string,
  targets: EffectTargets
): GameState {
  switch (type) {
    case "creature":
      return placeCreature(
        state,
        player,
        moduleId,
        createCreature(
          cardId,
          instanceId,
          player
        ),
        targets
      );

    case "spell":
      return castSpell(
        state,
        player,
        moduleId,
        createSpell(
          cardId,
          instanceId,
          player,
          moduleId
        ),
        targets
      );

    case "support":
      return placeSupport(
        state,
        player,
        moduleId,
        createSupport(
          cardId,
          instanceId,
          player
        ),
        targets
      );
  }
}

export function getModuleScore(
  module: Module
): number {
  return module.creatures.reduce(
    (total, creature) =>
      total +
      (creature.revealed
        ? creature.currentScore ??
          creature.baseScore
        : 0),
    0
  );
}

export function getLaneModules(
  state: GameState,
  laneId: number
): {
  player1: Module;
  player2: Module;
} {
  if (
    !Number.isInteger(laneId) ||
    laneId < 0 ||
    laneId >= LANE_COUNT
  ) {
    throw new Error("Invalid lane ID.");
  }

  const player1 = state.modules.find(
    (module) =>
      module.id === laneId &&
      module.owner === "player1"
  );

  const player2 = state.modules.find(
    (module) =>
      module.id === laneId + LANE_COUNT &&
      module.owner === "player2"
  );

  if (!player1 || !player2) {
    throw new Error(
      "Lane modules are missing."
    );
  }

  return { player1, player2 };
}

export function getLaneScores(
  state: GameState,
  laneId: number
): LaneScores {
  const { player1, player2 } =
    getLaneModules(state, laneId);

  return {
    player1: getModuleScore(player1),
    player2: getModuleScore(player2),
  };
}

export function getLaneWinner(
  state: GameState,
  laneId: number
): PlayerId | null {
  const scores = getLaneScores(
    state,
    laneId
  );

  if (scores.player1 > scores.player2) {
    return "player1";
  }

  if (scores.player2 > scores.player1) {
    return "player2";
  }

  return null;
}

export function getRoundResult(
  state: GameState
): RoundResult {
  const lanes: LaneResult[] = Array.from(
    { length: LANE_COUNT },
    (_, laneId) => ({
      laneId,
      scores: getLaneScores(state, laneId),
      winner: getLaneWinner(state, laneId),
    })
  );

  const lanesWon = {
    player1: lanes.filter(
      (lane) => lane.winner === "player1"
    ).length,

    player2: lanes.filter(
      (lane) => lane.winner === "player2"
    ).length,
  };

  let winner: PlayerId | null = null;

  if (lanesWon.player1 > lanesWon.player2) {
    winner = "player1";
  } else if (
    lanesWon.player2 > lanesWon.player1
  ) {
    winner = "player2";
  }

  return {
    lanes,
    lanesWon,
    winner,
  };
}

export function getRoundWinner(
  state: GameState
): PlayerId | null {
  return getRoundResult(state).winner;
}

export function submitGameDecision(state: GameState, player: PlayerId, decisionId: string, order: readonly string[]): GameState {
  const finishTurn = state.resolutionContinuation?.finishTurn;
  const result = submitEffectDecision(state,player,decisionId,order);
  return finishTurn ? finishResolvedTurn(result) : result;
}
