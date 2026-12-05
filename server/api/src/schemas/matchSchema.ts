import { z } from "zod";
import { DEFAULT_DECK_RULES } from "@fourfold/game-engine/deck";

const playerSchema = z.enum(["player1", "player2"]);
const deckIdsSchema = z.array(z.string()).length(
  DEFAULT_DECK_RULES.deckSize,
  `Deck must contain exactly ${DEFAULT_DECK_RULES.deckSize} cards`,
);

export const createMatchSchema = z.object({
  player1Deck: deckIdsSchema,
  player2Deck: deckIdsSchema,
  mode: z.enum(["standard", "sandbox"]).default("standard"),
});

export const passActionSchema = z.object({
  player: playerSchema,
});

export const playCardSchema = z.object({
  player: playerSchema,
  moduleId: z.number().int(),
  instanceId: z.string().min(1),
  targets: z.record(z.string(), z.unknown()).optional(),
});

export const submitDecisionSchema = z.object({
  player: playerSchema,
  decisionId: z.string().min(1),
  order: z.array(z.string().min(1)),
});
