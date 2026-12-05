import { z } from "zod";
import { CARD_REGISTRY } from "@fourfold/game-engine/cards";
import { DEFAULT_DECK_RULES } from "@fourfold/game-engine/deck";

const { deckSize, maxCopies } = DEFAULT_DECK_RULES;

export const deckSchema = z
  .object({
    name: z.string().trim().min(1, "Deck name is required"),
    cardIds: z
      .array(z.string().min(1))
      .length(deckSize, `Deck must contain exactly ${deckSize} cards`),
  })
  .superRefine(({ cardIds }, context) => {
    cardIds.forEach((cardId, index) => {
      if (!(cardId in CARD_REGISTRY)) {
        context.addIssue({
          code: "custom",
          path: ["cardIds", index],
          message: `Unknown card ID: ${cardId}`,
        });
      }
    });

    const counts = new Map<string, number>();
    for (const cardId of cardIds) counts.set(cardId, (counts.get(cardId) ?? 0) + 1);

    for (const [cardId, count] of counts) {
      if (count > maxCopies) {
        context.addIssue({
          code: "custom",
          path: ["cardIds"],
          message: `Deck cannot contain more than ${maxCopies} copies of ${cardId}`,
        });
      }
    }
  });
