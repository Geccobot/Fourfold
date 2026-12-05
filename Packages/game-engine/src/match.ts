import { resolveEffects } from "./effects";

import {
  createGame,
  getCurrentActor,
  getRoundResult,
  passAction,
  playCard,
  submitGameDecision,
} from "./engine";

import { getCardType } from "./cards";

import {
  addToDiscard,
  createPlayerResources,
  createSandboxDeck,
  drawCards,
  getCardFromHand,
  removeCardFromHand,
  SANDBOX_DECK_RULES,
  DEFAULT_DECK_RULES,
} from "./deck";

import type {
  CardInstance,
  DeckRules,
  PlayerResources,
} from "./deck";

import type {
  EffectTargets,
  GameplayEvent,
  GameState,
  PlayerId,
  ResolutionEvent,
  RoundResult,
} from "./types";

export const TURNS_PER_ROUND = 3;
export const WINS_TO_FINISH = 2;

export type MatchStatus = "playing" | "finished";
export type MatchEndReason = "round-victory" | "resource-exhaustion" | "mutual-exhaustion" | "forfeit";

export interface CompletedRound {
  round: number;
  startingPlayer: PlayerId;
  result: RoundResult;
  finalGame: GameState;
}

export interface MatchOptions {
  decks?: Record<PlayerId, readonly string[]>;
  deckRules?: DeckRules;
  random?: () => number;
}

export interface MatchState {
  game: GameState;
  startingPlayer: PlayerId;
  roundStartingPlayer: PlayerId;
  roundWins: Record<PlayerId, number>;
  players: Record<PlayerId, PlayerResources>;
  completedRounds: CompletedRound[];
  status: MatchStatus;
  winner: PlayerId | null;
  endReason?: MatchEndReason;
}

function otherPlayer(player: PlayerId): PlayerId {
  return player === "player1"
    ? "player2"
    : "player1";
}

function newRoundGame(
  round: number,
  startingPlayer: PlayerId
): GameState {
  return {
    ...createGame(),
    round,
    turn: 1,
    activePlayer: startingPlayer,
  };
}

export function createMatch(
  input: MatchOptions | (() => number) = {}
): MatchState {
  const options =
    typeof input === "function"
      ? { random: input }
      : input;

  const random = options.random ?? Math.random;
  const roll = random();

  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new Error(
      "Random function must return a number from 0 up to 1."
    );
  }

  const startingPlayer: PlayerId =
    roll < 0.5 ? "player1" : "player2";

  const decks = options.decks ?? {
    player1: createSandboxDeck(),
    player2: createSandboxDeck(),
  };

  const rules =
    options.deckRules ??
    (options.decks
      ? DEFAULT_DECK_RULES
      : SANDBOX_DECK_RULES);

  return {
    game: newRoundGame(1, startingPlayer),
    startingPlayer,
    roundStartingPlayer: startingPlayer,

    roundWins: {
      player1: 0,
      player2: 0,
    },

    players: {
      player1: createPlayerResources(
        "player1",
        decks.player1,
        rules,
        random
      ),

      player2: createPlayerResources(
        "player2",
        decks.player2,
        rules,
        random
      ),
    },

    completedRounds: [],
    status: "playing",
    winner: null,
  };
}

export function getMatchActor(
  match: MatchState
): PlayerId | null {
  if (match.status === "finished") {
    return null;
  }

  return getCurrentActor(match.game);
}

// =========================
// PLAYER RESOURCES
// =========================

function beginTurn(game: GameState, players: MatchState["players"]): {game: GameState; players: MatchState["players"]} {
  const resources = { ...players };
  const events: GameplayEvent[] = [{type: "onTurnStart", round: game.round, turn: game.turn, player: game.activePlayer}];
  for (const player of ["player1", "player2"] as const) {
    const card = resources[player].deck[0];
    resources[player] = drawCards(resources[player]);
    if (card) events.push({type: "onCardDrawn", round: game.round, turn: game.turn, player, card});
  }
  const {resolutionResources, ...resolved} = resolveEffects({...game, resolutionResources: resources}, events, false);
  if (resolved.pendingDecision) return {game:resolved,players:resolutionResources ?? resources};
  const finalPlayers = processResolvedCards(resolutionResources ?? resources, resolved);
  return {game: {...resolved, resolvedCards: [], resourceEffects: []}, players: finalPlayers};
}

function processResolvedCards(
  players: MatchState["players"],
  game: GameState
): MatchState["players"] {
  const discarded: Record<PlayerId, CardInstance[]> = {
    player1: [],
    player2: [],
  };

  for (const card of game.resolvedCards ?? []) {
    discarded[card.owner].push({
      id: card.id,
      cardId: card.cardId,
      owner: card.owner,
    });
  }

  return {
    player1: addToDiscard(
      players.player1,
      discarded.player1
    ),

    player2: addToDiscard(
      players.player2,
      discarded.player2
    ),
  };
}

function processResourceEffects(
  players: MatchState["players"],
  game: GameState
): {
  players: MatchState["players"];
  events: ResolutionEvent[];
} {
  const updatedPlayers = { ...players };
  const events: ResolutionEvent[] = [];

  for (const effect of game.resourceEffects ?? []) {
    switch (effect.type) {
      case "draw-cards": {
        const before = updatedPlayers[effect.player];

        const after = drawCards(
          before,
          effect.amount
        );

        const drawn =
          after.hand.length - before.hand.length;

        updatedPlayers[effect.player] = after;

        events.push({
          type: "cards-drawn",
          turn: game.turn - 1,
          player: effect.player,
          sourceCardId: effect.sourceCardId,
          amount: drawn,
          message:
            `${effect.player} drew ${drawn} ` +
            `${drawn === 1 ? "card" : "cards"}.`,
        });

        break;
      }
    }
  }

  return {
    players: updatedPlayers,
    events,
  };
}

function discardBattlefield(
  players: MatchState["players"],
  game: GameState
): MatchState["players"] {
  const discarded: Record<PlayerId, CardInstance[]> = {
    player1: [],
    player2: [],
  };

  for (const module of game.modules) {
    for (const creature of module.creatures) {
      if (!creature.cardId) {
        throw new Error(
          `Creature is missing a card definition: ${creature.id}`
        );
      }

      const owner =
        creature.owner ?? module.owner;

      discarded[owner].push({
        id: creature.id,
        cardId: creature.cardId,
        owner,
      });
    }

    for (const support of module.supports ?? []) {
      discarded[support.owner].push({
        id: support.id,
        cardId: support.cardId,
        owner: support.owner,
      });
    }
  }

  return {
    player1: addToDiscard(
      players.player1,
      discarded.player1
    ),

    player2: addToDiscard(
      players.player2,
      discarded.player2
    ),
  };
}

// =========================
// MATCH PROGRESSION
// =========================

function finishIfExhausted(match: MatchState): MatchState {
  const exhausted = (player: PlayerId) =>
    match.players[player].hand.length === 0 &&
    match.players[player].deck.length === 0;
  const p1 = exhausted("player1");
  const p2 = exhausted("player2");
  if (!p1 && !p2) return match;
  return {
    ...match,
    status: "finished",
    winner: p1 && p2 ? null : p1 ? "player2" : "player1",
    endReason: p1 && p2 ? "mutual-exhaustion" : "resource-exhaustion",
  };
}

function completeAction(
  match: MatchState,
  updatedGame: GameState
): MatchState {
  const { resolutionResources, ...cleanGame } = updatedGame;
  updatedGame = cleanGame;
  match = { ...match, players: resolutionResources ?? match.players };
  const turnCompleted =
    updatedGame.turn > match.game.turn;

  // Moving between response windows does
  // not resolve resources or draw cards.
  if (!turnCompleted) {
    return {
      ...match,
      game: updatedGame,
    };
  }

  // Process effects generated by the engine.
  const resourceResult = processResourceEffects(
    match.players,
    updatedGame
  );

  // Move resolved spells into their owners'
  // discard piles.
  const resolvedPlayers = processResolvedCards(
    resourceResult.players,
    updatedGame
  );

  // Clear processed instructions so they
  // cannot execute again next turn.
  const resolvedGame: GameState = {
    ...updatedGame,
    resolvedCards: [],
    resourceEffects: [],

    lastTurnEvents: [
      ...updatedGame.lastTurnEvents,
      ...resourceResult.events,
    ],
  };

  const resolvedMatch = { ...match, game: resolvedGame, players: resolvedPlayers };

  // A new turn begins within the current round.
  if (resolvedGame.turn <= TURNS_PER_ROUND) {
    const checked = finishIfExhausted(resolvedMatch);
    if (checked.status === "finished") return checked;
    return {
      ...match,
      ...beginTurn(resolvedGame, resolvedPlayers),
    };
  }

  // The third turn has resolved.
  const result = getRoundResult(resolvedGame);
  const roundWinner = result.winner;

  const roundWins = {
    ...match.roundWins,
  };

  if (roundWinner) {
    roundWins[roundWinner]++;
  }

  const completedRounds: CompletedRound[] = [
    ...match.completedRounds,
    {
      round: match.game.round,
      startingPlayer: match.roundStartingPlayer,
      result,
      finalGame: resolvedGame,
    },
  ];

  const winner: PlayerId | null =
    roundWins.player1 >= WINS_TO_FINISH
      ? "player1"
      : roundWins.player2 >= WINS_TO_FINISH
        ? "player2"
        : null;

  // Preserve the final battlefield.
  // Resolve card effects, but do not grant
  // another automatic turn draw.
  if (winner) {
    return {
      ...match,
      game: resolvedGame,
      players: resolvedPlayers,
      roundWins,
      completedRounds,
      status: "finished",
      winner,
      endReason: "round-victory",
    };
  }

  const checked = finishIfExhausted({ ...resolvedMatch, roundWins, completedRounds });
  if (checked.status === "finished") return checked;

  // Move creatures and supports into their
  // original owners' discard piles.
  const players = discardBattlefield(
    resolvedPlayers,
    resolvedGame
  );

  const nextStarter = otherPlayer(
    match.roundStartingPlayer
  );

  return {
    ...match,

    ...beginTurn(newRoundGame(match.game.round + 1, nextStarter), players),

    roundStartingPlayer: nextStarter,
    roundWins,


    completedRounds,
    status: "playing",
    winner: null,
  };
}

// =========================
// PLAYER ACTIONS
// =========================

export function passMatchAction(
  match: MatchState,
  player: PlayerId
): MatchState {
  if (match.status === "finished") {
    throw new Error(
      "The match has already ended."
    );
  }

  const updatedGame = passAction(
    { ...match.game, resolutionResources: match.players },
    player
  );

  return completeAction(
    match,
    updatedGame
  );
}

export function playMatchCard(
  match: MatchState,
  player: PlayerId,
  moduleId: number,
  instanceId: string,
  targets: EffectTargets = {}
): MatchState {
  if (match.status === "finished") {
    throw new Error(
      "The match has already ended."
    );
  }

  if (getMatchActor(match) !== player) {
    throw new Error(
      "It is not this player's action window."
    );
  }

  const result = removeCardFromHand(
    match.players[player],
    instanceId
  );

  if (result.card.owner !== player) {
    throw new Error(
      "Cannot play another player's card."
    );
  }

  const updatedGame = playCard(
    { ...match.game, resolutionResources: { ...match.players, [player]: result.resources } },
    player,
    moduleId,
    result.card.cardId,
    result.card.id,
    targets
  );

  const updatedMatch: MatchState = {
    ...match,

    players: {
      ...match.players,
      [player]: result.resources,
    },
  };

  return completeAction(
    updatedMatch,
    updatedGame
  );
}

// Legacy creature-specific API.
// Retained for existing tests and sandbox.
export function playMatchCreature(
  match: MatchState,
  player: PlayerId,
  moduleId: number,
  instanceId: string,
  targets: EffectTargets = {}
): MatchState {
  if (match.status === "finished") {
    throw new Error(
      "The match has already ended."
    );
  }

  if (getMatchActor(match) !== player) {
    throw new Error(
      "It is not this player's action window."
    );
  }

  const card = getCardFromHand(
    match.players[player],
    instanceId
  );

  if (getCardType(card.cardId) !== "creature") {
    throw new Error(
      "Card is not a creature."
    );
  }

  return playMatchCard(
    match,
    player,
    moduleId,
    instanceId,
    targets
  );
}

// =========================
// CARD CONSERVATION
// =========================

export function getPlayerCardCounts(
  match: MatchState,
  player: PlayerId
) {
  const resources = match.players[player];

  const creatures = match.game.modules
    .flatMap((module) =>
      module.creatures.filter(
        (creature) =>
          (creature.owner ?? module.owner) === player
      )
    );

  const supports = match.game.modules
    .flatMap((module) => module.supports ?? [])
    .filter(
      (support) => support.owner === player
    );

  const pendingSpells = (
    match.game.pendingSpells ?? []
  ).filter(
    (spell) => spell.owner === player
  );

  const resolvedCards = (
    match.game.resolvedCards ?? []
  ).filter(
    (card) => card.owner === player
  );

  const battlefield =
    creatures.length +
    supports.length +
    pendingSpells.length +
    resolvedCards.length;

  return {
    deck: resources.deck.length,
    hand: resources.hand.length,
    battlefield,
    discard: resources.discard.length,

    total:
      resources.deck.length +
      resources.hand.length +
      battlefield +
      resources.discard.length,
  };
}

export function submitMatchDecision(match: MatchState, player: PlayerId, decisionId: string, order: readonly string[]): MatchState {
  if (match.status === "finished") throw new Error("The match has already ended.");
  const finishTurn = match.game.resolutionContinuation?.finishTurn;
  const result = submitGameDecision({...match.game,resolutionResources:match.players},player,decisionId,order);
  if (finishTurn || result.pendingDecision) return completeAction(match,result);
  const {resolutionResources,...game} = result;
  return {...match,game:{...game,resolvedCards:[],resourceEffects:[]},players:processResolvedCards(resolutionResources ?? match.players,game)};
}

/** A player leaves a match in progress: the other player wins. */
export function forfeitMatch(match: MatchState, player: PlayerId): MatchState {
  if (match.status === "finished") return match;

  return {
    ...match,
    status: "finished",
    winner: otherPlayer(player),
    endReason: "forfeit",
  };
}
