import { randomInt, randomUUID } from "node:crypto";
import type { PlayerId } from "@fourfold/game-engine/types";
import { createMatchService, hasMatch, type PlayerInfoInput } from "./matchService.js";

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

export function joinLobby(rawCode: string, guestDeck: string[], guest: PlayerInfoInput = {}): Seat {
    const lobby = lobbies.get(normalizeCode(rawCode));

    if (!lobby) throw new OnlineError("No game found with that code.", 404);
    if (lobby.tokens.player2) throw new OnlineError("That game already has two players.", 409);

    const token = randomUUID();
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

export function cancelLobby(rawCode: string, token: string | undefined) {
    const lobby = lobbies.get(normalizeCode(rawCode));

    if (!lobby) throw new OnlineError("No game found with that code.", 404);
    if (!token || lobby.tokens.player1 !== token) {
        throw new OnlineError("Only the host can cancel this game.", 403);
    }
    if (lobby.matchId) throw new OnlineError("The game has already started.", 409);

    lobbies.delete(lobby.code);
}

export const UNJOINED_LOBBY_TTL_MS = 60 * 60_000;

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
