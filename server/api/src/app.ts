
import Fastify from "fastify";
import cardsRoutes from "./routes/cards.js";
import databaseRoutes from "./routes/database.js";
import decksRoutes from "./routes/decks.js";
import cors from "@fastify/cors";
import { matchRoutes } from "./routes/matches.js";

const app = Fastify({
    logger: true,
});

await app.register(cors, {
    origin: "http://localhost:5173",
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

app.register(matchRoutes, {
    prefix: "/api",
});

export default app;
