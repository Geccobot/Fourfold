# Fourfold

Two-player elemental card game. TypeScript monorepo: React frontend, pure-TS rules engine, Fastify API.

## Layout

- `Packages/game-engine` - `@fourfold/game-engine`. All game rules. Pure TS, no I/O. The engine is the source of truth for rules and has ~340 tests.
- `apps/web` - React + Vite + zustand + react-query + framer-motion. **This is the real frontend.** It never runs the engine for gameplay: it calls the API and renders the state the server returns.
- `server/api` - Fastify + zod. Matches are held **in memory** (restart = matches lost). NOT part of the npm workspace; it has its own `package.json` and `npm test`.
- `server/database` - Prisma. After changing `schema.prisma`, run `npx prisma generate` and `npm run build` there (the API imports its `dist`).
- `server/api` production build (`npm run build`) bundles the engine with esbuild (`build.mjs`) because the engine ships `.ts` source; `npm start` runs `dist/server.js`.
- Root `src/` and `tools/engine-sandbox/` - older sandbox UI. Do not edit these when fixing the game UI.

## Commands

- `npm test` (root) - vitest for `Packages/` and `apps/`.
- `npm run typecheck` and `npm run build` (root) - must stay green.
- `cd server/api && npm run dev` - backend on port 3000. `npm test` there runs the server tests.
- `npm run dev` (root) - frontend on http://localhost:5173 (the server's CORS only allows this origin).
- `apps/web/.env` needs `VITE_API_BASE_URL=http://localhost:3000`.

## Game rules that matter when editing

- 6 modules, 3 lanes. Lane `i` is module `i` (player1) vs module `i + 3` (player2). Player1 owns modules 0-2, player2 owns 3-5.
- A deck must be **exactly 20 cards, max 2 copies** of any card.
- A turn has 3 action windows: primary-action (active player), first-response (other player), final-response (active player). Cards are played face down; when the turn resolves everything is revealed and effects run.
- Effects resolve at end of turn using the `targets` the player chose **when playing the card** (`targetCreatureId`, `secondaryCreatureId`, `sacrificeCreatureId`, `targetSupportId`, `targetSpellId`, `targetModuleId`, `destinationModuleId`). A missing target means the effect fizzles ("had no valid ... target"). You can only target things already on the board when the card is played.
- Highest total in a lane wins it; most lanes wins the round; first to 2 round wins takes the match.
- Some effects pause the game with `pendingDecision` (e.g. `reorder-deck`). While it is set, `getCurrentActor` returns null and only a decision submission can proceed.
- Four prebuilt 20-card decks (one per element) are `STARTER_DECKS` in `Packages/game-engine/src/starterDecks.ts`; the deck forge offers them and `DEFAULT_DECK` is the first.
- Base cards live in `Packages/game-engine/src/cards.ts` (8 cards). Alpha cards (`FAL-*`, 48 cards) are in `alphaFire/Water/Wind/Earth.ts` and are registered by `registerAlphaCards()`, which the server calls on startup. The web app gets its catalog from `GET /api/cards`.

## How the frontend works

- `apps/web/src/stores/gameStore.ts` - all match state and actions. Hand cards are converted by `convertHand` (`id` is the instance id, `cardId` is the catalog id).
- `apps/web/src/lib/targeting.ts` - reads a card's effect definitions and works out which targets the player must pick and which are legal. The store's `pendingPlay` drives targeting mode; `Battlefield.tsx` highlights valid targets; `GameScreen.tsx` shows the banner.
- `DecisionPanel.tsx` answers deck-reorder prompts via `POST /api/matches/:id/actions/decision`.
- `RoundSummary.tsx` explains each finished round. The server returns `completedRounds` in the match state, and the store sets `roundSummary` when a new one appears.
- The server hides face-down cards: unrevealed creatures, supports and spells are stripped to `{id, owner, revealed: false}`, and `pendingActions` carries no card ids or targets. Do not leak card identity to the client.
- Two match modes. **Local** (same device): both hands are sent on purpose, and actions name their `player`. **Online** (two devices): a host calls `POST /api/online-matches` and shares the 6-letter code (or `/?join=CODE` link); the guest joins with `POST /api/online-matches/:code/join`, which starts the match. Each seat has a secret token sent as `X-Player-Token`; the server uses it to decide the acting player and only sends that player's hand (`handCounts` for the opponent) and their own deck-reorder cards. Logic: `server/api/src/services/onlineService.ts` and `resolveSeat` in `matchService.ts`.
- Online clients poll the match state every 1.5 s (`refreshOnline`, `ONLINE_POLL_MS`). The seat is kept in `sessionStorage`, so a refresh rejoins and two tabs on one computer can be the two players. Each player has their own deck slot (`decks.player1/player2`) in the store.
- Players can name themselves and their decks (`playerNames`, `deckNames`, `onlineName` in the store, saved in localStorage). Names travel with match creation/joining and come back in the match state as `players: {player1: {name, deckName}, ...}`; components take a `names` prop. Limits: 24 chars for names, 32 for deck names.
- Screens fade in but have **no exit animation**: `AnimatePresence mode="wait"` could hang after a full match (blank page instead of the next screen). Do not reintroduce it around whole screens.
- A second device on the network opens `http://<this machine's IP>:5173`; the app then calls `/api` on the Vite dev server, which proxies it to port 3000 (`vite.config.ts`, `resolveApiUrl` in `services/api.ts`).
- Files in `apps/web` use CRLF line endings; keep them.

## Known issues / open decisions

- `reveal-creature` (Drowned Oracle) happens **when the card is played** (`revealOnPlay` in `engine.ts`), not at end of turn, because every card is flipped at end of turn anyway.
- Locked and protected modules show badges on the board (`lib/moduleStatus.ts`, using the engine's `isModuleLocked`); locked modules can't be clicked.
- Online presence: the server records when each seat last polled (`touchSeat`); after 15 s of silence the opponent sees a "disconnected" banner. `POST /api/matches/:id/leave` forfeits a match in progress (`forfeitMatch`, `endReason: "forfeit"`); `POST /api/online-matches/:code/cancel` lets the host cancel an unjoined game.
- The deck-reorder UI and round summary were verified by tests but still need hands-on play-testing.

## Working style

- Check the engine tests before assuming a rules bug is a frontend bug (and vice versa); the engine is well tested.
- Run `npm test` and `npm run typecheck` before finishing.
