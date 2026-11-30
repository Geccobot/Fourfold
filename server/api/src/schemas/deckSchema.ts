import { z } from "zod";
import { CARD_REGISTRY } from "@fourfold/game-engine/cards";

export const deckSchema = z
  .object({
    name: z.string().trim().min(1, "Deck name is required"),
    cardIds: z
      .array(z.string().min(1))
      .min(1, "Deck must contain at least one card"),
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

    const duplicates = cardIds.filter(
      (cardId, index) => cardIds.indexOf(cardId) !== index,
    );

    if (duplicates.length > 0) {
      context.addIssue({
        code: "custom",
        path: ["cardIds"],
        message: "Duplicate card IDs are not allowed",
      });
    }
  });