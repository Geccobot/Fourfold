import type {
  CardDefinition,
  EffectAction,
  EffectTargets,
  GameState,
  PlayerId,
} from "@fourfold/game-engine/types";

export type TargetKind = "creature" | "support" | "spell" | "module";
export type TargetRelationship = "friendly" | "enemy" | "any";
export type TargetValue = string | number;

export interface TargetSlot {
  key: keyof EffectTargets;
  kind: TargetKind;
  relationship: TargetRelationship;
  prompt: string;
  optional?: boolean;
  unrevealedOnly?: boolean;
  maxScore?: number;
  notInModuleOf?: keyof EffectTargets;
}

export interface TargetContext {
  game: Pick<GameState, "modules" | "pendingSpells">;
  player: PlayerId;
  chosen: EffectTargets;
}

function needsPick(action: EffectAction): boolean {
  const selector = (action as { target?: string }).target;
  return selector === undefined || selector === "selected";
}

function slotsForAction(action: EffectAction): TargetSlot[] {
  switch (action.type) {
    case "reduce-score":
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: action.friendly ? "friendly" : "enemy",
          prompt: `Choose ${action.friendly ? "a friendly" : "an enemy"} creature to reduce by ${action.amount}`,
        },
      ];

    case "increase-score":
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: action.enemy ? "enemy" : "friendly",
          prompt: `Choose ${action.enemy ? "an enemy" : "a friendly"} creature to give +${action.amount}`,
        },
      ];

    case "reveal-creature":
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: "enemy",
          unrevealedOnly: true,
          prompt: "Choose a face-down enemy creature to reveal",
        },
      ];

    case "destroy-creature":
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: "enemy",
          maxScore: action.maxScore,
          prompt:
            action.maxScore === undefined
              ? "Choose an enemy creature to destroy"
              : `Choose an enemy creature with score ${action.maxScore} or less to destroy`,
        },
      ];

    case "sacrifice-creature":
      if (!needsPick(action)) return [];
      return [
        {
          key: "sacrificeCreatureId",
          kind: "creature",
          relationship: "friendly",
          prompt: "Choose a friendly creature to sacrifice",
        },
      ];

    case "move-creature": {
      if (!needsPick(action)) return [];
      const slots: TargetSlot[] = [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: "friendly",
          prompt: "Choose a friendly creature to move",
        },
      ];
      if (!action.cyclic) {
        slots.push({
          key: "destinationModuleId",
          kind: "module",
          relationship: "friendly",
          notInModuleOf: "targetCreatureId",
          prompt: "Choose which of your modules to move it to",
        });
      }
      return slots;
    }

    case "move-enemy-creature":
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: "enemy",
          prompt: "Choose an enemy creature to move",
        },
        {
          key: "destinationModuleId",
          kind: "module",
          relationship: "enemy",
          notInModuleOf: "targetCreatureId",
          prompt: "Choose which enemy module to move it to",
        },
      ];

    case "swap-creatures":
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: "friendly",
          prompt: "Choose the first friendly creature to swap",
        },
        {
          key: "secondaryCreatureId",
          kind: "creature",
          relationship: "friendly",
          notInModuleOf: "targetCreatureId",
          prompt: "Choose a friendly creature in a different module to swap with",
        },
      ];

    case "return-to-hand": {
      if (action.cardType === "support") {
        return [
          {
            key: "targetSupportId",
            kind: "support",
            relationship: action.relationship ?? "any",
            prompt: "Choose a support to return to hand",
          },
        ];
      }
      if (!needsPick(action)) return [];
      return [
        {
          key: "targetCreatureId",
          kind: "creature",
          relationship: action.relationship ?? "any",
          prompt: "Choose a creature to return to hand",
        },
      ];
    }

    case "remove-support":
      return [
        {
          key: "targetSupportId",
          kind: "support",
          relationship: "enemy",
          prompt: "Choose an enemy support to remove",
        },
      ];

    case "prevent-spell":
    case "return-spell-to-hand": {
      const relationship = action.relationship ?? "enemy";
      const verb = action.type === "prevent-spell" ? "prevent" : "return to hand";
      return [
        {
          key: "targetSpellId",
          kind: "spell",
          relationship,
          prompt: `Choose ${relationship === "friendly" ? "a friendly" : "an enemy"} spell on the board to ${verb}`,
        },
      ];
    }

    case "lock-module":
      if (action.preventedSpellModule || action.sourceModule) return [];
      return [
        {
          key: "targetModuleId",
          kind: "module",
          relationship: "any",
          optional: true,
          prompt: "Choose a module to lock (or skip to lock this card's own module)",
        },
      ];

    default:
      return [];
  }
}

export function getTargetSlots(card: Pick<CardDefinition, "effects">): TargetSlot[] {
  const slots: TargetSlot[] = [];
  for (const effect of card.effects ?? []) {
    for (const action of effect.actions) {
      for (const slot of slotsForAction(action)) {
        if (!slots.some((existing) => existing.key === slot.key)) slots.push(slot);
      }
    }
  }
  return slots;
}

function matchesRelationship(
  relationship: TargetRelationship,
  owner: PlayerId,
  player: PlayerId,
): boolean {
  if (relationship === "any") return true;
  return relationship === "friendly" ? owner === player : owner !== player;
}

export function getCandidates(slot: TargetSlot, ctx: TargetContext): TargetValue[] {
  const { game, player, chosen } = ctx;

  let excludedModuleId: number | undefined;
  if (slot.notInModuleOf) {
    const reference = chosen[slot.notInModuleOf];
    excludedModuleId = game.modules.find((module) =>
      module.creatures.some((creature) => creature.id === reference),
    )?.id;
  }

  switch (slot.kind) {
    case "creature": {
      const result: string[] = [];
      for (const module of game.modules) {
        if (module.id === excludedModuleId) continue;
        for (const creature of module.creatures) {
          const owner = creature.owner ?? module.owner;
          if (!matchesRelationship(slot.relationship, owner, player)) continue;
          if (slot.unrevealedOnly && creature.revealed) continue;
          if (
            slot.maxScore !== undefined &&
            creature.revealed &&
            (creature.currentScore ?? creature.baseScore) > slot.maxScore
          ) {
            continue;
          }
          if (Object.values(chosen).includes(creature.id)) continue;
          result.push(creature.id);
        }
      }
      return result;
    }

    case "support":
      return game.modules.flatMap((module) =>
        (module.supports ?? [])
          .filter((support) => matchesRelationship(slot.relationship, support.owner, player))
          .map((support) => support.id),
      );

    case "spell":
      return (game.pendingSpells ?? [])
        .filter((spell) => matchesRelationship(slot.relationship, spell.owner, player))
        .map((spell) => spell.id);

    case "module":
      return game.modules
        .filter((module) => module.id !== excludedModuleId)
        .filter((module) => matchesRelationship(slot.relationship, module.owner, player))
        .map((module) => module.id);
  }
}

export function findNextSlot(
  slots: readonly TargetSlot[],
  from: number,
  ctx: TargetContext,
): number {
  for (let index = from; index < slots.length; index++) {
    if (getCandidates(slots[index], ctx).length > 0) return index;
  }
  return -1;
}
