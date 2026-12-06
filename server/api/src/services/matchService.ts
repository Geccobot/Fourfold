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

/** What players call themselves and their decks. Shown to both players. */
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
    /** Online matches only: the secret token of each player's seat. */
    seats?: Record<PlayerId, string>;
}

interface StoredMatch {
    id: string;
    state: MatchState;
    createdAt: Date;
    /** Last time anyone looked at or acted in this match (ms since epoch). */
    lastActivity: number;
    /** Whose move it is and when their clock started (see TURN_TIME_LIMIT_MS). */
    window?: { key: string; startedAt: number };
    players: Record<PlayerId, PlayerInfo>;
    /**
     * Set for online (two-device) matches. Each request must then carry a
     * seat token, which decides the acting player and which hand is shown.
     * Local (same-device) matches have no seats and show both hands.
     */
    seats?: Record<PlayerId, string>;
    /** Online only: when each seat last made a request (ms since epoch). */
    lastSeen?: Partial<Record<PlayerId, number>>;
    /** Online only: seats whose player chose to leave. */
    left?: Partial<Record<PlayerId, boolean>>;
}

/**
 * Online clients ask for the match state every 1.5 s. A seat silent for this
 * long has probably closed the page or lost its connection. Browsers slow
 * timers in hidden tabs, so this is generous.
 */
export const PRESENCE_TIMEOUT_MS = 15_000;

/** Note that this seat just made a request. */
export function touchSeat(match: StoredMatch, player: PlayerId, now = Date.now()) {
    if (!match.seats) return;
    match.lastSeen = { ...match.lastSeen, [player]: now };
}

/**
 * An online player leaves on purpose. A match still in progress is forfeited
 * to the opponent; a finished one is left as it is.
 */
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

/**
 * Which player is making this request. Local matches trust the body's
 * `player`. Online matches require a seat token; the token decides the player,
 * and a body `player` that disagrees with it is refused.
 */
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

/** Look a match up for a request, noting that it is still in use. */
function findMatch(matchId: string, now = Date.now()): StoredMatch | undefined {
    const match = matches.get(matchId);
    if (match) {
        match.lastActivity = now;
        applyTimeouts(match, now);
    }
    return match;
}

// ---------- Turn timer ----------

/**
 * In online matches, each action window (play, response, final response) and
 * each deck-reorder choice must be answered within this time (45 s, or TURN_TIME_LIMIT_SECONDS), or the server answers for the
 * player: it passes, or keeps the deck order as it is.
 */
export const TURN_TIME_LIMIT_MS =
    (Number(process.env.TURN_TIME_LIMIT_SECONDS) || 45) * 1000;

/** Identifies whose move it is right now. When it changes, the clock restarts. */
function windowKey(state: MatchState): string | null {
    if (state.status === "finished") return null;

    const { game } = state;
    if (game.pendingDecision) return `decision:${game.pendingDecision.id}`;

    const actor = getMatchActor(state);
    return actor ? `${game.round}:${game.turn}:${game.phase}:${actor}` : null;
}

/**
 * Start the clock when a new window opens (call after every change to the
 * match). Only online matches are timed: players sharing a device can take
 * their time.
 */
function syncWindow(match: StoredMatch, now = Date.now()) {
    const key = match.seats ? windowKey(match.state) : null;

    if (!key) {
        match.window = undefined;
    } else if (match.window?.key !== key) {
        match.window = { key, startedAt: now };
    }
}

/**
 * Answer every window whose time ran out. Checked whenever the match is
 * looked up, so nothing runs in the background. If nobody was around for a
 * while, each window is timed from when the previous one ran out.
 */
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
            return; // never let the timer break a match
        }

        const key = windowKey(match.state);
        if (key === window.key) return; // nothing moved on: stop rather than loop
        match.window = key ? { key, startedAt: ranOutAt } : undefined;
    }
}

/** Whether a match is still stored (without counting as activity). */
export function hasMatch(matchId: string): boolean {
    return matches.has(matchId);
}

/** A finished match is kept this long so both players can see the result. */
export const FINISHED_MATCH_TTL_MS = 30 * 60_000;
/** A match nobody has touched for this long was abandoned. */
export const IDLE_MATCH_TTL_MS = 2 * 60 * 60_000;

/**
 * Matches live in memory, so old ones must be dropped or the server slowly
 * runs out of memory. Returns how many were removed.
 */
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
                // Both players are here when the match starts (the guest just joined).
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

/**
 * The match as one client may see it. `viewer` is the seat asking (online
 * matches) or null (local matches, where both players share the screen and
 * both hands are shown). An online viewer never receives the opponent's hand
 * or the cards in the opponent's deck-reorder decision.
 */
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

    // A card effect can pause the game until a player answers (for example
    // rearranging the top of their deck). The client needs to know, and needs
    // the card ids so it can show the cards in the right order.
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
        // Finished rounds, so the client can explain why a round was won.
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
        // Face-down plays must not reveal which card was played or its targets.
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
        // When the current player's time runs out. serverNow lets the client
        // correct for its own clock being off.
        turnTimer: match.window
            ? {
                deadline: match.window.startedAt + TURN_TIME_LIMIT_MS,
                limitMs: TURN_TIME_LIMIT_MS,
                serverNow: now,
            }
            : null,
        // Online only: whether each player is still here, so the other one
        // can be told when their opponent has gone quiet or left.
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
