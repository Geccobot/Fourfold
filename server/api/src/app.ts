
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

/**
 * Sites allowed to call the API from a browser. In production the API serves
 * the website itself (same address), so this only matters for development or
 * a frontend hosted elsewhere. Comma-separated, e.g.
 * CORS_ORIGINS=http://localhost:5173,https://my-frontend.example
 */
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

/**
 * The built website (apps/web/dist). In production (NODE_ENV=production) the
 * API serves it, so the whole game lives at one address. WEB_DIST overrides
 * the folder. src/app.ts and the bundled dist/server.js are both three
 * folders below the repo root.
 */
const webDist =
    process.env.WEB_DIST ??
    fileURLToPath(new URL("../../../apps/web/dist/", import.meta.url));

if (process.env.NODE_ENV === "production" && existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist, wildcard: false });

    // Any other page (e.g. /?join=CODE refreshed on a sub-path) gets the app;
    // unknown /api routes still return a JSON 404.
    app.setNotFoundHandler((request, reply) => {
        if (request.method === "GET" && !request.url.startsWith("/api")) {
            return reply.sendFile("index.html");
        }
        return reply.status(404).send({ error: "Not found" });
    });
}

export default app;
