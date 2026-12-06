import { randomInt, randomUUID } from "node:crypto";
import type { PlayerId } from "@fourfold/game-engine/types";
import { createMatchService, hasMatch, type PlayerInfoInput } from "./matchService.js";

/**
 * Online (two-device) matches.
 *
 * A host creates a lobby with their deck and gets a short join code to share.
 * The match itself is created once a second player joins with their deck.
 * Each seat has a secret token; the client sends it with every request and the
 * server uses it to decide which player is acting and which hand to reveal.
 */

export interface Lobby {
    code: string;
    hostDeck: string[];
    host: PlayerInfoInput;
    tokens: { player1: string; player2?: string };
    matchId?: string;
    createdAt: Date;
}

export interface Seat {
    code: string;
    player: PlayerId;
    token: string;
    matchId?: string;
}

// No 0/O or 1/I/L, so a code read aloud or typed on a phone is unambiguous.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

const lobbies = new Map<string, Lobby>();

function newCode(): string {
    for (;;) {
        const code = Array.from(
            { length: CODE_LENGTH },
            () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
        ).join("");
        if (!lobbies.has(code)) return code;
    }
}

export function normalizeCode(code: string): string {
    return code.trim().toUpperCase();
}

export class OnlineError extends Error {
    constructor(
        message: string,
        readonly statusCode: number,
    ) {
        super(message);
    }
}

/** Open a lobby for the host (player1). */
export function createLobby(hostDeck: string[], host: PlayerInfoInput = {}): Seat {
    const lobby: Lobby = {
        code: newCode(),
        hostDeck,
        host,
        tokens: { player1: randomUUID() },
        createdAt: new Date(),
    };
    lobbies.set(lobby.code, lobby);
    return { code: lobby.code, player: "player1", token: lobby.tokens.player1 };
}

/** Take the second seat and start the match. The engine validates both decks. */
export function joinLobby(rawCode: string, guestDeck: string[], guest: PlayerInfoInput = {}): Seat {
    const lobby = lobbies.get(normalizeCode(rawCode));

    if (!lobby) throw new OnlineError("No game found with that code.", 404);
    if (lobby.tokens.player2) throw new OnlineError("That game already has two players.", 409);

    const token = randomUUID();
    // Throws (and leaves the lobby open) if either deck is illegal.
    const match = createMatchService({
        player1Deck: lobby.hostDeck,
        player2Deck: guestDeck,
        mode: "standard",
        players: { player1: lobby.host, player2: guest },
        seats: { player1: lobby.tokens.player1, player2: token },
    });

    lobby.tokens.player2 = token;
    lobby.matchId = match.id;

    return { code: lobby.code, player: "player2", token, matchId: match.id };
}

/** Where a seat's lobby stands: still waiting for an opponent, or started. */
export function getLobbyStatus(rawCode: string, token: string | undefined) {
    const lobby = lobbies.get(normalizeCode(rawCode));

    if (!lobby) throw new OnlineError("No game found with that code.", 404);

    const player = (Object.keys(lobby.tokens) as PlayerId[]).find(
        (seat) => token && lobby.tokens[seat] === token,
    );

    if (!player) throw new OnlineError("You are not a player in this game.", 403);

    return {
        code: lobby.code,
        player,
        status: lobby.matchId ? ("started" as const) : ("waiting" as const),
        matchId: lobby.matchId ?? null,
    };
}

/** The host gives up waiting: the code stops working. Only the host can cancel. */
export function cancelLobby(rawCode: string, token: string | undefined) {
    const lobby = lobbies.get(normalizeCode(rawCode));

    if (!lobby) throw new OnlineError("No game found with that code.", 404);
    if (!token || lobby.tokens.player1 !== token) {
        throw new OnlineError("Only the host can cancel this game.", 403);
    }
    if (lobby.matchId) throw new OnlineError("The game has already started.", 409);

    lobbies.delete(lobby.code);
}

/** A game nobody joins within this time is dropped and its code freed. */
export const UNJOINED_LOBBY_TTL_MS = 60 * 60_000;

/** Drop lobbies nobody joined, and lobbies whose match is gone. Returns how many. */
export function sweepLobbies(now = Date.now()): number {
    let removed = 0;

    for (const [code, lobby] of lobbies) {
        const stale = lobby.matchId
            ? !hasMatch(lobby.matchId)
            : now - lobby.createdAt.getTime() > UNJOINED_LOBBY_TTL_MS;

        if (stale) {
            lobbies.delete(code);
            removed++;
        }
    }

    return removed;
}
