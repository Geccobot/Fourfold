import { beforeAll, describe, expect, it } from "vitest";
import { registerAlphaCards } from "@fourfold/game-engine/registerAlpha";
import {
  createMatchService,
  getMatchService,
  getMatchStateService,
  passMatchService,
  playCardService,
  submitDecisionService,
} from "../src/services/matchService.js";

// The server registers the alpha cards when it starts.
beforeAll(() => registerAlphaCards());

// 20 cards, at most 2 copies of each, using the standard deck rules.
const DECK = [
  "ember-knight", "scorching-ruin", "drowned-oracle", "tidal-insight", "gale-wanderer",
  "displacement", "stone-warden", "FAL-W02", "FAL-F01", "FAL-F02",
].flatMap((id) => [id, id]);

function startMatch() {
  const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard" });
  const match = getMatchService(id)!;
  return { id, match, active: match.state.game.activePlayer };
}

describe("match state sent to the client", () => {
  it("pauses on a deck-reorder card, exposes the decision, and resumes once answered", () => {
    const { id, match, active } = startMatch();
    const other = active === "player1" ? "player2" : "player1";
    const moduleId = active === "player1" ? 0 : 3;

    // Put the Many-Eyed creature (reorder the top 3 cards) in the active player's hand.
    match.state.players[active].hand.push({ id: "many-eyed-1", cardId: "FAL-W02", owner: active });

    playCardService(id, active, moduleId, "many-eyed-1");
    passMatchService(id, other); // first response
    passMatchService(id, active); // final response: the turn resolves

    const paused = getMatchStateService(id)!;
    expect(paused.pendingDecision).toBeDefined();
    expect(paused.pendingDecision!.player).toBe(active);
    expect(paused.pendingDecision!.cards).toHaveLength(3);
    expect(paused.pendingDecision!.cards.every((card) => card.cardId !== "")).toBe(true);

    // Nobody can act until the decision is answered.
    expect(() => passMatchService(id, active)).toThrow();

    const reversed = [...paused.pendingDecision!.cardInstanceIds].reverse();
    submitDecisionService(id, active, paused.pendingDecision!.id, reversed);

    const resumed = getMatchStateService(id)!;
    expect(resumed.pendingDecision).toBeUndefined();
    expect(resumed.turn).toBe(2);
    // The next turn drew the first card of the chosen order, and the other two follow it.
    const { hand, deck } = match.state.players[active];
    expect(hand.some((card) => card.id === reversed[0])).toBe(true);
    expect(deck.slice(0, 2).map((card) => card.id)).toEqual(reversed.slice(1));
  });

  it("in an online match, shows the deck-reorder cards only to the deciding player", () => {
    const { id } = createMatchService({
      player1Deck: DECK,
      player2Deck: DECK,
      mode: "standard",
      seats: { player1: "token-1", player2: "token-2" },
    });
    const match = getMatchService(id)!;
    const active = match.state.game.activePlayer;
    const other = active === "player1" ? "player2" : "player1";
    match.state.players[active].hand.push({ id: "many-eyed-1", cardId: "FAL-W02", owner: active });

    playCardService(id, active, active === "player1" ? 0 : 3, "many-eyed-1");
    passMatchService(id, other);
    passMatchService(id, active);

    const decider = getMatchStateService(id, active)!;
    expect(decider.pendingDecision!.cards).toHaveLength(3);

    const opponent = getMatchStateService(id, other)!;
    expect(opponent.pendingDecision!.player).toBe(active);
    expect(opponent.pendingDecision!.cards).toEqual([]);
    expect(opponent.pendingDecision!.cardInstanceIds).toEqual([]);
  });

  it("rejects an invalid deck order", () => {
    const { id, match, active } = startMatch();
    const other = active === "player1" ? "player2" : "player1";
    match.state.players[active].hand.push({ id: "many-eyed-1", cardId: "FAL-W02", owner: active });

    playCardService(id, active, active === "player1" ? 0 : 3, "many-eyed-1");
    passMatchService(id, other);
    passMatchService(id, active);

    const { pendingDecision } = getMatchStateService(id)!;
    expect(() => submitDecisionService(id, active, pendingDecision!.id, ["nope"])).toThrow(/Invalid deck order/);
  });

  it("keeps a finished round so the client can explain the result", () => {
    const { id, match, active } = startMatch();
    const other = active === "player1" ? "player2" : "player1";

    expect(getMatchStateService(id)!.completedRounds).toEqual([]);

    // Three turns of everyone passing ends round 1.
    for (let turn = 0; turn < 3; turn++) {
      passMatchService(id, match.state.game.activePlayer);
      passMatchService(id, match.state.game.activePlayer === "player1" ? "player2" : "player1");
      passMatchService(id, match.state.game.activePlayer);
    }

    const state = getMatchStateService(id)!;
    expect(state.round).toBe(2);
    expect(state.completedRounds).toHaveLength(1);
    expect(state.completedRounds[0]).toMatchObject({ round: 1, winner: null });
    expect(state.completedRounds[0].lanes).toHaveLength(3);
    expect(other).toBeDefined();
  });

  it("does not reveal face-down cards in pendingActions or pendingSpells", () => {
    const { id, match, active } = startMatch();
    const moduleId = active === "player1" ? 0 : 3;
    match.state.players[active].hand.push({ id: "secret-spell", cardId: "scorching-ruin", owner: active });

    playCardService(id, active, moduleId, "secret-spell");

    const state = getMatchStateService(id)!;
    expect(JSON.stringify(state.pendingActions)).not.toContain("scorching-ruin");
    expect(JSON.stringify(state.pendingSpells)).not.toContain("scorching-ruin");
    expect(state.pendingSpells[0]).toMatchObject({ id: "secret-spell", revealed: false });
  });
});
