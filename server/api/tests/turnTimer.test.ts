import { beforeAll, describe, expect, it } from "vitest";
import { registerAlphaCards } from "@fourfold/game-engine/registerAlpha";
import {
  createMatchService,
  getMatchService,
  getMatchStateService,
  passMatchService,
  playCardService,
  TURN_TIME_LIMIT_MS,
} from "../src/services/matchService.js";

beforeAll(() => registerAlphaCards());

const DECK = [
  "ember-knight", "scorching-ruin", "drowned-oracle", "tidal-insight", "gale-wanderer",
  "displacement", "stone-warden", "FAL-W02", "FAL-F01", "FAL-F02",
].flatMap((id) => [id, id]);

const other = (player: "player1" | "player2") => (player === "player1" ? "player2" : "player1");

const SEATS = { player1: "token-1", player2: "token-2" };

function start() {
  const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard", seats: SEATS });
  const match = getMatchService(id)!;
  const startedAt = match.window!.startedAt;
  return { id, match, startedAt, active: match.state.game.activePlayer };
}

describe("turn timer (online matches)", () => {
  it("gives the player whose move it is 25 seconds", () => {
    const { id, startedAt } = start();
    const state = getMatchStateService(id, null, startedAt + 1000)!;

    expect(state.turnTimer).toEqual({
      deadline: startedAt + TURN_TIME_LIMIT_MS,
      limitMs: TURN_TIME_LIMIT_MS,
      serverNow: startedAt + 1000,
    });
    expect(state.phase).toBe("primary-action");
  });

  it("passes for a player who runs out of time, and starts the next player's clock", () => {
    const { id, startedAt, active } = start();
    const ranOut = startedAt + TURN_TIME_LIMIT_MS;

    const state = getMatchStateService(id, null, ranOut + 500)!;

    expect(state.phase).toBe("first-response");
    expect(state.turnTimer!.deadline).toBe(ranOut + TURN_TIME_LIMIT_MS);
    expect(getMatchService(id)!.state.game.activePlayer).toBe(active);
  });

  it("restarts the clock when a player acts", () => {
    const { id, match, active } = start();
    match.window!.startedAt -= TURN_TIME_LIMIT_MS - 5_000; // 5 seconds left

    passMatchService(id, active);

    const state = getMatchStateService(id)!;
    expect(state.phase).toBe("first-response");
    expect(state.turnTimer!.deadline - Date.now()).toBeGreaterThan(TURN_TIME_LIMIT_MS - 2000);
  });

  it("catches up on every window that ran out while nobody was looking", () => {
    const { id, startedAt } = start();

    // Three windows of one turn ran out: the turn resolved and turn 2 began.
    const state = getMatchStateService(id, null, startedAt + 3 * TURN_TIME_LIMIT_MS + 1000)!;

    expect(state.turn).toBe(2);
    expect(state.phase).toBe("primary-action");
    expect(state.turnTimer!.deadline).toBe(startedAt + 4 * TURN_TIME_LIMIT_MS);
  });

  it("keeps the deck order when a reorder choice runs out of time", () => {
    const { id, match, active } = start();
    match.state.players[active].hand.push({ id: "many-eyed-1", cardId: "FAL-W02", owner: active });
    playCardService(id, active, active === "player1" ? 0 : 3, "many-eyed-1");
    passMatchService(id, other(active));
    passMatchService(id, active);

    const paused = getMatchService(id)!;
    const decision = paused.state.game.pendingDecision!;
    expect(decision).toBeDefined();
    const kept = [...decision.cardInstanceIds];

    const state = getMatchStateService(id, null, paused.window!.startedAt + TURN_TIME_LIMIT_MS + 10)!;

    expect(state.pendingDecision).toBeUndefined();
    expect(state.turn).toBe(2);
    expect(match.state.players[active].hand.some((card) => card.id === kept[0])).toBe(true);
  });

  it("does not time local (same-device) matches", () => {
    const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard" });
    const later = Date.now() + 10 * TURN_TIME_LIMIT_MS;

    const state = getMatchStateService(id, null, later)!;

    expect(state.turnTimer).toBeNull();
    expect(state.phase).toBe("primary-action");
    expect(state.turn).toBe(1);
  });

  it("stops the clock when the match is over", () => {
    const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard", seats: SEATS });
    getMatchService(id)!.state = { ...getMatchService(id)!.state, status: "finished", winner: "player1" };

    expect(getMatchStateService(id)!.turnTimer).toBeNull();
  });
});
