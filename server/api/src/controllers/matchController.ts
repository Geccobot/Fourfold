import type { FastifyReply, FastifyRequest } from "fastify";
import { createMatchSchema } from "../schemas/matchSchema.js";
import {
    createMatchService,
    getMatchService,
    getMatchStateService,
    leaveMatchService,
    resolveSeat,
    SeatError,
    touchSeat,
} from "../services/matchService.js";
import type { PlayerId } from "@fourfold/game-engine/types";

/** Header an online player sends with every request to prove which seat they hold. */
export const PLAYER_TOKEN_HEADER = "x-player-token";

function playerToken(request: FastifyRequest): string | undefined {
    const value = request.headers[PLAYER_TOKEN_HEADER];
    return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * The player making this request: the body's `player` in a local match, the
 * seat token's player in an online match. Sends the error reply and returns
 * null if it cannot be decided.
 */
function actingPlayer(
    request: FastifyRequest,
    reply: FastifyReply,
    matchId: string,
    claimed: PlayerId | undefined,
): PlayerId | null {
    const match = getMatchService(matchId);

    if (!match) {
        reply.status(404).send({ error: "Match not found." });
        return null;
    }

    try {
        const player = resolveSeat(match, playerToken(request), claimed);

        if (!player) {
            reply.status(400).send({ error: "player is required." });
            return null;
        }

        touchSeat(match, player);
        return player;
    } catch (error) {
        if (error instanceof SeatError) {
            reply.status(error.statusCode).send({ error: error.message });
            return null;
        }
        throw error;
    }
}
import { passMatchService } from "../services/matchService.js";
import { passActionSchema, playCardSchema } from "../schemas/matchSchema.js";
import { playCardService } from "../services/matchService.js";
import { submitDecisionSchema } from "../schemas/matchSchema.js";
import { submitDecisionService } from "../services/matchService.js";

export async function createMatchController(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const parsed = createMatchSchema.safeParse(request.body);

    if (!parsed.success) {
        return reply.status(400).send({
            error: "Invalid match request",
            details: parsed.error.issues,
        });
    }

    try {
        const match = createMatchService(parsed.data);

        return reply.status(201).send({
            matchId: match.id,
            status: match.state.status,
            round: match.state.game.round,
            startingPlayer: match.state.startingPlayer,
            roundWins: match.state.roundWins,
            createdAt: match.createdAt,
        });
    } catch (error) {
        return reply.status(400).send({
            error: error instanceof Error ? error.message : "Could not create match",
        });
    }
}

export async function getMatchController(
    request: FastifyRequest<{ Params: { matchId: string } }>,
    reply: FastifyReply,
) {
    const { matchId } = request.params;

    const match = getMatchService(matchId);

    if (!match) {
        return reply.status(404).send({
            error: "Match not found",
        });
    }

    return reply.send({
        matchId: match.id,
        status: match.state.status,
        round: match.state.game.round,
        activePlayer: match.state.game.activePlayer,
        roundWins: match.state.roundWins,
        winner: match.state.winner,
        createdAt: match.createdAt,
    });
}

export async function getMatchStateController(
    request: FastifyRequest<{ Params: { matchId: string } }>,
    reply: FastifyReply,
) {
    const { matchId } = request.params;

    const match = getMatchService(matchId);
    let viewer: PlayerId | null = null;

    if (match?.seats) {
        try {
            viewer = resolveSeat(match, playerToken(request));
            if (viewer) touchSeat(match, viewer);
        } catch (error) {
            if (error instanceof SeatError) {
                return reply.status(error.statusCode).send({ error: error.message });
            }
            throw error;
        }
    }

    const state = getMatchStateService(matchId, viewer);

    if (!state) {
        return reply.status(404).send({
            error: "Match not found",
        });
    }

    return reply.send(state);
}

export async function passActionController(
    request: FastifyRequest<{
        Params: { matchId: string };
    }>,
    reply: FastifyReply,
) {
    const { matchId } = request.params;

    const parsed = passActionSchema.safeParse(request.body);

    if (!parsed.success) {
        return reply.status(400).send({
            error: "Invalid pass request",
            details: parsed.error.issues,
        });
    }

    const player = actingPlayer(request, reply, matchId, parsed.data.player);

    if (!player) return reply;

    try {
        const match = passMatchService(matchId, player);

        return reply.send({
            matchId: match.id,
            status: match.state.status,
            round: match.state.game.round,
            activePlayer: match.state.game.activePlayer,
            roundWins: match.state.roundWins,
            winner: match.state.winner,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Action failed";

        const statusCode = message === "Match not found." ? 404 : 400;

        return reply.status(statusCode).send({
            error: message,
        });
    }
}

export async function playCardController(
    request: FastifyRequest<{
      Params: { matchId: string };
    }>,
    reply: FastifyReply,
  ) {
    const { matchId } = request.params;
  
    const parsed = playCardSchema.safeParse(request.body);
  
    if (!parsed.success) {
      return reply.status(400).send({
        error: "Invalid play-card request",
        details: parsed.error.issues,
      });
    }
  
    const { moduleId, instanceId, targets } = parsed.data;
    const player = actingPlayer(request, reply, matchId, parsed.data.player);

    if (!player) return reply;
  
    try {
      const match = playCardService(
        matchId,
        player,
        moduleId,
        instanceId,
        targets,
      );
  
      return reply.send({
        matchId: match.id,
        status: match.state.status,
        round: match.state.game.round,
        activePlayer: match.state.game.activePlayer,
        roundWins: match.state.roundWins,
        winner: match.state.winner,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Card play failed";
  
      const statusCode = message === "Match not found." ? 404 : 400;
  
      return reply.status(statusCode).send({
        error: message,
      });
    }
  }

export async function submitDecisionController(
    request: FastifyRequest<{
        Params: { matchId: string };
    }>,
    reply: FastifyReply,
) {
    const { matchId } = request.params;

    const parsed = submitDecisionSchema.safeParse(request.body);

    if (!parsed.success) {
        return reply.status(400).send({
            error: "Invalid decision request",
            details: parsed.error.issues,
        });
    }

    const { decisionId, order } = parsed.data;
    const player = actingPlayer(request, reply, matchId, parsed.data.player);

    if (!player) return reply;

    try {
        const match = submitDecisionService(matchId, player, decisionId, order);

        return reply.send({
            matchId: match.id,
            status: match.state.status,
            round: match.state.game.round,
            activePlayer: match.state.game.activePlayer,
            roundWins: match.state.roundWins,
            winner: match.state.winner,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Decision failed";

        const statusCode = message === "Match not found." ? 404 : 400;

        return reply.status(statusCode).send({
            error: message,
        });
    }
}

/** An online player leaves. A match in progress is forfeited to the opponent. */
export async function leaveMatchController(
    request: FastifyRequest<{ Params: { matchId: string } }>,
    reply: FastifyReply,
) {
    const { matchId } = request.params;
    const match = getMatchService(matchId);

    if (!match) return reply.status(404).send({ error: "Match not found." });
    if (!match.seats) return reply.status(400).send({ error: "Only online matches can be left." });

    const player = actingPlayer(request, reply, matchId, undefined);

    if (!player) return reply;

    const updated = leaveMatchService(matchId, player);

    return reply.send({
        matchId: updated.id,
        status: updated.state.status,
        winner: updated.state.winner,
    });
}
