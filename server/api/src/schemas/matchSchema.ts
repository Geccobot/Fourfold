import { z } from "zod";

export const createMatchSchema = z.object({
  player1Deck: z.array(z.string()).length(20),
  player2Deck: z.array(z.string()).length(20),
  mode: z.enum(["standard", "sandbox"]).default("standard"),
});

export const playCardSchema = z.object({
    player: z.enum(["player1", "player2"]),
    moduleId: z.number().int(),
    instanceId: z.string().min(1),
    targets: z.record(z.string(), z.unknown()).optional(),
  });