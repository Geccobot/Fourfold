import app from "./app.js";
import { sweepMatches } from "./services/matchService.js";
import { sweepLobbies } from "./services/onlineService.js";

/** Matches and lobbies live in memory: drop old ones every 5 minutes. */
const SWEEP_INTERVAL_MS = 5 * 60_000;

const start = async () => {
    try {
        const port = Number(process.env.PORT) || 3000;

        setInterval(() => {
            const matches = sweepMatches();
            const lobbies = sweepLobbies();
            if (matches || lobbies) app.log.info({ matches, lobbies }, "removed old matches and lobbies");
        }, SWEEP_INTERVAL_MS).unref();

        await app.listen({
            port,
            host: '0.0.0.0',
        });

        console.log(`\x1b[1;36m  Local:  \x1b[4;36mhttp://localhost:${port}\x1b[0m`);
        console.log(`\x1b[1;33m  Health: \x1b[4;33mhttp://localhost:${port}/health\x1b[0m`);


    } catch (error) {
        app.log.error(error);
        process.exit(1);
    }
};

start();