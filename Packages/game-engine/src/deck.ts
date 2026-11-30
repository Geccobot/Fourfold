
import { CARD_REGISTRY } from "./cards";
import type { PlayerId } from "./types";

export interface CardInstance {
  id: string;
  cardId: string;
  owner: PlayerId;
}

export interface PlayerResources {
  playerId: PlayerId;
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
}

export interface DeckRules {
  deckSize: number;
  maxCopies: number;
  startingHandSize: number;
}

export const DEFAULT_DECK_RULES: DeckRules = {
  deckSize: 20,
  maxCopies: 2,
  startingHandSize: 5,
};

export const SANDBOX_DECK_RULES: DeckRules = {
  deckSize: 20,
  maxCopies: 5,
  startingHandSize: 5,
};

export function validateDeck(
  cardIds: readonly string[],
  rules: DeckRules = DEFAULT_DECK_RULES
): void {
  if (
    !Number.isInteger(rules.deckSize) ||
    rules.deckSize <= 0 ||
    !Number.isInteger(rules.maxCopies) ||
    rules.maxCopies <= 0 ||
    !Number.isInteger(rules.startingHandSize) ||
    rules.startingHandSize < 0 ||
    rules.startingHandSize > rules.deckSize
  ) {
    throw new Error("Invalid deck rules.");
  }

  if (cardIds.length !== rules.deckSize) {
    throw new Error(
      `Deck must contain exactly ${rules.deckSize} cards.`
    );
  }

  const counts = new Map<string, number>();

  for (const cardId of cardIds) {
    if (!Object.hasOwn(CARD_REGISTRY, cardId)) {
      throw new Error(`Unknown card: ${cardId}`);
    }

    const count = (counts.get(cardId) ?? 0) + 1;

    if (count > rules.maxCopies) {
      throw new Error(
        `Deck cannot contain more than ${rules.maxCopies} copies of ${cardId}.`
      );
    }

    counts.set(cardId, count);
  }
}

export function createDeck(
  playerId: PlayerId,
  cardIds: readonly string[],
  rules: DeckRules = DEFAULT_DECK_RULES
): CardInstance[] {
  validateDeck(cardIds, rules);

  return cardIds.map((cardId, index) => ({
    id: `${playerId}-card-${index + 1}`,
    cardId,
    owner: playerId,
  }));
}

export function shuffleDeck<T>(
  deck: readonly T[],
  random: () => number = Math.random
): T[] {
  const shuffled = [...deck];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const roll = random();

    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
      throw new Error("Invalid random value.");
    }

    const j = Math.floor(roll * (i + 1));

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ];
  }

  return shuffled;
}

export function drawCards(
  resources: PlayerResources,
  amount: number = 1
): PlayerResources {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(
      "Draw amount must be a non-negative integer."
    );
  }

  const drawnCards = resources.deck.slice(0, amount);
  const remainingDeck = resources.deck.slice(amount);

  return {
    ...resources,
    deck: remainingDeck,
    hand: [...resources.hand, ...drawnCards],
  };
}

export function createPlayerResources(
  playerId: PlayerId,
  cardIds: readonly string[],
  rules: DeckRules = DEFAULT_DECK_RULES,
  random: () => number = Math.random
): PlayerResources {
  const deck = shuffleDeck(
    createDeck(playerId, cardIds, rules),
    random
  );

  const resources: PlayerResources = {
    playerId,
    deck,
    hand: [],
    discard: [],
  };

  return drawCards(
    resources,
    rules.startingHandSize
  );
}

export function getCardFromHand(
  resources: PlayerResources,
  instanceId: string
): CardInstance {
  const card = resources.hand.find(
    (item) => item.id === instanceId
  );

  if (!card) {
    throw new Error(
      `Card is not in player's hand: ${instanceId}`
    );
  }

  return card;
}

export function removeCardFromHand(
  resources: PlayerResources,
  instanceId: string
): {
  resources: PlayerResources;
  card: CardInstance;
} {
  const card = getCardFromHand(
    resources,
    instanceId
  );

  return {
    resources: {
      ...resources,
      hand: resources.hand.filter(
        (item) => item.id !== instanceId
      ),
    },
    card,
  };
}

export function addToDiscard(
  resources: PlayerResources,
  cards: readonly CardInstance[]
): PlayerResources {
  const existingIds = new Set([
    ...resources.deck.map((card) => card.id),
    ...resources.hand.map((card) => card.id),
    ...resources.discard.map((card) => card.id),
  ]);

  for (const card of cards) {
    if (card.owner !== resources.playerId) {
      throw new Error(
        "Cannot discard another player's card."
      );
    }

    if (existingIds.has(card.id)) {
      throw new Error(
        `Card already exists in a resource zone: ${card.id}`
      );
    }

    existingIds.add(card.id);
  }

  return {
    ...resources,
    discard: [...resources.discard, ...cards],
  };
}

export function discardFromHand(
  resources: PlayerResources,
  instanceId: string
): PlayerResources {
  const result = removeCardFromHand(
    resources,
    instanceId
  );

  return addToDiscard(
    result.resources,
    [result.card]
  );
}

export function getResourceCounts(
  resources: PlayerResources
): {
  deck: number;
  hand: number;
  discard: number;
  total: number;
} {
  return {
    deck: resources.deck.length,
    hand: resources.hand.length,
    discard: resources.discard.length,

    total:
      resources.deck.length +
      resources.hand.length +
      resources.discard.length,
  };
}

// =========================
// PROTOTYPE DECKS
// =========================

// Original creature-only deck.
// Retained for regression testing.
export function createSandboxDeck(): string[] {
  const cardIds = [
    "ember-knight",
    "drowned-oracle",
    "gale-wanderer",
    "stone-warden",
  ];

  return cardIds.flatMap((cardId) =>
    Array.from({ length: 5 }, () => cardId)
  );
}

// Mixed deck containing all three card types.
// Used for expanded sandbox playtesting.
export function createMixedSandboxDeck(): string[] {
  const composition = [
    { cardId: "ember-knight", copies: 3 },
    { cardId: "drowned-oracle", copies: 3 },
    { cardId: "gale-wanderer", copies: 3 },
    { cardId: "stone-warden", copies: 3 },

    { cardId: "scorching-ruin", copies: 2 },
    { cardId: "tidal-insight", copies: 2 },
    { cardId: "displacement", copies: 2 },

    { cardId: "ancient-bastion", copies: 2 },
  ];

  return composition.flatMap(
    ({ cardId, copies }) =>
      Array.from(
        { length: copies },
        () => cardId
      )
  );
}
