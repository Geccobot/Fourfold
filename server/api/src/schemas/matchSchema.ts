import { z } from "zod";
import { DEFAULT_DECK_RULES } from "@fourfold/game-engine/deck";

const playerSchema = z.enum(["player1", "player2"]);
const deckIdsSchema = z.array(z.string()).length(
  DEFAULT_DECK_RULES.deckSize,
  `Deck must contain exactly ${DEFAULT_DECK_RULES.deckSize} cards`,
);

export const PLAYER_NAME_MAX = 24;
export const DECK_NAME_MAX = 32;

/** A player's chosen name and deck name. Both optional; blank means the default. */
const playerInfoSchema = z.object({
  name: z.string().trim().max(PLAYER_NAME_MAX, `Names can be at most ${PLAYER_NAME_MAX} characters`).optional(),
  deckName: z.string().trim().max(DECK_NAME_MAX, `Deck names can be at most ${DECK_NAME_MAX} characters`).optional(),
});

export const createMatchSchema = z.object({
  player1Deck: deckIdsSchema,
  player2Deck: deckIdsSchema,
  mode: z.enum(["standard", "sandbox"]).default("standard"),
  players: z
    .object({ player1: playerInfoSchema.optional(), player2: playerInfoSchema.optional() })
    .optional(),
});

// `player` is required in local matches. In online matches the seat token
// decides the player, so it may be left out.
export const passActionSchema = z.object({
  player: playerSchema.optional(),
});

export const playCardSchema = z.object({
  player: playerSchema.optional(),
  moduleId: z.number().int(),
  instanceId: z.string().min(1),
  targets: z.record(z.string(), z.unknown()).optional(),
});

export const submitDecisionSchema = z.object({
  player: playerSchema.optional(),
  decisionId: z.string().min(1),
  order: z.array(z.string().min(1)),
});

export const createOnlineMatchSchema = playerInfoSchema.extend({
  deck: deckIdsSchema,
});

export const joinOnlineMatchSchema = playerInfoSchema.extend({
  deck: deckIdsSchema,
});
