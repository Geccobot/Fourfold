import { beforeAll, describe, expect, it } from "vitest";
import { CARD_REGISTRY } from "@fourfold/game-engine/cards";
import { registerAlphaCards } from "@fourfold/game-engine/registerAlpha";
import type { GameState } from "@fourfold/game-engine/types";
import { findNextSlot, getCandidates, getTargetSlots } from "./targeting";

beforeAll(() => registerAlphaCards());

const slotsFor = (cardId: string) => getTargetSlots(CARD_REGISTRY[cardId]);

function board(): Pick<GameState, "modules" | "pendingSpells"> {
  const creature = (id: string, owner: "player1" | "player2", revealed: boolean, score = 3) => ({
    id,
    owner,
    name: id,
    element: "fire" as const,
    baseScore: score,
    currentScore: score,
    revealed,
  });
  return {
    modules: [
      { id: 0, owner: "player1", creatures: [creature("mine-a", "player1", true)], supports: [] },
      { id: 1, owner: "player1", creatures: [creature("mine-b", "player1", true)], supports: [] },
      { id: 2, owner: "player1", creatures: [], supports: [] },
      {
        id: 3,
        owner: "player2",
        creatures: [creature("foe-hidden", "player2", false), creature("foe-big", "player2", true, 7)],
        supports: [],
      },
      { id: 4, owner: "player2", creatures: [creature("foe-small", "player2", true, 2)], supports: [] },
      { id: 5, owner: "player2", creatures: [], supports: [] },
    ],
    pendingSpells: [],
  };
}

describe("getTargetSlots", () => {
  it("asks for an enemy creature for score reduction", () => {
    expect(slotsFor("ember-knight")).toMatchObject([
      { key: "targetCreatureId", kind: "creature", relationship: "enemy" },
    ]);
  });

  it("asks for nothing when the card picks its own targets", () => {
    expect(slotsFor("stone-warden")).toEqual([]);
    expect(slotsFor("tidal-insight")).toEqual([]);
  });

  it("asks for a creature and then a destination module for enemy movement", () => {
    expect(slotsFor("displacement").map((slot) => slot.key)).toEqual([
      "targetCreatureId",
      "destinationModuleId",
    ]);
  });

  it("asks for a sacrifice and a separate enemy target", () => {
    expect(slotsFor("FAL-F07").map((slot) => [slot.key, slot.relationship])).toEqual([
      ["sacrificeCreatureId", "friendly"],
      ["targetCreatureId", "enemy"],
    ]);
  });

  it("asks for two friendly creatures when swapping", () => {
    expect(slotsFor("FAL-A03").map((slot) => slot.key)).toEqual([
      "targetCreatureId",
      "secondaryCreatureId",
    ]);
  });

  it("treats a module lock target as optional", () => {
    expect(slotsFor("FAL-E07")).toMatchObject([{ key: "targetModuleId", optional: true }]);
  });
});

describe("getCandidates", () => {
  const ctx = (chosen = {}) => ({ game: board(), player: "player1" as const, chosen });

  it("offers every enemy creature, including face-down ones", () => {
    const [slot] = slotsFor("ember-knight");
    expect(getCandidates(slot, ctx()).sort()).toEqual(["foe-big", "foe-hidden", "foe-small"]);
  });

  it("only offers face-down creatures for reveal effects", () => {
    const [slot] = slotsFor("drowned-oracle");
    expect(getCandidates(slot, ctx())).toEqual(["foe-hidden"]);
  });

  it("respects the score limit on destroy effects but allows unknown face-down creatures", () => {
    const [slot] = slotsFor("FAL-F02");
    expect(getCandidates(slot, ctx()).sort()).toEqual(["foe-hidden", "foe-small"]);
  });

  it("only offers the opponent's modules as an enemy move destination, not the creature's own", () => {
    const destination = slotsFor("displacement")[1];
    expect(getCandidates(destination, ctx({ targetCreatureId: "foe-small" })).sort()).toEqual([3, 5]);
  });

  it("does not offer a same-module creature as the second half of a swap", () => {
    const second = slotsFor("FAL-A03")[1];
    expect(getCandidates(second, ctx({ targetCreatureId: "mine-a" }))).toEqual(["mine-b"]);
  });
});

describe("findNextSlot", () => {
  it("skips slots that have nothing to pick", () => {
    const empty = { ...board(), modules: board().modules.map((m) => ({ ...m, creatures: [] })) };
    const slots = slotsFor("ember-knight");
    expect(findNextSlot(slots, 0, { game: empty, player: "player1", chosen: {} })).toBe(-1);
    expect(findNextSlot(slots, 0, { game: board(), player: "player1", chosen: {} })).toBe(0);
  });
});
