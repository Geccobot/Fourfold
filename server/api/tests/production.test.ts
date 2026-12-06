import { describe, expect, it } from "vitest";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";
import { allowedOrigins } from "../src/app.js";
import {
  createMatchService,
  FINISHED_MATCH_TTL_MS,
  getMatchService,
  hasMatch,
  IDLE_MATCH_TTL_MS,
  leaveMatchService,
  sweepMatches,
} from "../src/services/matchService.js";
import {
  createLobby,
  getLobbyStatus,
  joinLobby,
  sweepLobbies,
  UNJOINED_LOBBY_TTL_MS,
} from "../src/services/onlineService.js";

const DECK = [...STARTER_DECKS[0].cards];

describe("cleaning up old matches and lobbies", () => {
  it("drops a finished match after a while, but keeps it long enough to see the result", () => {
    const seats = { player1: "a", player2: "b" };
    const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard", seats });
    leaveMatchService(id, "player2");
    const finishedAt = getMatchService(id)!.lastActivity;

    sweepMatches(finishedAt + FINISHED_MATCH_TTL_MS - 1000);
    expect(hasMatch(id)).toBe(true);

    sweepMatches(finishedAt + FINISHED_MATCH_TTL_MS + 1000);
    expect(hasMatch(id)).toBe(false);
  });

  it("keeps a match in progress while it is being played, and drops it once abandoned", () => {
    const { id } = createMatchService({ player1Deck: DECK, player2Deck: DECK, mode: "standard" });
    const lastUse = getMatchService(id)!.lastActivity; // looking it up counts as use

    sweepMatches(lastUse + FINISHED_MATCH_TTL_MS + 1000);
    expect(hasMatch(id)).toBe(true);

    sweepMatches(lastUse + IDLE_MATCH_TTL_MS + 1000);
    expect(hasMatch(id)).toBe(false);
  });

  it("drops a lobby nobody joined after an hour", () => {
    const seat = createLobby(DECK);

    sweepLobbies(Date.now() + UNJOINED_LOBBY_TTL_MS - 60_000);
    expect(() => getLobbyStatus(seat.code, seat.token)).not.toThrow();

    sweepLobbies(Date.now() + UNJOINED_LOBBY_TTL_MS + 60_000);
    expect(() => getLobbyStatus(seat.code, seat.token)).toThrow(/No game found/);
  });

  it("drops a joined lobby once its match is gone", () => {
    const host = createLobby(DECK);
    const guest = joinLobby(host.code, DECK);

    sweepLobbies();
    expect(() => getLobbyStatus(host.code, host.token)).not.toThrow();

    sweepMatches(Date.now() + IDLE_MATCH_TTL_MS + 1000);
    expect(hasMatch(guest.matchId!)).toBe(false);
    sweepLobbies();
    expect(() => getLobbyStatus(host.code, host.token)).toThrow(/No game found/);
  });
});

describe("allowed browser origins", () => {
  it("defaults to the Vite dev server", () => {
    expect(allowedOrigins(undefined)).toEqual(["http://localhost:5173"]);
    expect(allowedOrigins("")).toEqual(["http://localhost:5173"]);
  });

  it("reads a comma-separated list", () => {
    expect(allowedOrigins(" https://a.example/ , http://localhost:5173")).toEqual([
      "https://a.example",
      "http://localhost:5173",
    ]);
  });
});
