import type { FastifyReply, FastifyRequest } from "fastify";
import { createMatchSchema } from "../schemas/matchSchema.js";
import {
    createMatchService,
    getMatchService,
    getMatchStateService,
} from "../services/matchService.js";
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

    const state = getMatchStateService(matchId);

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

    const { player } = parsed.data;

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
  
    const { player, moduleId, instanceId, targets } = parsed.data;
  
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

    const { player, decisionId, order } = parsed.data;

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
