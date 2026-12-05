import { randomUUID } from "node:crypto";
import { createMatch, getMatchActor, } from "@fourfold/game-engine/match";
import {
    DEFAULT_DECK_RULES,
    SANDBOX_DECK_RULES,
} from "@fourfold/game-engine/deck";
import type { MatchState } from "@fourfold/game-engine/match";
import type { PlayerId } from "@fourfold/game-engine/types";
import { passMatchAction } from "@fourfold/game-engine/match";
import { playMatchCard } from "@fourfold/game-engine/match";
import type { EffectTargets } from "@fourfold/game-engine/types";

interface CreateMatchInput {
    player1Deck: string[];
    player2Deck: string[];
    mode: "standard" | "sandbox";
}

interface StoredMatch {
    id: string;
    state: MatchState;
    createdAt: Date;
}

const matches = new Map<string, StoredMatch>();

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
    };

    matches.set(matchId, storedMatch);

    return storedMatch;
}

export function getMatchService(matchId: string) {
    return matches.get(matchId) ?? null;
}

export function getMatchStateService(matchId: string) {
    const match = matches.get(matchId);
    

    if (!match) {
        return null;
    }

    return {
        matchId: match.id,
        status: match.state.status,
        round: match.state.game.round,
        turn: match.state.game.turn,
        phase: match.state.game.phase,
        pendingActions: match.state.game.pendingActions,
        lastTurnEvents: match.state.game.lastTurnEvents,
        activePlayer: match.state.game.activePlayer,
        startingPlayer: match.state.startingPlayer,
        roundStartingPlayer: match.state.roundStartingPlayer,
        roundWins: match.state.roundWins,
        hands: {
            player1: match.state.players.player1.hand,
            player2: match.state.players.player2.hand,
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
        pendingSpells: match.state.game.pendingSpells ?? [],
    };
}

export function getCurrentMatchActor(matchId: string): PlayerId | null {
    const match = matches.get(matchId);

    if (!match) {
        return null;
    }

    return getMatchActor(match.state);
}

export function passMatchService(
    matchId: string,
    player: PlayerId,
) {
    const match = matches.get(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    match.state = passMatchAction(match.state, player);

    return match;
}

export function playCardService(
    matchId: string,
    player: PlayerId,
    moduleId: number,
    instanceId: string,
    targets: EffectTargets = {},
) {
    const match = matches.get(matchId);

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

    return match;
}