import type { FastifyReply, FastifyRequest } from "fastify";
import { validateDeck } from "@fourfold/game-engine/deck";
import {
    createOnlineMatchSchema,
    joinOnlineMatchSchema,
} from "../schemas/matchSchema.js";
import {
    cancelLobby,
    createLobby,
    getLobbyStatus,
    joinLobby,
    OnlineError,
} from "../services/onlineService.js";
import { PLAYER_TOKEN_HEADER } from "./matchController.js";

function sendError(reply: FastifyReply, error: unknown, fallback: string) {
    if (error instanceof OnlineError) {
        return reply.status(error.statusCode).send({ error: error.message });
    }
    return reply.status(400).send({
        error: error instanceof Error ? error.message : fallback,
    });
}

/** Host a game: returns the join code to share and the host's seat token. */
export async function createOnlineMatchController(
    request: FastifyRequest,
    reply: FastifyReply,
) {
    const parsed = createOnlineMatchSchema.safeParse(request.body);

    if (!parsed.success) {
        return reply.status(400).send({
            error: "Invalid online match request",
            details: parsed.error.issues,
        });
    }

    try {
        // Check the host's deck now, rather than when someone tries to join.
        const { deck, name, deckName } = parsed.data;
        validateDeck(deck);
        return reply.status(201).send(createLobby(deck, { name, deckName }));
    } catch (error) {
        return sendError(reply, error, "Could not create the game");
    }
}

/** Join a hosted game with a code: starts the match and returns the guest's seat token. */
export async function joinOnlineMatchController(
    request: FastifyRequest<{ Params: { code: string } }>,
    reply: FastifyReply,
) {
    const parsed = joinOnlineMatchSchema.safeParse(request.body);

    if (!parsed.success) {
        return reply.status(400).send({
            error: "Invalid join request",
            details: parsed.error.issues,
        });
    }

    try {
        const { deck, name, deckName } = parsed.data;
        return reply.send(joinLobby(request.params.code, deck, { name, deckName }));
    } catch (error) {
        return sendError(reply, error, "Could not join the game");
    }
}

/** Polled by the host while waiting: has an opponent joined yet? */
export async function getOnlineMatchController(
    request: FastifyRequest<{ Params: { code: string } }>,
    reply: FastifyReply,
) {
    const token = request.headers[PLAYER_TOKEN_HEADER];

    try {
        return reply.send(
            getLobbyStatus(request.params.code, typeof token === "string" ? token : undefined),
        );
    } catch (error) {
        return sendError(reply, error, "Could not load the game");
    }
}

/** The host cancels a game nobody has joined yet. */
export async function cancelOnlineMatchController(
    request: FastifyRequest<{ Params: { code: string } }>,
    reply: FastifyReply,
) {
    const token = request.headers[PLAYER_TOKEN_HEADER];

    try {
        cancelLobby(request.params.code, typeof token === "string" ? token : undefined);
        return reply.status(204).send();
    } catch (error) {
        return sendError(reply, error, "Could not cancel the game");
    }
}
