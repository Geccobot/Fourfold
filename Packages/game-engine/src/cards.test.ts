
import { describe, expect, it } from "vitest";

import {
  CARD_REGISTRY,
  getCardDefinition,
  getCardType,
  createCreature,
  createSpell,
  createSupport,
} from "./cards";

describe("card registry", () => {
  it("contains eight prototype cards", () => {
    expect(
      Object.keys(CARD_REGISTRY)
    ).toHaveLength(8);
  });

  it("contains two cards for each element", () => {
    const cards = Object.values(CARD_REGISTRY);

    for (const element of [
      "fire",
      "water",
      "wind",
      "earth",
    ] as const) {
      expect(
        cards.filter(
          (card) => card.element === element
        )
      ).toHaveLength(2);
    }
  });

  it("contains four creatures", () => {
    expect(
      Object.values(CARD_REGISTRY).filter(
        (card) => card.type === "creature"
      )
    ).toHaveLength(4);
  });

  it("contains three spells", () => {
    expect(
      Object.values(CARD_REGISTRY).filter(
        (card) => card.type === "spell"
      )
    ).toHaveLength(3);
  });

  it("contains one support", () => {
    expect(
      Object.values(CARD_REGISTRY).filter(
        (card) => card.type === "support"
      )
    ).toHaveLength(1);
  });

  it("assigns zero base score to non-creatures", () => {
    const nonCreatures = Object.values(
      CARD_REGISTRY
    ).filter(
      (card) => card.type !== "creature"
    );

    for (const card of nonCreatures) {
      expect(card.baseScore).toBe(0);
    }
  });

  it("provides a description for every card", () => {
    for (const card of Object.values(
      CARD_REGISTRY
    )) {
      expect(card.description).toBeTruthy();
    }
  });

  it("retrieves a valid card definition", () => {
    const card = getCardDefinition(
      "ember-knight"
    );

    expect(card.name).toBe("Ember Knight");
    expect(card.baseScore).toBe(5);
  });

  it("rejects unknown card definitions", () => {
    expect(() =>
      getCardDefinition("unknown-card")
    ).toThrow("Unknown card");
  });

  it("rejects inherited object properties", () => {
    expect(() =>
      getCardDefinition("toString")
    ).toThrow("Unknown card");

    expect(() =>
      getCardDefinition("constructor")
    ).toThrow("Unknown card");
  });

  it("identifies card types correctly", () => {
    expect(
      getCardType("ember-knight")
    ).toBe("creature");

    expect(
      getCardType("scorching-ruin")
    ).toBe("spell");

    expect(
      getCardType("ancient-bastion")
    ).toBe("support");
  });
});

describe("creature factory", () => {
  it("creates a face-down creature", () => {
    const creature = createCreature(
      "ember-knight",
      "creature-1"
    );

    expect(creature.id).toBe("creature-1");
    expect(creature.cardId).toBe("ember-knight");
    expect(creature.revealed).toBe(false);
    expect(creature.currentScore).toBe(5);
  });

  it("preserves explicit creature ownership", () => {
    const creature = createCreature(
      "stone-warden",
      "creature-1",
      "player2"
    );

    expect(creature.owner).toBe("player2");
  });

  it("preserves unique instance identities", () => {
    const first = createCreature(
      "ember-knight",
      "creature-1"
    );

    const second = createCreature(
      "ember-knight",
      "creature-2"
    );

    expect(first.id).not.toBe(second.id);
    expect(first.cardId).toBe(second.cardId);
  });

  it("rejects creating a creature from a spell", () => {
    expect(() =>
      createCreature(
        "scorching-ruin",
        "creature-1"
      )
    ).toThrow("is not a creature card");
  });

  it("rejects creating a creature from a support", () => {
    expect(() =>
      createCreature(
        "ancient-bastion",
        "creature-1"
      )
    ).toThrow("is not a creature card");
  });
});

describe("spell factory", () => {
  it("creates a face-down spell", () => {
    const spell = createSpell(
      "scorching-ruin",
      "spell-1",
      "player1",
      3
    );

    expect(spell.id).toBe("spell-1");
    expect(spell.cardId).toBe("scorching-ruin");
    expect(spell.owner).toBe("player1");
    expect(spell.moduleId).toBe(3);
    expect(spell.revealed).toBe(false);
  });

  it("preserves ownership independently of module location", () => {
    const spell = createSpell(
      "displacement",
      "spell-1",
      "player1",
      5
    );

    expect(spell.owner).toBe("player1");
    expect(spell.moduleId).toBe(5);
  });

  it("rejects creating a spell from a creature", () => {
    expect(() =>
      createSpell(
        "ember-knight",
        "spell-1",
        "player1",
        0
      )
    ).toThrow("is not a spell card");
  });

  it("rejects creating a spell from a support", () => {
    expect(() =>
      createSpell(
        "ancient-bastion",
        "spell-1",
        "player1",
        0
      )
    ).toThrow("is not a spell card");
  });
});

describe("support factory", () => {
  it("creates a face-down support", () => {
    const support = createSupport(
      "ancient-bastion",
      "support-1",
      "player2"
    );

    expect(support.id).toBe("support-1");
    expect(support.cardId).toBe("ancient-bastion");
    expect(support.owner).toBe("player2");
    expect(support.revealed).toBe(false);
  });

  it("defines Ancient Bastion's continuous protection", () => {
    const card = getCardDefinition(
      "ancient-bastion"
    );

    expect(card.continuousEffects).toContainEqual({
      type: "prevent-score-reduction",
    });
  });

  it("rejects creating a support from a creature", () => {
    expect(() =>
      createSupport(
        "stone-warden",
        "support-1",
        "player1"
      )
    ).toThrow("is not a support card");
  });

  it("rejects creating a support from a spell", () => {
    expect(() =>
      createSupport(
        "tidal-insight",
        "support-1",
        "player1"
      )
    ).toThrow("is not a support card");
  });
});

describe("prototype effect definitions", () => {
  it("defines Scorching Ruin's score reduction", () => {
    const card = getCardDefinition(
      "scorching-ruin"
    );

    expect(card.effects[0].actions).toContainEqual({
      type: "reduce-score",
      amount: 3,
    });
  });

  it("defines Tidal Insight's draw effect", () => {
    const card = getCardDefinition(
      "tidal-insight"
    );

    expect(card.effects[0].actions).toContainEqual({
      type: "draw-cards",
      amount: 2,
    });
  });

  it("defines Displacement's enemy movement", () => {
    const card = getCardDefinition(
      "displacement"
    );

    expect(card.effects[0].actions).toContainEqual({
      type: "move-enemy-creature",
    });
  });

  it("preserves Stone Warden's priority timing", () => {
    const card = getCardDefinition(
      "stone-warden"
    );

    expect(card.effects[0].timing).toBe("priority");
  });
});
