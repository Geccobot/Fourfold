# Fourfold

**A two-player elemental strategy card game built with a custom TypeScript game engine.**

[Play Fourfold](https://fourfold-3znh.onrender.com/) · [Source code](https://github.com/Geccobot/Fourfold)

Fourfold is a full-stack browser game developed as a three-person capstone project at Atlas School. Players build decks, contest three lanes, and manipulate the battlefield through elemental abilities, hidden information, and timed response windows.

The project combines original game design, a reusable rules engine, multiplayer networking, relational database integration, automated testing, and a responsive game interface. It is designed to reward timing, anticipation, and resource management rather than simply playing the highest-scoring card.

> **Project status:** Playable capstone release. The hosted service uses Render's free tier and may take a moment to start after inactivity.

## Table of contents

- [Features](#features)
- [Gameplay](#gameplay)
- [My contributions](#my-contributions)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Game engine](#game-engine)
- [Multiplayer and persistence](#multiplayer-and-persistence)
- [User experience](#user-experience)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Deployment](#deployment)
- [Engineering challenges](#engineering-challenges)
- [Future development](#future-development)

## Features

- Same-device two-player matches and online multiplayer using shareable match codes and invitation links.
- Original 48-card base set across four elemental archetypes.
- Creature, spell, and support cards with distinct effects and interactions.
- Custom 20-card decks, starter decks, catalog search, filtering, sorting, and browser-persisted deck configurations.
- Hidden card information, turn-based response windows, target selection, and ordered effect resolution.
- Lane scoring, round progression, match results, and round breakdowns.
- Online turn timers, session restoration, and opponent presence indicators.
- Animated title screen, card reveals, score changes, and battlefield feedback.
- Original soundtrack, sound effects, persistent audio preferences, and card inspection.
- Responsive desktop and mobile interfaces and an in-game tutorial.

## Gameplay

### The battlefield

The board contains six modules arranged into three contested lanes. Each player owns one module per lane.

```text
                  Player Two
            [ 3 ]   [ 4 ]   [ 5 ]
              |       |       |
            Lane 1  Lane 2  Lane 3
              |       |       |
            [ 0 ]   [ 1 ]   [ 2 ]
                  Player One
```

Creatures contribute score to their owner's module once revealed. Spells manipulate the game state, while supports provide persistent effects. Creature placement is restricted to friendly modules; other card interactions follow their individual targeting rules.

### Match structure

- Each deck contains 20 cards, with at most two copies of an individual card.
- Players begin with five cards and draw additional cards at the beginning of subsequent turns.
- Each turn has three action windows: opening move, opposing response, and final response. A player may play one card or pass during their window.
- Unrevealed cards conceal information until the reveal phase. Effects resolve according to the engine's timing rules.
- The active player alternates between turns. After three turns, the player with the higher score in each lane wins that lane.
- Winning more lanes wins the round. Tied lanes award neither player a lane win, and tied rounds are replayed.
- The first player to win two rounds wins the match.

Cards do not require mana or an equivalent spending resource. Hand management, response timing, positioning, and the opportunity cost of playing a card form the core strategic constraints.

### Elemental archetypes

| Element | Identity | Mechanical emphasis |
| --- | --- | --- |
| Fire | Destruction and sacrifice | Score reduction, sacrifice, offensive effects |
| Water | Knowledge and manipulation | Drawing, discarding, hand and deck manipulation |
| Wind | Movement and disruption | Repositioning, returning cards, manipulating board presence |
| Earth | Resistance and control | Protection, prevention, module lockdown |

The elements are designed around different ways of influencing a match rather than four interchangeable damage types. Legendary cards introduce powerful effects with meaningful trade-offs.

## My contributions

**Austin Nance — Team Lead, Game Engine Developer, and Game Designer**

My primary responsibility was designing and implementing Fourfold's core gameplay systems. I translated the original game concept into a typed, independently testable engine that could be consumed by both the frontend and backend.

My work included:

- Designing the rules, elemental identities, card effects, turn structure, and scoring systems.
- Implementing game state, card instances, module ownership, lane evaluation, round progression, and match completion.
- Building the effect-resolution system, including timing priorities, triggered effects, spell prevention, and interactive decisions.
- Implementing deck validation, card movement, drawing, discard behavior, and resource persistence between rounds.
- Writing automated tests for individual mechanics, edge cases, and interactions between systems.
- Coordinating integration between the game engine, frontend, and backend.
- Contributing a final UI/UX polish pass across the title screen, menus, deck builder, battlefield, and match results.
- Integrating music, sound effects, volume controls, and mobile layout improvements.

### Team collaboration

Fourfold was developed collaboratively, with distinct ownership of major application layers.

| Contributor | Primary responsibility |
| --- | --- |
| Austin Nance | Team leadership, game design, game engine, testing, final experience polish |
| Quincy | Frontend development and game interface integration |
| Chris | Backend development, database integration, and deployment |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Language | TypeScript |
| Frontend | React 18, Vite, CSS, Tailwind CSS |
| Client state | Zustand |
| Data fetching | TanStack Query |
| Animation and icons | Framer Motion, Lucide React |
| Audio | HTMLAudioElement, MP3 assets, browser local storage |
| Game engine | Custom TypeScript package |
| Backend | Node.js, Fastify, Zod |
| Database | PostgreSQL, Prisma ORM, node-postgres |
| Testing | Vitest, React Testing Library, jsdom |
| Infrastructure | Render, Neon, GitHub |
| Audio production | Ableton Live |

## Architecture

Fourfold separates gameplay rules from presentation, networking, and persistence. The frontend and API consume the same engine package instead of maintaining separate implementations of the rules.

```mermaid
flowchart TD
    A[React browser client] --> B[Zustand game state]
    A --> C[TanStack Query]
    A --> D[Audio manager and UI]
    B --> E[Fastify REST API]
    C --> E
    B --> F[Shared TypeScript game engine]
    E --> F
    E --> G[Prisma database package]
    G --> H[(PostgreSQL / Neon)]
    E --> I[Match and lobby state]
```

### Separation of responsibilities

- **Game engine:** Rules, state transitions, card definitions, effect resolution, and scoring.
- **Frontend:** Presentation, player input, targeting interactions, animation, deck editing, and synchronization with the API.
- **API:** Match lifecycle, player requests, validation, session handling, and access to card and deck resources.
- **Database:** Relational storage for decks and their ordered card entries.

This separation allows rules to be tested without a browser or database and reduces the risk of frontend and backend behavior diverging.

## Game engine

The engine is the central technical component of Fourfold. It models gameplay as explicit state transitions rather than embedding rules in UI components.

### State and turn progression

The engine represents players, modules, card instances, pending spells, turn phases, round results, and match progression through typed structures. Actions are evaluated against the current state and produce updated state according to the rules.

```mermaid
flowchart TD
    A[Opening move] --> B[Opposing response]
    B --> C[Final response]
    C --> D[Reveal cards]
    D --> E[Resolve effects]
    E --> F[Evaluate turn and round progression]
    F --> G{Match complete?}
    G -->|No| H[Advance turn or begin next round]
    H --> A
    G -->|Yes| I[Match result]
```

### Effect resolution

Card effects can modify scores, move creatures, draw or discard cards, protect modules, prevent spells, and trigger additional effects. The resolution system distinguishes priority, normal, and delayed effects, preserving play order within equivalent timing groups.

Spell prevention is a separate resolution concern: prevention effects resolve in reverse play order so that prevention itself can be prevented. Prevented spells are discarded without executing their effects, while naturally invalid effects can fizzle without being classified as prevented spells.

Triggered effects use an event-driven queue with a resolution guard to limit runaway chains. Interactive effects such as deck reordering can suspend resolution and resume after a validated player decision.

### Scoring and lifecycle

Lane scores are derived from revealed creatures and their current scores. The engine evaluates lane winners, round winners, tied rounds, match victory, and exhaustion conditions. Battlefield state is cleared between rounds while hand, deck, and discard resources persist according to the game rules.

## Multiplayer and persistence

Online matches use a server-managed match lifecycle with shareable lobby codes. Clients submit actions to the API and poll for updated match state. Player-specific views conceal information that the opposing player should not see, and seat tokens identify online participants.

The application supports reconnecting to an existing session, timed action windows, leaving matches, and lobby cancellation. Same-device play uses the same core game rules.

PostgreSQL stores decks through a relational Prisma schema:

- `Deck`: deck identity, name, and timestamps.
- `DeckCard`: card identifier and position within a deck, linked to its parent deck.

The composite key of deck ID and position allows multiple copies of a card while preserving deck order. Browser-local storage also preserves deck configurations and audio preferences. The database schema does not provide durable match history or user accounts; active match state is managed by the server.

## User experience

The visual direction uses a dark fantasy aesthetic, elemental accents, restrained gold ornamentation, and animated feedback. The interface is designed to communicate game state without overwhelming the player.

The Deck Forge supports catalog filtering and card inspection. The battlefield provides legal-target highlights, concealed cards, animated scores, module status indicators, and a collapsible battle log. Round and match result screens explain the outcome through lane and round breakdowns.

The audio manager separates menu and gameplay music, crossfades between tracks, and preserves independent music and sound-effect settings. Playback begins after user interaction to accommodate browser autoplay restrictions.

Mobile layouts adapt card proportions, navigation, player hands, and the battlefield to smaller touchscreens. Full card descriptions remain available through inspection when previews are shortened. Reduced-motion preferences are respected by the principal UI animations.

## Repository structure

```text
Fourfold/
├── apps/
│   └── web/                 # React/Vite game client
│       └── src/
│           ├── components/  # Cards, battlefield, hands, shared UI
│           ├── pages/       # Title, menus, setup, deck forge, gameplay
│           ├── stores/      # Zustand state
│           ├── services/    # API integration
│           ├── lib/         # Client utilities and audio manager
│           └── Music-SFX/   # Soundtrack and sound effects
├── Packages/
│   └── game-engine/         # Shared rules and card systems
│       └── src/
├── server/
│   ├── api/                 # Fastify API and match management
│   └── database/            # Prisma schema and database client
├── package.json             # Frontend/engine workspace scripts
└── render.yaml              # Production deployment blueprint
```

## Getting started

### Prerequisites

- Node.js 22 and npm (matching the deployment runtime).
- Git.
- A PostgreSQL database for the complete local stack. A dedicated development database is recommended.

### 1. Clone and install

```sh
git clone https://github.com/Geccobot/Fourfold.git
cd Fourfold
npm install
```

### 2. Configure the database

Create `server/database/.env` with your own development connection string:

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
```

From the repository root:

```sh
cd server/database
npm install
npx prisma generate
npx prisma migrate deploy
npm run build
```

Only run migrations against a database you own or are authorized to modify. Never commit real credentials.

### 3. Start the API

From `server/database`:

```sh
cd ../api
npm install
npm run dev
```

The API defaults to port 3000. Check `http://localhost:3000/health` to verify that the service is responding.

### 4. Start the frontend

Open a second terminal at the repository root. Create `apps/web/.env.local` with:

```dotenv
VITE_API_BASE_URL=http://localhost:3000
```

Then run:

```sh
npm run dev
```

Open the URL printed by Vite, typically `http://localhost:5173`.

If Vite selects another port, configure the API's `CORS_ORIGINS` environment variable to include that frontend origin before restarting the API. For example, in PowerShell:

```powershell
$env:CORS_ORIGINS="http://localhost:5173,http://localhost:5174"
npm run dev
```

The bundled card catalog can support frontend catalog development without an API URL, but the full match experience should be tested with the API running.

## Testing

Automated tests are a core part of the development process. They cover engine rules, scoring, card effects, targeting, resolution order, deck behavior, match progression, and client integration.

From the repository root:

```sh
npm run test
npm run typecheck
npm run build
```

The root test command runs Vitest, the typecheck command checks TypeScript project references, and the build command produces the frontend production bundle.

The API also has its own scripts, run from `server/api`:

```sh
npm test -- --run
npm run typecheck
npm run build
```

Manual validation complements automated tests, particularly for cross-device multiplayer, session restoration, hidden information, responsive layouts, and browser audio behavior.

## Deployment

Fourfold is deployed using the Render blueprint in `render.yaml`, with PostgreSQL hosted on Neon.

The deployment builds the frontend, generates and compiles the Prisma database package, and builds the Fastify API. At startup, the service applies database migrations and starts the API, which also serves the built frontend.

The production frontend and API share one origin. `VITE_API_BASE_URL` is set to `/`, and the database connection string is supplied through Render's environment configuration. The `/health` endpoint provides a service health check.

## Engineering challenges

### Composable card interactions

A major challenge was ensuring that independent card effects could interact consistently. Explicit timing groups, prevention rules, event queues, and targeted tests made complex interactions easier to reason about than ad hoc UI-driven rules.

### Shared rules across application layers

Keeping the engine independent of React and Fastify allowed the team to develop presentation and networking alongside gameplay. Typed interfaces provided integration boundaries and a common model of the game state.

### Hidden information and multiplayer synchronization

The interface must present the correct player perspective while concealing unrevealed cards and private decisions. Server-managed match state, player-specific views, and polling provide the foundation for synchronized online play.

### Browser audio and responsive presentation

Large soundtrack files and autoplay restrictions motivated compressed MP3 assets, reusable audio elements, and interaction-based playback. Mobile card layouts required balancing consistent proportions, readable effects, and touch-friendly controls without sacrificing desktop presentation.

## Future development

Potential extensions beyond the capstone scope include:

- Additional card sets and balance tuning informed by playtesting.
- WebSocket-based synchronization as an alternative to polling.
- Persistent accounts, match history, and deck sharing.
- Public matchmaking and ranked play.
- Progressive Web App installation and expanded device testing.
- Expanded accessibility and keyboard-navigation testing.

These are proposed improvements, not claims about currently implemented features.

---

Developed as a collaborative Full-Stack Development capstone at Atlas School, 2026.
