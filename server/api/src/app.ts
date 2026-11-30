
import Fastify from "fastify";
import cardsRoutes from "./routes/cards.js";
import databaseRoutes from "./routes/database.js";
import decksRoutes from "./routes/decks.js";

const app = Fastify({
  logger: true,
});

app.get("/health", async () => {
  return {
    status: "ok",
    service: "fourfold-api",
  };
});

app.register(cardsRoutes, {
  prefix: "/api/cards",
});

app.register(databaseRoutes, {
    prefix: "/api/database",
  });

app.register(decksRoutes, {
    prefix: "/api/decks",
  });

export default app;
