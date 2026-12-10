import Fastify from "fastify";
import cardsRoutes from "./routes/cards.js";
import databaseRoutes from "./routes/database.js";
import decksRoutes from "./routes/decks.js";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { matchRoutes } from "./routes/matches.js";

const app = Fastify({
    logger: true,
});

export function allowedOrigins(value = process.env.CORS_ORIGINS): string[] {
    const origins = (value ?? "")
        .split(",")
        .map((origin) => origin.trim().replace(/\/$/, ""))
        .filter(Boolean);

    return origins.length ? origins : ["http://localhost:5173"];
}

await app.register(cors, {
    origin: allowedOrigins(),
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

const webDist =
    process.env.WEB_DIST ??
    fileURLToPath(new URL("../../../apps/web/dist/", import.meta.url));

if (process.env.NODE_ENV === "production" && existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist, wildcard: false });

    app.setNotFoundHandler((request, reply) => {
        if (request.method === "GET" && !request.url.startsWith("/api")) {
            return reply.sendFile("index.html");
        }
        return reply.status(404).send({ error: "Not found" });
    });
}

export default app;
