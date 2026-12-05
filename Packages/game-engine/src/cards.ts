
import type {
  CardDefinition,
  CardType,
  Creature,
  PendingSpell,
  PlayerId,
  Support,
} from "./types";

export const CARD_REGISTRY: Record<
  string,
  CardDefinition
> = {
  // =========================
  // FIRE
  // =========================

  "ember-knight": {
    id: "ember-knight",
    name: "Ember Knight",
    element: "fire",
    type: "creature",
    baseScore: 5,
    description:
      "Reduce an enemy creature's score by 2.",
    effects: [
      {
        trigger: "onReveal",
        timing: "normal",
        actions: [
          { type: "reduce-score", amount: 2 },
        ],
      },
    ],
  },

  "scorching-ruin": {
    id: "scorching-ruin",
    name: "Scorching Ruin",
    element: "fire",
    type: "spell",
    baseScore: 0,
    description:
      "Reduce an enemy creature's score by 3.",
    effects: [
      {
        trigger: "onReveal",
        timing: "normal",
        actions: [
          { type: "reduce-score", amount: 3 },
        ],
      },
    ],
  },

  // =========================
  // WATER
  // =========================

  "drowned-oracle": {
    id: "drowned-oracle",
    name: "Drowned Oracle",
    element: "water",
    type: "creature",
    baseScore: 3,
    description:
      "When played, reveal a selected face-down enemy creature.",
    effects: [
      {
        trigger: "onReveal",
        timing: "priority",
        actions: [
          { type: "reveal-creature" },
        ],
      },
    ],
  },

  "tidal-insight": {
    id: "tidal-insight",
    name: "Tidal Insight",
    element: "water",
    type: "spell",
    baseScore: 0,
    description:
      "Draw two cards.",
    effects: [
      {
        trigger: "onReveal",
        timing: "normal",
        actions: [
          { type: "draw-cards", amount: 2 },
        ],
      },
    ],
  },

  // =========================
  // WIND
  // =========================

  "gale-wanderer": {
    id: "gale-wanderer",
    name: "Gale Wanderer",
    element: "wind",
    type: "creature",
    baseScore: 4,
    description:
      "Move a friendly creature to another friendly module.",
    effects: [
      {
        trigger: "onReveal",
        timing: "normal",
        actions: [
          { type: "move-creature" },
        ],
      },
    ],
  },

  "displacement": {
    id: "displacement",
    name: "Displacement",
    element: "wind",
    type: "spell",
    baseScore: 0,
    description:
      "Move an enemy creature to another enemy module.",
    effects: [
      {
        trigger: "onReveal",
        timing: "normal",
        actions: [
          { type: "move-enemy-creature" },
        ],
      },
    ],
  },

  // =========================
  // EARTH
  // =========================

  "stone-warden": {
    id: "stone-warden",
    name: "Stone Warden",
    element: "earth",
    type: "creature",
    baseScore: 4,
    description:
      "Protect this module from score reduction for the round.",
    effects: [
      {
        trigger: "onReveal",
        timing: "priority",
        actions: [
          { type: "protect-module" },
        ],
      },
    ],
  },

  "ancient-bastion": {
    id: "ancient-bastion",
    name: "Ancient Bastion",
    element: "earth",
    type: "support",
    baseScore: 0,
    description:
      "Creatures in this module cannot have their scores reduced while this support is active.",
    effects: [],
    continuousEffects: [
      {
        type: "prevent-score-reduction",
      },
    ],
  },
};

// =========================
// CARD LOOKUP
// =========================

export function getCardDefinition(
  cardId: string
): CardDefinition {
  if (
    !Object.prototype.hasOwnProperty.call(
      CARD_REGISTRY,
      cardId
    )
  ) {
    throw new Error(`Unknown card: ${cardId}`);
  }

  return CARD_REGISTRY[cardId];
}

export function getCardType(
  cardId: string
): CardType {
  return getCardDefinition(cardId).type ?? "creature";
}

// =========================
// CREATURE FACTORY
// =========================

export function createCreature(
  cardId: string,
  instanceId: string,
  owner?: PlayerId
): Creature {
  const card = getCardDefinition(cardId);

  if (getCardType(cardId) !== "creature") {
    throw new Error(
      `${card.name} is not a creature card.`
    );
  }

  return {
    id: instanceId,
    cardId: card.id,
    name: card.name,
    element: card.element,
    ...(owner ? { owner } : {}),
    baseScore: card.baseScore,
    currentScore: card.baseScore,
    revealed: false,
  };
}

// =========================
// SPELL FACTORY
// =========================

export function createSpell(
  cardId: string,
  instanceId: string,
  owner: PlayerId,
  moduleId: number
): PendingSpell {
  const card = getCardDefinition(cardId);

  if (getCardType(cardId) !== "spell") {
    throw new Error(
      `${card.name} is not a spell card.`
    );
  }

  return {
    id: instanceId,
    cardId: card.id,
    name: card.name,
    element: card.element,
    owner,
    moduleId,
    revealed: false,
  };
}

// =========================
// SUPPORT FACTORY
// =========================

export function createSupport(
  cardId: string,
  instanceId: string,
  owner: PlayerId
): Support {
  const card = getCardDefinition(cardId);

  if (getCardType(cardId) !== "support") {
    throw new Error(
      `${card.name} is not a support card.`
    );
  }

  return {
    id: instanceId,
    cardId: card.id,
    name: card.name,
    element: card.element,
    owner,
    revealed: false,
  };
}
