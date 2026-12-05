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
import { submitMatchDecision } from "@fourfold/game-engine/match";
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

    // A card effect can pause the game until a player answers (for example
    // rearranging the top of their deck). The client needs to know, and needs
    // the card ids so it can show the cards in the right order.
    const decision = match.state.game.pendingDecision;
    const pendingDecision = decision
        ? {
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

export function submitDecisionService(
    matchId: string,
    player: PlayerId,
    decisionId: string,
    order: string[],
) {
    const match = matches.get(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    match.state = submitMatchDecision(
        match.state,
        player,
        decisionId,
        order,
    );

    return match;
}
