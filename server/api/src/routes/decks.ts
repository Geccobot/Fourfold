import type { FastifyPluginAsync } from "fastify";
import { getDecks, postDeck, getDeck, putDeck, deleteDeckController } from "../controllers/deckController.js";

const decksRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", getDecks);
  app.post("/", postDeck);
  app.get("/:id", getDeck);
  app.put("/:id", putDeck);
  app.delete("/:id", deleteDeckController);
};

export default decksRoutes;