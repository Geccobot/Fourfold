import type { FastifyReply, FastifyRequest } from "fastify";
import {
  getAllDecks,
  createDeck,
  getDeckById,
  updateDeck,
  deleteDeck
} from "../services/deckService.js";

export async function getDecks(
  _request: FastifyRequest,
  reply: FastifyReply,
) {
  try {
    const decks = await getAllDecks();

    return reply.status(200).send(decks);
  } catch (error) {
    console.error("Error retrieving decks:", error);

    return reply.status(500).send({
      error: "Failed to retrieve decks",
    });
  }
}

export async function postDeck(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  try {
    const { name, cardIds } = request.body as {
      name: string;
      cardIds: string[];
    };

    const deck = await createDeck(name, cardIds);

    return reply.status(201).send(deck);
  } catch (error) {
    console.error("Error creating deck:", error);

    return reply.status(500).send({
      error: "Failed to create deck",
    });
  }
}

export async function getDeck(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  try {
    const { id } = request.params;

    const deck = await getDeckById(id);

    if (!deck) {
      return reply.status(404).send({
        error: "Deck not found",
      });
    }

    return reply.status(200).send(deck);
  } catch (error) {
    console.error("Error retrieving deck:", error);

    return reply.status(500).send({
      error: "Failed to retrieve deck",
    });
  }
}

export async function putDeck(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  try {
    const { id } = request.params;

    const { name, cardIds } = request.body as {
      name: string;
      cardIds: string[];
    };

    const deck = await updateDeck(id, name, cardIds);

    return reply.status(200).send(deck);
  } catch (error) {
    console.error("Error updating deck:", error);

    return reply.status(500).send({
      error: "Failed to update deck",
    });
  }
}

export async function deleteDeckController(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  try {
    const { id } = request.params;

    await deleteDeck(id);

    return reply.status(204).send();
  } catch (error) {
    console.error("Error deleting deck:", error);

    return reply.status(500).send({
      error: "Failed to delete deck",
    });
  }
}