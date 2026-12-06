import { drawCards, discardFromHand } from "./deck";

import { CARD_REGISTRY } from "./cards";

import type {
  Creature,
  GameplayEvent,
  PlayerId,
  EffectSource,
  GameState,
  Module,
  PendingAction,
  QueuedEffect,
  ResolutionEvent,
} from "./types";

const TIMING_ORDER = {
  interaction: -1,
  priority: 0,
  normal: 1,
  delayed: 2,
};

function cloneState(
  state: GameState
): GameState {
  return {
    ...state,
    resolutionResources: state.resolutionResources ? { ...state.resolutionResources } : undefined,
    gameplayEvents: [...(state.gameplayEvents ?? [])],

    modules: state.modules.map((module) => ({
      ...module,

      creatures: module.creatures.map(
        (creature) => ({
          ...creature,
        })
      ),

      supports: (module.supports ?? []).map(
        (support) => ({
          ...support,
        })
      ),
    })),

    pendingSpells: (
      state.pendingSpells ?? []
    ).map((spell) => ({
      ...spell,
    })),

    resolvedCards: (
      state.resolvedCards ?? []
    ).map((card) => ({
      ...card,
    })),

    resourceEffects: (
      state.resourceEffects ?? []
    ).map((effect) => ({
      ...effect,
    })),

    pendingActions: state.pendingActions.map(
      (action) => ({
        ...action,
        targets: action.targets
          ? { ...action.targets }
          : undefined,
      })
    ),

    lastTurnEvents: state.lastTurnEvents.map(
      (event) => ({
        ...event,
      })
    ),
  };
}

function findCreature(
  state: GameState,
  creatureId: string
): {
  creature: Creature;
  module: Module;
} | null {
  for (const module of state.modules) {
    const creature = module.creatures.find(
      (item) => item.id === creatureId
    );

    if (creature) {
      return { creature, module };
    }
  }

  return null;
}

function findEffectSource(
  state: GameState,
  instanceId: string
): EffectSource | null {
  const placed = findCreature(
    state,
    instanceId
  );

  if (placed?.creature.cardId) {
    return {
      id: placed.creature.id,
      cardId: placed.creature.cardId,
      name: placed.creature.name,
      type: "creature",
      owner:
        placed.creature.owner ??
        placed.module.owner,
      moduleId: placed.module.id,
    };
  }

  for (const module of state.modules) {
    const support = (
      module.supports ?? []
    ).find(
      (item) => item.id === instanceId
    );

    if (support) {
      return {
        id: support.id,
        cardId: support.cardId,
        name: support.name,
        type: "support",
        owner: support.owner,
        moduleId: module.id,
      };
    }
  }

  const spell = (
    state.pendingSpells ?? []
  ).find(
    (item) => item.id === instanceId
  );

  if (spell) {
    return {
      id: spell.id,
      cardId: spell.cardId,
      name: spell.name,
      type: "spell",
      owner: spell.owner,
      moduleId: spell.moduleId,
    };
  }

  return null;
}

export function isModuleProtected(
  module: Module
): boolean {
  if (module.protectedFromReduction) {
    return true;
  }

  return (module.supports ?? []).some(
    (support) => {
      if (!support.revealed) {
        return false;
      }

      const definition =
        CARD_REGISTRY[support.cardId];

      return (
        definition?.continuousEffects?.some(
          (effect) =>
            effect.type ===
            "prevent-score-reduction"
        ) ?? false
      );
    }
  );
}

// Lane identity is independent of the side on which a support is placed.
function laneSupportApplies(state: GameState, module: Module, owner: PlayerId, type: string): boolean {
  return state.modules.some(m => m.id % 3 === module.id % 3 &&
    m.supports?.some(s => s.revealed && s.owner === owner &&
      CARD_REGISTRY[s.cardId]?.continuousEffects?.some(e => e.type === type)));
}
function resists(creature: Creature, type: string): boolean {
  return !!(creature.revealed && creature.cardId && CARD_REGISTRY[creature.cardId]?.continuousEffects?.some(e => e.type === type));
}
function movementBlocked(state: GameState, target: {creature: Creature; module: Module}, actor: PlayerId): boolean {
  const owner = target.creature.owner ?? target.module.owner;
  return (owner !== actor && resists(target.creature, "resist-enemy-movement")) ||
    laneSupportApplies(state, target.module, owner, "prevent-friendly-lane-movement");
}

export function collectEffects(
  state: GameState
): QueuedEffect[] {
  const queue: QueuedEffect[] = [];

  state.pendingActions.forEach(
    (
      action: PendingAction,
      playOrder: number
    ) => {
      if (
        action.type === "pass" ||
        !action.cardId
      ) {
        return;
      }

      const source = findEffectSource(
        state,
        action.cardId
      );

      if (!source) {
        return;
      }

      const definition =
        CARD_REGISTRY[source.cardId];

      if (!definition) {
        return;
      }

      definition.effects.forEach(
        (effect, effectIndex) => {
          if (effect.trigger !== "onReveal") {
            return;
          }

          queue.push({
            sourceCreatureId: source.id,
            source,
            player: action.player,
            playOrder,
            effectIndex,
            timing: effect.timing ?? "normal",
            effect,
            targets: { ...action.targets },
          });
        }
      );
    }
  );

  return queue.sort(
    (a, b) =>
      TIMING_ORDER[a.timing] -
        TIMING_ORDER[b.timing] ||
      (a.timing === "interaction" && b.timing === "interaction" ? b.playOrder - a.playOrder : a.playOrder - b.playOrder) ||
      a.effectIndex - b.effectIndex
  );
}

export function resolveEffects(
  state: GameState,
  initialEvents: GameplayEvent[] = [],
  includeReveal = true,
  includeTurnEnd = false
): GameState {
  if (state.pendingDecision) throw new Error("A decision is pending.");
  const saved = state.resolutionContinuation;
  const next = cloneState(state);
  delete next.resolutionContinuation;
  const queue = saved ? [...saved.queue] : includeReveal ? collectEffects(next) : [];
  const counts = new Map<string, number>(Object.entries(next.triggerCounts ?? {}));
  let cursor = saved?.cursor ?? next.gameplayEvents!.length;
  let processed = saved?.processed ?? 0;
  let endPending = saved?.endPending ?? includeTurnEnd;
  const started = new Set<string>(saved?.started);
  const completed = new Set<string>(saved?.completed);
  const remaining = new Map<string, number>(saved?.remaining);
  if (!saved) for (const q of queue) if (q.source?.type === "spell") remaining.set(q.source.id, (remaining.get(q.source.id) ?? 0) + 1);
  let resumed = saved?.current;
  function finishSpell(id: string) {
    const spell = next.pendingSpells?.find(s => s.id === id);
    if (!spell || completed.has(id)) return;
    completed.add(id);
    next.gameplayEvents!.push({type: "onSpellResolved", round: next.round, turn: next.turn, player: spell.owner, card: {id, cardId: spell.cardId, owner: spell.owner}});
  }
  function validSpell(q: QueuedEffect, relationship: "friendly" | "enemy" = "enemy") {
    return next.pendingSpells?.find(s => s.id === q.targets.targetSpellId && s.id !== q.source?.id && !started.has(s.id) && !completed.has(s.id) && (relationship === "friendly" ? s.owner === q.player : s.owner !== q.player));
  }
  function dispatch(event: GameplayEvent) {
    const listeners: QueuedEffect[] = [];
    for (const module of next.modules) {
      for (const card of [...module.creatures, ...(module.supports ?? [])]) {
        if (!card.revealed || !card.cardId) continue;
        const source = findEffectSource(next, card.id);
        if (!source) continue;
        CARD_REGISTRY[card.cardId]?.effects.forEach((effect, effectIndex) => {
          if (effect.trigger !== event.type) return;
          if (event.eligibleListenerIds && !event.eligibleListenerIds.includes(card.id)) return;
          if (effect.destinationInFriendlyLane && !next.modules.some(m => m.id === event.toModuleId && m.owner === source.owner && m.id % 3 === source.moduleId % 3)) return;
          if (effect.excludeSelfEvent && event.card?.id === card.id) return;
          const relationship = effect.relationship ?? "any";
          if (relationship === "self" && event.card?.id !== card.id) return;
          if (relationship === "friendly" && event.player !== source.owner) return;
          if (relationship === "enemy" && event.player === source.owner) return;
          listeners.push({ sourceCreatureId: card.id, source, player: source.owner,
            playOrder: listeners.length, effectIndex, timing: effect.timing ?? "normal",
            effect, targets: {}, triggeringEvent: event });
        });
      }
    }
    // A removed creature may still execute its own death ability, using its last location.
    if ((event.type === "onCreatureDestroyed" || event.type === "onCreatureSacrificed") && event.card && event.moduleId !== undefined) {
      const card = event.card;
      const definition = CARD_REGISTRY[card.cardId];
      definition?.effects.forEach((effect, effectIndex) => {
        if (effect.trigger !== event.type || effect.relationship !== "self" || effect.excludeSelfEvent) return;
        listeners.push({sourceCreatureId: card.id, source: {id:card.id, cardId:card.cardId, name:definition.name, type:"creature", owner:card.owner, moduleId:event.moduleId!}, player:card.owner, playOrder:listeners.length, effectIndex, timing:effect.timing ?? "normal", effect, targets:{}, triggeringEvent:event, removedSource:true});
      });
    }
    listeners.sort((a,b) => TIMING_ORDER[a.timing] - TIMING_ORDER[b.timing] || a.playOrder-b.playOrder || a.effectIndex-b.effectIndex);
    queue.push(...listeners);
  }
  function drainEvents() {
    while (cursor < next.gameplayEvents!.length) dispatch(next.gameplayEvents![cursor++]);
  }
  next.gameplayEvents!.push(...initialEvents);
  drainEvents();

  function log(
    event: Omit<ResolutionEvent, "turn">
  ): void {
    next.lastTurnEvents.push({
      turn: next.turn,
      ...event,
    });
  }

  let emptySpellsFinished = saved?.emptySpellsFinished ?? !includeReveal;
  while (resumed || queue.length || endPending || !emptySpellsFinished) {
    if (!resumed && !emptySpellsFinished && queue[0]?.timing !== "interaction") {
      emptySpellsFinished = true;
      for (const spell of next.pendingSpells ?? []) if (!remaining.has(spell.id)) finishSpell(spell.id);
      drainEvents();
    }
    if (!resumed && !queue.length) {
      if (!endPending) break;
      endPending = false;
      next.gameplayEvents!.push({type: "onTurnEnd", round: next.round, turn: next.turn, player: next.activePlayer});
      drainEvents();
      continue;
    }
    if (!resumed && ++processed > 1000) throw new Error("Effect resolution limit exceeded.");
    const continuing = resumed;
    resumed = undefined;
    const queued = continuing?.queued ?? queue.shift()!;
    const source = continuing?.source ?? findEffectSource(
      next,
      queued.source?.id ??
        queued.sourceCreatureId
    ) ?? (queued.removedSource ? queued.source : undefined);

    if (!source) {
      continue;
    }

    if (!continuing && queued.triggeringEvent) {
      const key = `${source.id}:${queued.effectIndex}`;
      const count = counts.get(key) ?? 0;
      if (count >= (queued.effect.maxTriggersPerTurn ?? Infinity)) continue;
      counts.set(key, count + 1);
      log({type: "trigger-activated", sourceCardId: source.id, sourceCardType: source.type, message: `${source.name} activated ${queued.effect.trigger}.`});
    }
    if (source.type === "spell") started.add(source.id);
    const interaction = queued.effect.actions.find(a => a.type === "prevent-spell" || a.type === "return-spell-to-hand");
    const invalidInteraction = !continuing && interaction && (!validSpell(queued, ("relationship" in interaction ? interaction.relationship : undefined)) || (interaction.type === "return-spell-to-hand" && !next.resolutionResources));
    if (invalidInteraction) log({type: "effect-fizzled", sourceCardId: source.id, message: "No valid unresolved spell target."});
    let previousSuccess = !!continuing;
    let preventedModuleId = continuing?.preventedModuleId;
    const actions = invalidInteraction ? [] : queued.effect.actions;
    for (let actionIndex = continuing?.actionIndex ?? 0; actionIndex < actions.length; actionIndex++) {
      const action = actions[actionIndex];
      if (action.requiresPreviousSuccess && !previousSuccess) { previousSuccess = false; continue; }
      if (action.type === "reorder-deck") {
        const deck = next.resolutionResources?.[queued.player].deck;
        if (!deck || !Number.isInteger(action.amount) || action.amount < 1) {
          log({type:"effect-fizzled", sourceCardId:source.id, message:"Deck inspection unavailable."});
          previousSuccess = false;
          continue;
        }
        const ids = deck.slice(0, action.amount).map(c=>c.id);
        if (ids.length < 2) { previousSuccess = ids.length === 1; continue; }
        next.pendingDecision = {type:"reorder-deck", id:`${next.round}:${next.turn}:${processed}:${actionIndex}`, player:queued.player, sourceCardId:source.id, cardInstanceIds:ids};
        next.resolutionContinuation = {queue, cursor, processed, endPending, emptySpellsFinished, started:[...started], completed:[...completed], remaining:[...remaining], current:{queued,source,actionIndex:actionIndex+1,preventedModuleId}, finishTurn:saved?.finishTurn ?? includeTurnEnd};
        next.triggerCounts = Object.fromEntries(counts);
        return next;
      }
      const selector = "target" in action ? action.target : undefined;
      const sourceModule = next.modules.find(m => m.id === (findEffectSource(next, source.id)?.moduleId ?? source.moduleId));
      const opposingModule = next.modules.find(m => m.id === ((sourceModule?.id ?? 0) + 3) % 6);
      const laneOwner = selector === "friendly-in-source-lane" ? source.owner : source.owner === "player1" ? "player2" : "player1";
      const laneGroup = next.modules.find(m => m.id % 3 === sourceModule!.id % 3 && m.owner === laneOwner);
      const group = selector === "friendly-in-event-destination" ? next.modules.find(m => m.id === queued.triggeringEvent?.toModuleId) : selector === "friendly-in-source-lane" || selector === "enemy-in-source-lane" ? laneGroup : selector === "friendly-in-source-module" ? sourceModule : selector === "enemy-in-opposing-module" ? opposingModule : undefined;
      const isGroup = selector === "friendly-in-event-destination" || selector === "friendly-in-source-lane" || selector === "enemy-in-source-lane" || selector === "friendly-in-source-module" || selector === "enemy-in-opposing-module";
      const selectedId = selector === "source" ? source.id
        : selector === "secondary" ? queued.targets.secondaryCreatureId
        : selector === "event-card" ? queued.triggeringEvent?.card?.id
        : selector && selector !== "selected" ? undefined
        : action.type === "sacrifice-creature" ? queued.targets.sacrificeCreatureId ?? queued.targets.targetCreatureId
        : queued.targets.targetCreatureId;

      const ids = isGroup ? (group?.creatures ?? []).filter(c => (selector === "friendly-in-event-destination" || selector === "friendly-in-source-module" || selector === "friendly-in-source-lane") ? (c.owner ?? group!.owner) === source.owner : (c.owner ?? group!.owner) !== source.owner).map(c => c.id) : [selectedId];
      let anySuccess = false;
      for (const targetId of ids) {
      if (action.excludeSource && targetId === source.id) continue;
      const eventStart = next.lastTurnEvents.length;
      const target = targetId
        ? findCreature(next, targetId)
        : null;

      const targetOwner = target
        ? target.creature.owner ??
          target.module.owner
        : undefined;

      const baseEvent = {
        sourceCardId: source.id,
        sourceCardType: source.type,

        ...(source.type === "creature"
          ? { sourceCreatureId: source.id }
          : {}),

        targetCreatureId: targetId,
        timing: queued.timing,
      };

      switch (action.type) {
        case "reduce-score": {
          if (
            !target ||
            (action.friendly ? targetOwner !== queued.player : targetOwner === queued.player)
          ) {
            log({
              ...baseEvent,
              type: "effect-fizzled",
              message:
                `${source.name}'s score reduction ` +
                "had no valid enemy target.",
            });
            break;
          }

          if (
            !action.friendly && (isModuleProtected(target.module) || resists(target.creature, "resist-enemy-reduction") || laneSupportApplies(next, target.module, targetOwner!, "protect-friendly-lane"))
          ) {
            log({
              ...baseEvent,
              type: "score-reduction-blocked",
              moduleId: target.module.id,
              message:
                `${target.creature.name} was protected ` +
                `from ${source.name}'s ` +
                "score reduction.",
            });
            break;
          }

          const previousScore =
            target.creature.currentScore ??
            target.creature.baseScore;

          const newScore = Math.max(
            0,
            previousScore - action.amount
          );

          target.creature.currentScore =
            newScore;

          log({
            ...baseEvent,
            type: "score-reduced",
            moduleId: target.module.id,
            previousScore,
            newScore,
            message:
              `${source.name} reduced ` +
              `${target.creature.name}'s score ` +
              `from ${previousScore} to ${newScore}.`,
          });

          break;
        }

        case "increase-score": {
          if (
            !target ||
            (action.enemy ? targetOwner === queued.player : targetOwner !== queued.player || resists(target.creature, "resist-friendly-increase"))
          ) {
            log({
              ...baseEvent,
              type: "effect-fizzled",
              message:
                `${source.name}'s score increase ` +
                "had no valid friendly target.",
            });
            break;
          }

          const previousScore =
            target.creature.currentScore ??
            target.creature.baseScore;

          const newScore =
            previousScore + action.amount;

          target.creature.currentScore =
            newScore;

          log({
            ...baseEvent,
            type: "score-increased",
            moduleId: target.module.id,
            previousScore,
            newScore,
            message:
              `${source.name} increased ` +
              `${target.creature.name}'s score ` +
              `from ${previousScore} to ${newScore}.`,
          });

          break;
        }

        case "reveal-creature": {
          if (
            !target ||
            targetOwner === queued.player
          ) {
            log({
              ...baseEvent,
              type: "effect-fizzled",
              message:
                `${source.name}'s reveal ` +
                "had no valid enemy target.",
            });
            break;
          }

          if (target.creature.revealed) {
            // The reveal already happened when the card was played
            // (see revealOnPlay in engine.ts); record it now that the
            // revealing card is face up too.
            log({
              ...baseEvent,
              type: "creature-revealed",
              moduleId: target.module.id,
              message:
                `${source.name} revealed ${target.creature.name} when it was played.`,
            });
            break;
          }

          target.creature.revealed = true;

          log({
            ...baseEvent,
            type: "creature-revealed",
            moduleId: target.module.id,
            message:
              `${source.name} revealed ` +
              `${target.creature.name}.`,
          });

          break;
        }

        case "move-creature":
        case "move-enemy-creature": {
          const cyclicModules = next.modules.filter(m => m.owner === queued.player).sort((a,b)=>a.id-b.id);
          const destination = action.type === "move-creature" && action.cyclic && target
            ? cyclicModules[(cyclicModules.findIndex(m=>m.id===target.module.id)+1)%cyclicModules.length]
            : next.modules.find(
              (module) =>
                module.id ===
                queued.targets
                  .destinationModuleId
            );

          const enemyMovement =
            action.type ===
            "move-enemy-creature";

          const expectedOwner =
            enemyMovement
              ? queued.player === "player1"
                ? "player2"
                : "player1"
              : queued.player;

          if (
            !target ||
            targetOwner !== expectedOwner ||
            !destination ||
            destination.owner !== expectedOwner ||
            destination.id === target.module.id || movementBlocked(next, target, queued.player)
          ) {
            log({
              ...baseEvent,
              type: "effect-fizzled",
              message:
                `${source.name}'s movement ` +
                "had no valid destination or target.",
            });
            break;
          }

          const fromModuleId =
            target.module.id;

          const toModuleId =
            destination.id;

          target.module.creatures =
            target.module.creatures.filter(
              (creature) =>
                creature.id !==
                target.creature.id
            );

          destination.creatures.push(
            target.creature
          );

          log({
            ...baseEvent,
            type: "creature-moved",
            fromModuleId,
            toModuleId,
            message:
              `${source.name} moved ` +
              `${target.creature.name} from ` +
              `Module ${fromModuleId + 1} to ` +
              `Module ${toModuleId + 1}.`,
          });

          break;
        }

        case "protect-module": {
          const module = next.modules.find(
            (item) =>
              item.id === (findEffectSource(next, source.id)?.moduleId ?? source.moduleId)
          );

          if (!module) {
            log({
              ...baseEvent,
              type: "effect-fizzled",
              message:
                `${source.name} had no valid module.`,
            });
            break;
          }

          module.protectedFromReduction =
            true;

          log({
            ...baseEvent,
            type: "module-protected",
            moduleId: module.id,
            message:
              `${source.name} protected ` +
              `Module ${module.id + 1} ` +
              "from score reduction.",
          });

          break;
        }

        case "destroy-creature":
        case "sacrifice-creature": {
          const sacrifice = action.type === "sacrifice-creature";
          if (!target || !target.creature.cardId || !targetOwner ||
              (sacrifice ? targetOwner !== queued.player : targetOwner === queued.player || resists(target.creature, "resist-enemy-destruction") || (action.type === "destroy-creature" && action.maxScore !== undefined && (target.creature.currentScore ?? target.creature.baseScore) > action.maxScore))) {
            log({ ...baseEvent, type: "effect-fizzled", message: "No valid creature to remove." });
            break;
          }
          target.module.creatures = target.module.creatures.filter(c => c.id !== targetId);
          next.resolvedCards = [...(next.resolvedCards ?? []), {
            id: target.creature.id, cardId: target.creature.cardId, owner: targetOwner,
          }];
          log({ ...baseEvent, type: sacrifice ? "creature-sacrificed" : "creature-destroyed",
            player: targetOwner, moduleId: target.module.id,
            message: `${target.creature.name} was ${sacrifice ? "sacrificed" : "destroyed"}.` });
          break;
        }
        case "remove-support": {
          const id = queued.targets.targetSupportId;
          const module = next.modules.find(m => m.supports?.some(c => c.id === id));
          const support = module?.supports?.find(c => c.id === id);
          if (!module || !support || support.owner === queued.player) {
            log({ ...baseEvent, type: "effect-fizzled", message: "No valid enemy support." });
            break;
          }
          module.supports = module.supports?.filter(c => c.id !== id);
          next.resolvedCards = [...(next.resolvedCards ?? []), { id: support.id, cardId: support.cardId, owner: support.owner }];
          log({ ...baseEvent, type: "support-removed", targetSupportId: id, player: support.owner,
            moduleId: module.id, message: `${support.name} was removed.` });
          break;
        }
        case "swap-creatures": {
          const second = queued.targets.secondaryCreatureId ? findCreature(next, queued.targets.secondaryCreatureId) : null;
          if (!target || !second || target.module.id === second.module.id ||
              targetOwner !== (second.creature.owner ?? second.module.owner) ||
              target.module.owner !== second.module.owner || target.module.owner !== targetOwner || movementBlocked(next, target, queued.player) || movementBlocked(next, second, queued.player)) {
            log({ ...baseEvent, type: "effect-fizzled", message: "No valid pair to swap." });
            break;
          }
          target.module.creatures = target.module.creatures.map(c => c.id === targetId ? second.creature : c);
          second.module.creatures = second.module.creatures.map(c => c.id === second.creature.id ? target.creature : c);
          for (const [card, from, to] of [[target.creature, target.module.id, second.module.id], [second.creature, second.module.id, target.module.id]] as const) {
            log({ ...baseEvent, type: "creature-moved", targetCreatureId: card.id, fromModuleId: from, toModuleId: to,
              player: targetOwner, message: `${card.name} moved from Module ${from + 1} to Module ${to + 1}.` });
          }
          break;
        }
        case "lock-module": {
          const module = next.modules.find(m => m.id === (action.preventedSpellModule ? preventedModuleId : action.sourceModule ? source.moduleId : queued.targets.targetModuleId ?? source.moduleId));
          if (!module || (action.duration !== "round" && (!Number.isInteger(action.duration) || action.duration < 1))) {
            log({ ...baseEvent, type: "effect-fizzled", message: "Invalid module or lock duration." });
            break;
          }
          if (module.lockedThroughTurn !== "round") module.lockedThroughTurn = action.duration === "round" ? "round" : Math.max(module.lockedThroughTurn ?? 0, next.turn + action.duration);
          log({ ...baseEvent, type: "module-locked", moduleId: module.id, message: `Module ${module.id + 1} was locked.` });
          break;
        }
        case "discard-cards": {
          const player = action.player === "self" ? queued.player : queued.player === "player1" ? "player2" : "player1";
          const resources = next.resolutionResources;
          if (!resources || !Number.isInteger(action.amount) || action.amount < 1) {
            log({ ...baseEvent, type: "effect-fizzled", message: "Invalid discard or missing resources." });
            break;
          }
          const cards = resources[player].hand.slice(0, action.amount);
          for (const card of cards) {
            resources[player] = discardFromHand(resources[player], card.id);
            next.gameplayEvents!.push({ type: "onCardDiscarded", round: next.round, turn: next.turn, player, card, sourceCardId: source.id });
          }
          log({ ...baseEvent, type: "cards-discarded", player, amount: cards.length, message: `${player} discarded ${cards.length} card(s).` });
          break;
        }
        case "return-to-hand": {
          const resources = next.resolutionResources;
          const supportId = queued.targets.targetSupportId;
          const module = action.cardType === "creature" ? target?.module : next.modules.find(m => m.supports?.some(c => c.id === supportId));
          const card = action.cardType === "creature" ? target?.creature : module?.supports?.find(c => c.id === supportId);
          if (!resources || !module || !card?.cardId || (action.relationship && ((card.owner ?? module.owner) === queued.player) !== (action.relationship === "friendly")) || (action.cardType === "creature" && target && targetOwner !== queued.player && resists(target.creature, "resist-enemy-return"))) {
            log({ ...baseEvent, type: "effect-fizzled", message: "No valid card to return or missing resources." });
            break;
          }
          const owner = card.owner ?? module.owner;
          const handCard = { id: card.id, cardId: card.cardId, owner };
          const current = resources[owner];
          if ([...current.hand, ...current.deck, ...current.discard].some(c => c.id === card.id)) throw new Error("Card already exists in a resource zone.");
          if (action.cardType === "creature") module.creatures = module.creatures.filter(c => c.id !== card.id);
          else module.supports = module.supports?.filter(c => c.id !== card.id);
          resources[owner] = { ...current, hand: [...current.hand, handCard] };
          log({ ...baseEvent, type: "card-returned-to-hand", player: owner, moduleId: module.id, targetSupportId: action.cardType === "support" ? card.id : undefined, message: `${card.name} returned to hand.` });
          break;
        }
        case "prevent-spell":
        case "return-spell-to-hand": {
          const spell = validSpell(queued, action.relationship);
          const resources = next.resolutionResources;
          if (!spell || (action.type === "return-spell-to-hand" && !resources)) {
            log({...baseEvent, type: "effect-fizzled", message: "No valid unresolved spell target."}); break;
          }
          const card = {id: spell.id, cardId: spell.cardId, owner: spell.owner};
          next.pendingSpells = next.pendingSpells!.filter(s => s.id !== spell.id);
          if (action.type === "prevent-spell") {
            preventedModuleId = spell.moduleId;
            next.resolvedCards = [...(next.resolvedCards ?? []), card];
            next.gameplayEvents!.push({type: "onSpellPrevented", round: next.round, turn: next.turn, player: spell.owner, card, sourceCardId: source.id, moduleId: spell.moduleId});
          } else if (resources) {
            const r = resources[spell.owner];
            if ([...r.hand,...r.deck,...r.discard].some(c => c.id === card.id)) throw new Error("Card already exists in a resource zone.");
            resources[spell.owner] = {...r, hand: [...r.hand, card]};
          }
          log({...baseEvent, type: action.type === "prevent-spell" ? "spell-prevented" : "spell-returned-to-hand", targetSpellId: spell.id, player: spell.owner, message: `${spell.name} was ${action.type === "prevent-spell" ? "prevented" : "returned to hand"}.`});
          break;
        }
        case "draw-cards": {
          const player = action.player === "opponent" ? (queued.player === "player1" ? "player2" : "player1") : queued.player;
          if (!Number.isInteger(action.amount) || action.amount < 1) {
            log({ ...baseEvent, type: "effect-fizzled", message: "Invalid draw amount." });
            break;
          }
          const resources = next.resolutionResources;
          if (!resources) {
            next.resourceEffects = [...(next.resourceEffects ?? []), { type: "draw-cards", player, amount: action.amount, sourceCardId: source.id }];
            break;
          }
          const before = resources[player];
          const cards = before.deck.slice(0, action.amount);
          resources[player] = drawCards(before, action.amount);
          for (const card of cards) next.gameplayEvents!.push({ type: "onCardDrawn", round: next.round, turn: next.turn, player, card, sourceCardId: source.id });
          log({ ...baseEvent, type: "cards-drawn", player, amount: cards.length, message: `${player} drew ${cards.length} ${cards.length === 1 ? "card" : "cards"}.` });
          break;
        }
      }
      const emitted = next.lastTurnEvents.slice(eventStart);
      for (const e of emitted) {
        const type = e.type === "creature-destroyed" ? "onCreatureDestroyed" : e.type === "creature-sacrificed" ? "onCreatureSacrificed" : e.type === "creature-moved" ? "onCreatureMoved" : e.type === "support-removed" ? "onSupportRemoved" : e.type === "score-reduced" && e.previousScore !== e.newScore ? "onScoreReduced" : undefined;
        if (!type) continue;
        const id = e.targetCreatureId ?? e.targetSupportId;
        const found = id ? findCreature(next, id) : null;
        const removed = next.resolvedCards?.find(c => c.id === id);
        const card = removed ?? (found?.creature.cardId ? {id: found.creature.id, cardId: found.creature.cardId, owner: found.creature.owner ?? found.module.owner} : undefined);
        const player = card?.owner ?? e.player ?? targetOwner;
        if (player) next.gameplayEvents!.push({type, round: next.round, turn: next.turn, player, card, sourceCardId: source.id, moduleId: e.moduleId, fromModuleId: e.fromModuleId, toModuleId: e.toModuleId});
      }
      anySuccess = anySuccess || (emitted.length > 0 && !emitted.some(e => ((e.type === "cards-drawn" || e.type === "cards-discarded") && !e.amount) || e.type === "effect-fizzled" || e.type === "score-reduction-blocked" || (e.type === "score-reduced" && e.previousScore === e.newScore)));
      }
      previousSuccess = anySuccess;
      drainEvents();
    }
    if (source.type === "spell") {
      const left = (remaining.get(source.id) ?? 1) - 1;
      remaining.set(source.id, left);
      if (left === 0) { finishSpell(source.id); drainEvents(); }
    }
  }

  next.triggerCounts = Object.fromEntries(counts);
  return next;
}

export function submitEffectDecision(state: GameState, player: PlayerId, decisionId: string, order: readonly string[]): GameState {
  const decision = state.pendingDecision;
  if (!decision || !state.resolutionContinuation || decision.player !== player || decision.id !== decisionId) throw new Error("Invalid pending decision.");
  const resources = state.resolutionResources;
  if (!resources) throw new Error("Missing decision resources.");
  const deck = resources[player].deck;
  const ids = decision.cardInstanceIds;
  if (order.length !== ids.length || new Set(order).size !== ids.length || order.some(id=>!ids.includes(id)) || ids.some((id,i)=>deck[i]?.id !== id)) throw new Error("Invalid deck order.");
  const reordered = order.map(id=>deck.find(c=>c.id===id)!);
  return resolveEffects({...state, pendingDecision:undefined, resolutionResources:{...resources,[player]:{...resources[player],deck:[...reordered,...deck.slice(ids.length)]}},lastTurnEvents:[...state.lastTurnEvents,{type:"deck-reordered",turn:state.turn,player,sourceCardId:decision.sourceCardId,message:`${player} rearranged ${ids.length} cards.`,amount:ids.length}]});
}
