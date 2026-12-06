import { describe, expect, it } from "vitest";
import app from "../src/app.js";
import { getMatchStateService, PRESENCE_TIMEOUT_MS } from "../src/services/matchService.js";
import { STARTER_DECKS } from "@fourfold/game-engine/starterDecks";

const HOST_DECK = [...STARTER_DECKS[0].cards];
const GUEST_DECK = [...STARTER_DECKS[3].cards];

async function host() {
  const response = await app.inject({ method: "POST", url: "/api/online-matches", payload: { deck: HOST_DECK } });
  expect(response.statusCode).toBe(201);
  return response.json() as { code: string; token: string; player: string };
}

async function hostAndJoin() {
  const hostSeat = await host();
  const response = await app.inject({
    method: "POST",
    url: `/api/online-matches/${hostSeat.code.toLowerCase()}/join`,
    payload: { deck: GUEST_DECK },
  });
  expect(response.statusCode).toBe(200);
  const guestSeat = response.json() as { code: string; token: string; player: string; matchId: string };
  return { hostSeat, guestSeat, matchId: guestSeat.matchId };
}

function getState(matchId: string, token?: string) {
  return app.inject({
    method: "GET",
    url: `/api/matches/${matchId}/state`,
    headers: token ? { "x-player-token": token } : {},
  });
}

describe("online matches", () => {
  it("hosts a lobby that waits for an opponent", async () => {
    const seat = await host();

    expect(seat.player).toBe("player1");
    expect(seat.code).toMatch(/^[A-Z2-9]{6}$/);

    const status = await app.inject({
      method: "GET",
      url: `/api/online-matches/${seat.code}`,
      headers: { "x-player-token": seat.token },
    });
    expect(status.json()).toMatchObject({ status: "waiting", player: "player1", matchId: null });
  });

  it("rejects hosting with an illegal deck", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/online-matches",
      payload: { deck: [...HOST_DECK.slice(0, 19), HOST_DECK[0]] },
    });
    expect(response.statusCode).toBe(400);
  });

  it("starts the match when a second player joins, and tells the host", async () => {
    const { hostSeat, guestSeat, matchId } = await hostAndJoin();

    expect(guestSeat.player).toBe("player2");

    const status = await app.inject({
      method: "GET",
      url: `/api/online-matches/${hostSeat.code}`,
      headers: { "x-player-token": hostSeat.token },
    });
    expect(status.json()).toMatchObject({ status: "started", matchId });
  });

  it("refuses a third player and unknown codes", async () => {
    const { hostSeat } = await hostAndJoin();

    const third = await app.inject({
      method: "POST",
      url: `/api/online-matches/${hostSeat.code}/join`,
      payload: { deck: GUEST_DECK },
    });
    expect(third.statusCode).toBe(409);

    const unknown = await app.inject({
      method: "POST",
      url: "/api/online-matches/ZZZZZZ/join",
      payload: { deck: GUEST_DECK },
    });
    expect(unknown.statusCode).toBe(404);
  });

  it("shows each player only their own hand", async () => {
    const { hostSeat, guestSeat, matchId } = await hostAndJoin();

    const hostView = (await getState(matchId, hostSeat.token)).json();
    expect(hostView.viewer).toBe("player1");
    expect(hostView.online).toBe(true);
    expect(hostView.hands.player1.length).toBeGreaterThan(0);
    expect(hostView.hands.player2).toEqual([]);
    expect(hostView.handCounts.player2).toBeGreaterThan(0);

    const guestView = (await getState(matchId, guestSeat.token)).json();
    expect(guestView.hands.player1).toEqual([]);
    expect(guestView.hands.player2.length).toBeGreaterThan(0);
  });

  it("requires a valid token to read or act in an online match", async () => {
    const { hostSeat, guestSeat, matchId } = await hostAndJoin();

    expect((await getState(matchId)).statusCode).toBe(401);
    expect((await getState(matchId, "not-a-token")).statusCode).toBe(403);

    const state = (await getState(matchId, hostSeat.token)).json();
    const active = state.activePlayer as "player1" | "player2";
    const [activeToken, otherToken] =
      active === "player1" ? [hostSeat.token, guestSeat.token] : [guestSeat.token, hostSeat.token];

    // The other player cannot act as the active one by claiming their seat.
    const impersonation = await app.inject({
      method: "POST",
      url: `/api/matches/${matchId}/actions/pass`,
      headers: { "x-player-token": otherToken },
      payload: { player: active },
    });
    expect(impersonation.statusCode).toBe(403);

    // With the right token no `player` is needed.
    const pass = await app.inject({
      method: "POST",
      url: `/api/matches/${matchId}/actions/pass`,
      headers: { "x-player-token": activeToken },
      payload: {},
    });
    expect(pass.statusCode).toBe(200);
  });

  it("shows both players each other's chosen names and deck names", async () => {
    const hostSeat = (
      await app.inject({
        method: "POST",
        url: "/api/online-matches",
        payload: { deck: HOST_DECK, name: "  Ana  ", deckName: "Inferno" },
      })
    ).json();
    const guestSeat = (
      await app.inject({
        method: "POST",
        url: `/api/online-matches/${hostSeat.code}/join`,
        payload: { deck: GUEST_DECK, name: "Ben" },
      })
    ).json();

    const view = (await getState(guestSeat.matchId, guestSeat.token)).json();
    expect(view.players).toEqual({
      player1: { name: "Ana", deckName: "Inferno" },
      player2: { name: "Ben", deckName: "" },
    });
  });

  it("uses default names when none are given, and rejects names that are too long", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/matches",
      payload: { player1Deck: HOST_DECK, player2Deck: GUEST_DECK, players: { player2: { name: "Ben" } } },
    });
    const state = (await getState(created.json().matchId)).json();
    expect(state.players.player1.name).toBe("Player One");
    expect(state.players.player2.name).toBe("Ben");

    const tooLong = await app.inject({
      method: "POST",
      url: "/api/online-matches",
      payload: { deck: HOST_DECK, name: "x".repeat(25) },
    });
    expect(tooLong.statusCode).toBe(400);
  });

  it("leaving a match in progress forfeits it to the opponent", async () => {
    const { hostSeat, guestSeat, matchId } = await hostAndJoin();

    const leave = await app.inject({
      method: "POST",
      url: `/api/matches/${matchId}/leave`,
      headers: { "x-player-token": guestSeat.token },
    });
    expect(leave.statusCode).toBe(200);

    const hostView = (await getState(matchId, hostSeat.token)).json();
    expect(hostView).toMatchObject({ status: "finished", winner: "player1", endReason: "forfeit" });
    expect(hostView.presence.player2).toEqual({ left: true, connected: false });
  });

  it("needs a seat token to leave", async () => {
    const { matchId } = await hostAndJoin();
    const leave = await app.inject({ method: "POST", url: `/api/matches/${matchId}/leave` });

    expect(leave.statusCode).toBe(401);
  });

  it("reports a player as disconnected once they stop checking in", async () => {
    const { hostSeat, guestSeat, matchId } = await hostAndJoin();
    await getState(matchId, hostSeat.token);
    await getState(matchId, guestSeat.token);

    expect(getMatchStateService(matchId, "player1")!.presence!.player2.connected).toBe(true);

    const later = Date.now() + PRESENCE_TIMEOUT_MS + 1000;
    expect(getMatchStateService(matchId, "player1", later)!.presence!.player2).toEqual({
      left: false,
      connected: false,
    });
  });

  it("lets only the host cancel a game nobody has joined", async () => {
    const seat = await host();

    const stranger = await app.inject({
      method: "POST",
      url: `/api/online-matches/${seat.code}/cancel`,
      headers: { "x-player-token": "someone-else" },
    });
    expect(stranger.statusCode).toBe(403);

    const cancel = await app.inject({
      method: "POST",
      url: `/api/online-matches/${seat.code}/cancel`,
      headers: { "x-player-token": seat.token },
    });
    expect(cancel.statusCode).toBe(204);

    const join = await app.inject({
      method: "POST",
      url: `/api/online-matches/${seat.code}/join`,
      payload: { deck: GUEST_DECK },
    });
    expect(join.statusCode).toBe(404);
  });

  it("leaves local matches unchanged: both hands visible, no token needed", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/matches",
      payload: { player1Deck: HOST_DECK, player2Deck: GUEST_DECK },
    });
    const state = (await getState(created.json().matchId)).json();

    expect(state.online).toBe(false);
    expect(state.hands.player1.length).toBeGreaterThan(0);
    expect(state.hands.player2.length).toBeGreaterThan(0);
  });
});
