import { randomUUID } from "node:crypto";
import { createMatch, getMatchActor, } from "@fourfold/game-engine/match";
import {
    DEFAULT_DECK_RULES,
    SANDBOX_DECK_RULES,
} from "@fourfold/game-engine/deck";
import type { MatchState } from "@fourfold/game-engine/match";
import type { PlayerId } from "@fourfold/game-engine/types";
import { forfeitMatch, passMatchAction } from "@fourfold/game-engine/match";
import { playMatchCard } from "@fourfold/game-engine/match";
import { submitMatchDecision } from "@fourfold/game-engine/match";
import type { EffectTargets } from "@fourfold/game-engine/types";

export interface PlayerInfo {
    name: string;
    deckName: string;
}

export interface PlayerInfoInput {
    name?: string;
    deckName?: string;
}

export const DEFAULT_PLAYER_NAMES: Record<PlayerId, string> = {
    player1: "Player One",
    player2: "Player Two",
};

function playerInfo(player: PlayerId, input: PlayerInfoInput | undefined): PlayerInfo {
    return {
        name: input?.name?.trim() || DEFAULT_PLAYER_NAMES[player],
        deckName: input?.deckName?.trim() ?? "",
    };
}

interface CreateMatchInput {
    player1Deck: string[];
    player2Deck: string[];
    mode: "standard" | "sandbox";
    players?: Partial<Record<PlayerId, PlayerInfoInput>>;
    seats?: Record<PlayerId, string>;
}

interface StoredMatch {
    id: string;
    state: MatchState;
    createdAt: Date;
    lastActivity: number;
    window?: { key: string; startedAt: number };
    players: Record<PlayerId, PlayerInfo>;
    seats?: Record<PlayerId, string>;
    lastSeen?: Partial<Record<PlayerId, number>>;
    left?: Partial<Record<PlayerId, boolean>>;
}

export const PRESENCE_TIMEOUT_MS = 15_000;

export function touchSeat(match: StoredMatch, player: PlayerId, now = Date.now()) {
    if (!match.seats) return;
    match.lastSeen = { ...match.lastSeen, [player]: now };
}

export function leaveMatchService(matchId: string, player: PlayerId) {
    const match = findMatch(matchId);

    if (!match) throw new Error("Match not found.");

    match.left = { ...match.left, [player]: true };
    match.state = forfeitMatch(match.state, player);
    syncWindow(match);

    return match;
}

export class SeatError extends Error {
    constructor(
        message: string,
        readonly statusCode: 401 | 403,
    ) {
        super(message);
    }
}

export function resolveSeat(
    match: StoredMatch,
    token: string | undefined,
    claimed?: PlayerId,
): PlayerId | null {
    if (!match.seats) return claimed ?? null;

    if (!token) throw new SeatError("This is an online match: a player token is required.", 401);

    const seat = (Object.keys(match.seats) as PlayerId[]).find(
        (player) => match.seats![player] === token,
    );

    if (!seat) throw new SeatError("Invalid player token for this match.", 403);
    if (claimed && claimed !== seat) throw new SeatError(`You are ${seat}, not ${claimed}.`, 403);

    return seat;
}

const matches = new Map<string, StoredMatch>();

function findMatch(matchId: string, now = Date.now()): StoredMatch | undefined {
    const match = matches.get(matchId);
    if (match) {
        match.lastActivity = now;
        applyTimeouts(match, now);
    }
    return match;
}

export const TURN_TIME_LIMIT_MS =
    (Number(process.env.TURN_TIME_LIMIT_SECONDS) || 25) * 1000;

function windowKey(state: MatchState): string | null {
    if (state.status === "finished") return null;

    const { game } = state;
    if (game.pendingDecision) return `decision:${game.pendingDecision.id}`;

    const actor = getMatchActor(state);
    return actor ? `${game.round}:${game.turn}:${game.phase}:${actor}` : null;
}

function syncWindow(match: StoredMatch, now = Date.now()) {
    const key = match.seats ? windowKey(match.state) : null;

    if (!key) {
        match.window = undefined;
    } else if (match.window?.key !== key) {
        match.window = { key, startedAt: now };
    }
}

export function applyTimeouts(match: StoredMatch, now = Date.now()) {
    syncWindow(match, now);

    for (let i = 0; i < 1000; i++) {
        const window = match.window;
        if (!window || now < window.startedAt + TURN_TIME_LIMIT_MS) return;

        const ranOutAt = window.startedAt + TURN_TIME_LIMIT_MS;
        const decision = match.state.game.pendingDecision;

        try {
            if (decision) {
                match.state = submitMatchDecision(
                    match.state,
                    decision.player,
                    decision.id,
                    decision.cardInstanceIds,
                );
            } else {
                const actor = getMatchActor(match.state);
                if (!actor) return;
                match.state = passMatchAction(match.state, actor);
            }
        } catch {
            return;
        }

        const key = windowKey(match.state);
        if (key === window.key) return;
        match.window = key ? { key, startedAt: ranOutAt } : undefined;
    }
}

export function hasMatch(matchId: string): boolean {
    return matches.has(matchId);
}

export const FINISHED_MATCH_TTL_MS = 30 * 60_000;
export const IDLE_MATCH_TTL_MS = 2 * 60 * 60_000;

export function sweepMatches(now = Date.now()): number {
    let removed = 0;

    for (const [id, match] of matches) {
        const idle = now - match.lastActivity;
        const finished = match.state.status === "finished";

        if (idle > IDLE_MATCH_TTL_MS || (finished && idle > FINISHED_MATCH_TTL_MS)) {
            matches.delete(id);
            removed++;
        }
    }

    return removed;
}

export function createMatchService(input: CreateMatchInput) {
    const matchId = randomUUID();

    const state = createMatch({
        decks: {
            player1: input.player1Deck,
            player2: input.player2Deck,
        },
        deckRules:
            input.mode === "sandbox"
                ? SANDBOX_DECK_RULES
                : DEFAULT_DECK_RULES,
    });

    const storedMatch: StoredMatch = {
        id: matchId,
        state,
        createdAt: new Date(),
        lastActivity: Date.now(),
        players: {
            player1: playerInfo("player1", input.players?.player1),
            player2: playerInfo("player2", input.players?.player2),
        },
        ...(input.seats
            ? {
                seats: { ...input.seats },
                lastSeen: { player1: Date.now(), player2: Date.now() },
            }
            : {}),
    };

    syncWindow(storedMatch);
    matches.set(matchId, storedMatch);

    return storedMatch;
}

export function getMatchService(matchId: string) {
    return findMatch(matchId) ?? null;
}

export function getMatchStateService(
    matchId: string,
    viewer: PlayerId | null = null,
    now = Date.now(),
) {
    const match = findMatch(matchId, now);

    if (!match) {
        return null;
    }

    const canSee = (player: PlayerId) => !match.seats || viewer === player;

    const decision = match.state.game.pendingDecision;
    const pendingDecision = decision
        ? !canSee(decision.player)
            ? {
                type: decision.type,
                id: decision.id,
                player: decision.player,
                sourceCardId: decision.sourceCardId,
                cardInstanceIds: [],
                cards: [],
            }
            : {
            ...decision,
            cards: decision.cardInstanceIds.map((id) => ({
                id,
                cardId:
                    match.state.players[decision.player].deck.find(
                        (card) => card.id === id,
                    )?.cardId ?? "",
            })),
        }
        : undefined;

    return {
        pendingDecision,
        completedRounds: match.state.completedRounds.map((round) => ({
            round: round.round,
            startingPlayer: round.startingPlayer,
            winner: round.result.winner,
            lanes: round.result.lanes,
            lanesWon: round.result.lanesWon,
            modules: round.finalGame.modules,
            events: round.finalGame.lastTurnEvents,
        })),
        matchId: match.id,
        status: match.state.status,
        round: match.state.game.round,
        turn: match.state.game.turn,
        phase: match.state.game.phase,
        pendingActions: match.state.game.pendingActions.map((action) => ({
            player: action.player,
            phase: action.phase,
            type: action.type,
            moduleId: action.moduleId,
        })),
        lastTurnEvents: match.state.game.lastTurnEvents,
        activePlayer: match.state.game.activePlayer,
        startingPlayer: match.state.startingPlayer,
        roundStartingPlayer: match.state.roundStartingPlayer,
        roundWins: match.state.roundWins,
        online: !!match.seats,
        viewer,
        players: match.players,
        endReason: match.state.endReason ?? null,
        turnTimer: match.window
            ? {
                deadline: match.window.startedAt + TURN_TIME_LIMIT_MS,
                limitMs: TURN_TIME_LIMIT_MS,
                serverNow: now,
            }
            : null,
        presence: match.seats
            ? (Object.fromEntries(
                (["player1", "player2"] as const).map((player) => {
                    const seen = match.lastSeen?.[player];
                    return [
                        player,
                        {
                            left: !!match.left?.[player],
                            connected:
                                !match.left?.[player] &&
                                seen !== undefined &&
                                now - seen < PRESENCE_TIMEOUT_MS,
                        },
                    ];
                }),
            ) as Record<PlayerId, { left: boolean; connected: boolean }>)
            : null,
        hands: {
            player1: canSee("player1") ? match.state.players.player1.hand : [],
            player2: canSee("player2") ? match.state.players.player2.hand : [],
        },
        handCounts: {
            player1: match.state.players.player1.hand.length,
            player2: match.state.players.player2.hand.length,
        },
        winner: match.state.winner,
        modules: match.state.game.modules.map((module) => ({
            ...module,
            creatures: module.creatures.map((creature) =>
                creature.revealed
                    ? creature
                    : {
                        id: creature.id,
                        owner: creature.owner,
                        revealed: false,
                    }
            ),
            supports: module.supports?.map((support) =>
                support.revealed
                    ? support
                    : {
                        id: support.id,
                        owner: support.owner,
                        revealed: false,
                    }
            ),
        })),
        createdAt: match.createdAt,
        pendingSpells: (match.state.game.pendingSpells ?? []).map((spell) =>
            spell.revealed
                ? spell
                : {
                    id: spell.id,
                    owner: spell.owner,
                    moduleId: spell.moduleId,
                    revealed: false,
                },
        ),
    };
}

export function getCurrentMatchActor(matchId: string): PlayerId | null {
    const match = findMatch(matchId);

    if (!match) {
        return null;
    }

    return getMatchActor(match.state);
}

export function passMatchService(
    matchId: string,
    player: PlayerId,
) {
    const match = findMatch(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    match.state = passMatchAction(match.state, player);
    syncWindow(match);

    return match;
}

export function playCardService(
    matchId: string,
    player: PlayerId,
    moduleId: number,
    instanceId: string,
    targets: EffectTargets = {},
) {
    const match = findMatch(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    match.state = playMatchCard(
        match.state,
        player,
        moduleId,
        instanceId,
        targets,
    );
    syncWindow(match);

    return match;
}

export function submitDecisionService(
    matchId: string,
    player: PlayerId,
    decisionId: string,
    order: string[],
) {
    const match = findMatch(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    match.state = submitMatchDecision(
        match.state,
        player,
        decisionId,
        order,
    );
    syncWindow(match);

    return match;
}
