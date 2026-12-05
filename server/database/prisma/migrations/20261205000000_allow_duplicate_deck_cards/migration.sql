-- A deck may contain up to 2 copies of a card, so (deckId, cardId) can no
-- longer be the key. Each card is identified by its position in the deck.

-- DropIndex
DROP INDEX "DeckCard_deckId_position_key";

-- AlterTable
ALTER TABLE "DeckCard" DROP CONSTRAINT "DeckCard_pkey",
ADD CONSTRAINT "DeckCard_pkey" PRIMARY KEY ("deckId", "position");
