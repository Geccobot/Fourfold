import type { PlayerResources } from "./deck";


export type PlayerId = "player1" | "player2";

export type Element = "fire" | "water" | "wind" | "earth";

export type CardType = "creature" | "spell" | "support";

export type Phase =
  | "primary-action"
  | "first-response"
  | "final-response"
  | "reveal"
  | "resolution"
  | "turn-end";

export type ActionPhase =
  | "primary-action"
  | "first-response"
  | "final-response";

export type EffectTiming =
  | "interaction"
  | "priority"
  | "normal"
  | "delayed";

// Gameplay events are mechanical inputs, not presentation logs.
export type EffectTrigger =
  | "onReveal" | "onCardDrawn" | "onCardDiscarded"
  | "onCreatureDestroyed" | "onCreatureSacrificed"
  | "onCreatureMoved" | "onScoreReduced" | "onSupportRemoved"
  | "onSpellPrevented" | "onSpellResolved" | "onSpellPlayed"
  | "onTurnStart" | "onTurnEnd";

export type EventRelationship = "self" | "friendly" | "enemy" | "any";

export interface GameplayEvent {
  type: Exclude<EffectTrigger, "onReveal">;
  round: number;
  turn: number;
  // Player affected by the event (owner of the affected card).
  player: PlayerId;
  card?: ResolvedCard;
  sourceCardId?: string;
  moduleId?: number;
  fromModuleId?: number;
  toModuleId?: number;
  amount?: number;
  eligibleListenerIds?: string[];
}

export type CreatureSelector =
  | "selected" | "secondary" | "source" | "event-card"
  | "friendly-in-source-module" | "enemy-in-opposing-module"
  | "friendly-in-source-lane" | "enemy-in-source-lane" | "friendly-in-event-destination";

export type EffectAction = (
  | { type: "reduce-score"; amount: number; target?: CreatureSelector; friendly?: boolean }
  | { type: "increase-score"; amount: number; enemy?: boolean; target?: CreatureSelector }
  | { type: "reveal-creature"; target?: CreatureSelector }
  | { type: "move-creature"; cyclic?: boolean; target?: CreatureSelector }
  | { type: "move-enemy-creature"; target?: CreatureSelector }
  | { type: "prevent-spell" | "return-spell-to-hand"; relationship?: "friendly" | "enemy" }
  | { type: "reorder-deck"; amount: number }
  | { type: "protect-module" }
  | { type: "draw-cards"; amount: number; player?: "self" | "opponent" }
  | { type: "destroy-creature"; maxScore?: number; target?: CreatureSelector }
  | { type: "sacrifice-creature"; target?: CreatureSelector }
  | { type: "remove-support" }
  | { type: "discard-cards"; amount: number; player: "self" | "opponent" }
  | { type: "return-to-hand"; cardType: "creature" | "support"; relationship?: "friendly" | "enemy"; target?: CreatureSelector }
  | { type: "swap-creatures" }
  | { type: "lock-module"; preventedSpellModule?: boolean; sourceModule?: boolean; duration: "round" | number }
) & {
  // If true, skip this action unless the immediately preceding action succeeded.
  requiresPreviousSuccess?: boolean;
  excludeSource?: boolean;
};

export interface CardEffect {
  trigger: EffectTrigger;
  timing?: EffectTiming;
  relationship?: EventRelationship;
  maxTriggersPerTurn?: number;
  excludeSelfEvent?: boolean;
  destinationInFriendlyLane?: boolean;
  actions: EffectAction[];
}

export type ContinuousEffect =
  | { type: "prevent-score-reduction" }
  | { type: "resist-enemy-movement" | "resist-enemy-destruction" | "resist-enemy-return" | "resist-enemy-reduction" | "resist-friendly-increase" }
  | { type: "protect-friendly-lane" | "prevent-friendly-lane-movement" };

export interface CardDefinition {
  id: string;
  name: string;
  element: Element;

  // Optional for compatibility with existing cards.
  // Cards without a type are treated as creatures.
  type?: CardType;

  baseScore: number;
  effects: CardEffect[];

  legendary?: boolean;
  description?: string;
  continuousEffects?: ContinuousEffect[];
}

export interface Creature {
  id: string;
  cardId?: string;
  name: string;
  element: Element;
  owner?: PlayerId;
  baseScore: number;
  currentScore?: number;
  revealed: boolean;
}

export interface Support {
  id: string;
  cardId: string;
  name: string;
  element: Element;
  owner: PlayerId;
  revealed: boolean;
}

export interface PendingSpell {
  id: string;
  cardId: string;
  name: string;
  element: Element;
  owner: PlayerId;
  moduleId: number;
  revealed: boolean;
}

export interface Module {
  id: number;
  owner: PlayerId;
  creatures: Creature[];
  supports?: Support[];
  protectedFromReduction?: boolean;
  // Inclusive turn number within this round, or the entire round.
  lockedThroughTurn?: number | "round";
}

export interface EffectTargets {
  targetSpellId?: string;
  targetCreatureId?: string;
  secondaryCreatureId?: string;
  sacrificeCreatureId?: string;
  targetSupportId?: string;
  targetModuleId?: number;
  destinationModuleId?: number;
}

export interface PendingAction {
  player: PlayerId;
  phase: ActionPhase;

  type:
    | "place-creature"
    | "cast-spell"
    | "place-support"
    | "pass";

  cardId?: string;
  moduleId?: number;
  targets?: EffectTargets;
}

export type ResolutionEventType =
  | "creature-revealed"
  | "spell-revealed"
  | "spell-resolved"
  | "spell-prevented"
  | "spell-returned-to-hand"
  | "support-revealed"
  | "support-removed"
  | "score-reduced"
  | "score-increased"
  | "score-reduction-blocked"
  | "creature-moved"
  | "module-protected"
  | "cards-drawn"
  | "effect-fizzled"
  | "creature-destroyed"
  | "creature-sacrificed"
  | "card-returned-to-hand"
  | "cards-discarded"
  | "module-locked"
  | "trigger-activated"
  | "deck-reordered";

export interface ResolutionEvent {
  targetSpellId?: string;
  type: ResolutionEventType;
  turn: number;
  message: string;

  sourceCardId?: string;
  sourceCardType?: CardType;

  // Retained for compatibility with existing events.
  sourceCreatureId?: string;

  targetCreatureId?: string;
  targetSupportId?: string;

  player?: PlayerId;
  moduleId?: number;
  fromModuleId?: number;
  toModuleId?: number;

  previousScore?: number;
  newScore?: number;
  amount?: number;

  timing?: EffectTiming;
}

export interface ResolvedCard {
  id: string;
  cardId: string;
  owner: PlayerId;
}

export type ResourceEffect = {
  type: "draw-cards";
  player: PlayerId;
  amount: number;
  sourceCardId: string;
};

export interface PendingDecision {
  type: "reorder-deck";
  id: string;
  player: PlayerId;
  sourceCardId: string;
  cardInstanceIds: string[];
}

export interface ResolutionContinuation {
  queue: QueuedEffect[];
  cursor: number;
  processed: number;
  endPending: boolean;
  emptySpellsFinished: boolean;
  started: string[];
  completed: string[];
  remaining: [string, number][];
  current: { queued: QueuedEffect; source: EffectSource; actionIndex: number; preventedModuleId?: number };
  finishTurn: boolean;
}

export interface GameState {
  pendingDecision?: PendingDecision;
  resolutionContinuation?: ResolutionContinuation;
  modules: Module[];
  activePlayer: PlayerId;
  phase: Phase;
  round: number;
  turn: number;

  pendingActions: PendingAction[];
  lastTurnEvents: ResolutionEvent[];

  pendingSpells?: PendingSpell[];
  resolvedCards?: ResolvedCard[];
  resourceEffects?: ResourceEffect[];
  // Present only during match-level action resolution.
  resolutionResources?: Record<PlayerId, PlayerResources>;
  gameplayEvents?: GameplayEvent[];
  triggerCounts?: Record<string, number>;
}

export interface LaneScores {
  player1: number;
  player2: number;
}

export interface LaneResult {
  laneId: number;
  scores: LaneScores;
  winner: PlayerId | null;
}

export interface RoundResult {
  lanes: LaneResult[];

  lanesWon: {
    player1: number;
    player2: number;
  };

  winner: PlayerId | null;
}

export interface EffectSource {
  id: string;
  cardId: string;
  name: string;
  type: CardType;
  owner: PlayerId;
  moduleId: number;
}

export interface QueuedEffect {
  // Legacy field retained during the migration.
  sourceCreatureId: string;

  source?: EffectSource;

  player: PlayerId;
  playOrder: number;
  effectIndex: number;
  timing: EffectTiming;
  effect: CardEffect;
  targets: EffectTargets;
  triggeringEvent?: GameplayEvent;
  removedSource?: boolean;
}
