
import { describe, expect, it } from "vitest";

import {
  DEFAULT_DECK_RULES,
  SANDBOX_DECK_RULES,
  validateDeck,
  createDeck,
  shuffleDeck,
  drawCards,
  createPlayerResources,
  getCardFromHand,
  removeCardFromHand,
  addToDiscard,
  discardFromHand,
  getResourceCounts,
  createSandboxDeck,
} from "./deck";

import type { DeckRules } from "./deck";

const SMALL_DECK_RULES: DeckRules = {
  deckSize: 4,
  maxCopies: 2,
  startingHandSize: 2,
};

const SMALL_DECK = [
  "ember-knight",
  "drowned-oracle",
  "gale-wanderer",
  "stone-warden",
];

function createTestResources() {
  return createPlayerResources(
    "player1",
    createSandboxDeck(),
    SANDBOX_DECK_RULES,
    () => 0.5
  );
}

describe("deck validation", () => {
  it("accepts a valid deck", () => {
    expect(() =>
      validateDeck(SMALL_DECK, SMALL_DECK_RULES)
    ).not.toThrow();
  });

  it("rejects an incorrect deck size", () => {
    expect(() =>
      validateDeck(
        ["ember-knight"],
        SMALL_DECK_RULES
      )
    ).toThrow("Deck must contain exactly 4 cards.");
  });

  it("rejects unknown cards", () => {
    expect(() =>
      validateDeck(
        [
          "ember-knight",
          "drowned-oracle",
          "gale-wanderer",
          "unknown-card",
        ],
        SMALL_DECK_RULES
      )
    ).toThrow("Unknown card: unknown-card");
  });

  it("rejects too many copies of a card", () => {
    expect(() =>
      validateDeck(
        [
          "ember-knight",
          "ember-knight",
          "ember-knight",
          "stone-warden",
        ],
        SMALL_DECK_RULES
      )
    ).toThrow("more than 2 copies");
  });

  it("rejects invalid deck rules", () => {
    expect(() =>
      validateDeck(SMALL_DECK, {
        ...SMALL_DECK_RULES,
        startingHandSize: 5,
      })
    ).toThrow("Invalid deck rules.");
  });

  it("accepts the temporary sandbox deck", () => {
    expect(() =>
      validateDeck(
        createSandboxDeck(),
        SANDBOX_DECK_RULES
      )
    ).not.toThrow();
  });

  it("rejects the sandbox deck under production rules", () => {
    expect(() =>
      validateDeck(
        createSandboxDeck(),
        DEFAULT_DECK_RULES
      )
    ).toThrow("more than 2 copies");
  });
});

describe("card instances", () => {
  it("creates a unique instance for every card", () => {
    const deck = createDeck(
      "player1",
      createSandboxDeck(),
      SANDBOX_DECK_RULES
    );

    const ids = deck.map((card) => card.id);

    expect(deck).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });

  it("assigns ownership to every card", () => {
    const deck = createDeck(
      "player2",
      SMALL_DECK,
      SMALL_DECK_RULES
    );

    expect(
      deck.every((card) => card.owner === "player2")
    ).toBe(true);
  });

  it("creates distinct IDs across players", () => {
    const player1 = createDeck(
      "player1",
      SMALL_DECK,
      SMALL_DECK_RULES
    );

    const player2 = createDeck(
      "player2",
      SMALL_DECK,
      SMALL_DECK_RULES
    );

    const ids = [...player1, ...player2].map(
      (card) => card.id
    );

    expect(new Set(ids).size).toBe(8);
  });
});

describe("deck shuffling", () => {
  it("preserves every card during shuffling", () => {
    const deck = [1, 2, 3, 4, 5];

    const shuffled = shuffleDeck(deck, () => 0);

    expect(shuffled).toHaveLength(5);
    expect([...shuffled].sort()).toEqual(deck);
  });

  it("changes card order with a deterministic random function", () => {
    const deck = [1, 2, 3, 4];

    const shuffled = shuffleDeck(deck, () => 0);

    expect(shuffled).toEqual([2, 3, 4, 1]);
  });

  it("does not mutate the original deck", () => {
    const deck = [1, 2, 3, 4];

    shuffleDeck(deck, () => 0);

    expect(deck).toEqual([1, 2, 3, 4]);
  });

  it("rejects invalid random values", () => {
    expect(() =>
      shuffleDeck([1, 2], () => 1)
    ).toThrow("Invalid random value.");
  });
});

describe("player resources", () => {
  it("draws five cards when resources are created", () => {
    const resources = createTestResources();

    expect(resources.hand).toHaveLength(5);
    expect(resources.deck).toHaveLength(15);
    expect(resources.discard).toHaveLength(0);
  });

  it("draws one card by default", () => {
    const resources = createTestResources();
    const next = drawCards(resources);

    expect(next.hand).toHaveLength(6);
    expect(next.deck).toHaveLength(14);
  });

  it("draws multiple cards", () => {
    const resources = createTestResources();
    const next = drawCards(resources, 3);

    expect(next.hand).toHaveLength(8);
    expect(next.deck).toHaveLength(12);
  });

  it("draws only the cards remaining in the deck", () => {
    const resources = createTestResources();
    const next = drawCards(resources, 100);

    expect(next.deck).toHaveLength(0);
    expect(next.hand).toHaveLength(20);
  });

  it("allows drawing from an empty deck", () => {
    const resources = drawCards(
      createTestResources(),
      100
    );

    const next = drawCards(resources);

    expect(next).toEqual(resources);
  });

  it("rejects invalid draw amounts", () => {
    const resources = createTestResources();

    expect(() => drawCards(resources, -1)).toThrow();
    expect(() => drawCards(resources, 1.5)).toThrow();
  });

  it("does not mutate resources when drawing", () => {
    const resources = createTestResources();

    drawCards(resources, 3);

    expect(resources.hand).toHaveLength(5);
    expect(resources.deck).toHaveLength(15);
  });
});

describe("hand management", () => {
  it("finds a card in the player's hand", () => {
    const resources = createTestResources();
    const card = resources.hand[0];

    expect(
      getCardFromHand(resources, card.id)
    ).toEqual(card);
  });

  it("removes a played card from the hand", () => {
    const resources = createTestResources();
    const card = resources.hand[0];

    const result = removeCardFromHand(
      resources,
      card.id
    );

    expect(result.card).toEqual(card);
    expect(result.resources.hand).toHaveLength(4);

    expect(
      result.resources.hand.some(
        (item) => item.id === card.id
      )
    ).toBe(false);
  });

  it("rejects playing a card that is not in hand", () => {
    const resources = createTestResources();

    expect(() =>
      removeCardFromHand(
        resources,
        resources.deck[0].id
      )
    ).toThrow("Card is not in player's hand");
  });

  it("does not mutate the original hand", () => {
    const resources = createTestResources();

    removeCardFromHand(
      resources,
      resources.hand[0].id
    );

    expect(resources.hand).toHaveLength(5);
  });
});

describe("discard management", () => {
  it("discards a card directly from the hand", () => {
    const resources = createTestResources();
    const card = resources.hand[0];

    const next = discardFromHand(
      resources,
      card.id
    );

    expect(next.hand).toHaveLength(4);
    expect(next.discard).toEqual([card]);
  });

  it("discards a card previously removed from hand", () => {
    const resources = createTestResources();

    const result = removeCardFromHand(
      resources,
      resources.hand[0].id
    );

    const next = addToDiscard(
      result.resources,
      [result.card]
    );

    expect(next.discard).toEqual([result.card]);
  });

  it("rejects discarding another player's card", () => {
    const resources = createTestResources();

    const opponentDeck = createDeck(
      "player2",
      SMALL_DECK,
      SMALL_DECK_RULES
    );

    expect(() =>
      addToDiscard(resources, [opponentDeck[0]])
    ).toThrow("Cannot discard another player's card.");
  });

  it("rejects cards already in another resource zone", () => {
    const resources = createTestResources();

    expect(() =>
      addToDiscard(resources, [resources.hand[0]])
    ).toThrow("Card already exists in a resource zone");
  });

  it("rejects duplicate discard entries", () => {
    const resources = createTestResources();

    const result = removeCardFromHand(
      resources,
      resources.hand[0].id
    );

    expect(() =>
      addToDiscard(
        result.resources,
        [result.card, result.card]
      )
    ).toThrow("Card already exists in a resource zone");
  });

  it("does not mutate the original discard pile", () => {
    const resources = createTestResources();

    discardFromHand(
      resources,
      resources.hand[0].id
    );

    expect(resources.discard).toHaveLength(0);
  });
});

describe("card conservation", () => {
  it("preserves the total number of cards when drawing", () => {
    const resources = createTestResources();
    const next = drawCards(resources, 5);

    expect(getResourceCounts(next).total).toBe(20);
  });

  it("preserves the total number of cards when discarding", () => {
    const resources = createTestResources();

    const next = discardFromHand(
      resources,
      resources.hand[0].id
    );

    expect(getResourceCounts(next).total).toBe(20);
  });

  it("accounts for cards temporarily on the battlefield", () => {
    const resources = createTestResources();

    const result = removeCardFromHand(
      resources,
      resources.hand[0].id
    );

    const battlefield = [result.card];

    expect(
      getResourceCounts(result.resources).total +
        battlefield.length
    ).toBe(20);
  });

  it("preserves all unique cards across multiple operations", () => {
    let resources = createTestResources();

    resources = drawCards(resources, 3);

    resources = discardFromHand(
      resources,
      resources.hand[0].id
    );

    resources = discardFromHand(
      resources,
      resources.hand[0].id
    );

    const allCards = [
      ...resources.deck,
      ...resources.hand,
      ...resources.discard,
    ];

    expect(allCards).toHaveLength(20);

    expect(
      new Set(allCards.map((card) => card.id)).size
    ).toBe(20);
  });
});
