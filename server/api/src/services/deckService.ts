import { prisma } from "@fourfold/database";

export async function getAllDecks() {
    return prisma.deck.findMany({
        include: {
            cards: true,
        },
        orderBy: {
            updatedAt: "desc",
        },
    });
}

export async function createDeck(name: string, cardIds: string[]) {
    return prisma.deck.create({
      data: {
        name,
        cards: {
          create: cardIds.map((cardId, index) => ({
            cardId,
            position: index,
          })),
        },
      },
      include: {
        cards: true,
      },
    });
  }

  export async function getDeckById(id: string) {
    return prisma.deck.findUnique({
      where: {
        id,
      },
      include: {
        cards: {
          orderBy: {
            position: "asc",
          },
        },
      },
    });
  }

  export async function updateDeck(
    id: string,
    name: string,
    cardIds: string[],
  ) {
    return prisma.deck.update({
      where: {
        id,
      },
      data: {
        name,
        cards: {
          deleteMany: {},
          create: cardIds.map((cardId, index) => ({
            cardId,
            position: index,
          })),
        },
      },
      include: {
        cards: true,
      },
    });
  }

  export async function deleteDeck(id: string) {
    return prisma.deck.delete({
      where: {
        id,
      },
    });
  }