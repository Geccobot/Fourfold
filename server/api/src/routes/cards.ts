
import type { FastifyPluginAsync } from "fastify";
import { CARD_REGISTRY } from "@fourfold/game-engine/cards";
import { registerAlphaCards } from "@fourfold/game-engine/registerAlpha";

registerAlphaCards();

const cardsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => {
    return Object.values(CARD_REGISTRY);
  });
};

export default cardsRoutes;
