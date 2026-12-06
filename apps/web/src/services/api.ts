import { CARD_CATALOG } from "../data/cards";
import type { CardDefinition } from "@fourfold/game-engine/types";
import type {
  EffectTargets,
  GameState,
  LaneResult,
  PendingDecision,
  ResolutionEvent,
} from "@fourfold/game-engine/types";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Where the API lives. `VITE_API_BASE_URL` usually points at
 * http://localhost:3000, which only works on the machine running the server.
 * A second device on the network opens the app at this machine's address, so
 * there the app calls its own origin and the Vite dev server forwards `/api`
 * to the backend (see vite.config.ts). An empty string means "same origin".
 */
export function resolveApiUrl(
  configured: string | undefined,
  pageHost: string | undefined,
): string | undefined {
  if (configured === undefined) return undefined;

  const base = configured.replace(/\/$/, "");

  try {
    const { hostname } = new URL(base);
    if (pageHost && LOCAL_HOSTS.includes(hostname) && !LOCAL_HOSTS.includes(pageHost)) {
      return "";
    }
  } catch {
    // Not an absolute URL (e.g. "" or "/"): use it as a relative base.
  }

  return base;
}

const API_URL = resolveApiUrl(
  import.meta.env.VITE_API_BASE_URL,
  typeof window === "undefined" ? undefined : window.location.hostname,
);

/** Base for match requests: the configured API, or this origin via the dev proxy. */
const MATCH_API_URL = API_URL ?? "";

// ---------- Online seat token ----------

let playerToken: string | null = null;

/** In an online match, every request carries the player's secret seat token. */
export function setPlayerToken(token: string | null) {
  playerToken = token;
}

function requestHeaders(json: boolean): Record<string, string> {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    ...(playerToken ? { "X-Player-Token": playerToken } : {}),
  };
}

export async function fetchCardCatalog(): Promise<CardDefinition[]> {
  if (API_URL === undefined) {
    return CARD_CATALOG;
  }

  const response = await fetch(`${API_URL}/api/cards`);

  if (!response.ok) {
    throw new Error(`Could not load cards (${response.status}).`);
  }

  return response.json() as Promise<CardDefinition[]>;
}

// ---------- Match API ----------

export type PlayerId = "player1" | "player2";

/** What a player calls themselves and their deck. Blank means the default. */
export interface PlayerInfo {
  name: string;
  deckName: string;
}

export interface CreateMatchInput {
  player1Deck: string[];
  player2Deck: string[];
  mode?: "standard" | "sandbox";
  players?: Partial<Record<PlayerId, Partial<PlayerInfo>>>;
}

export interface CreatedMatch {
  matchId: string;
  status: string;
  round: number;
  startingPlayer: PlayerId;
  roundWins: Record<PlayerId, number>;
  createdAt: string;
}

export async function createMatch(
  input: CreateMatchInput,
): Promise<CreatedMatch> {
  const response = await fetch(`${MATCH_API_URL}/api/matches`, {
    method: "POST",
    headers: requestHeaders(true),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(error?.error ?? `Could not create match (${response.status}).`);
  }

  return response.json() as Promise<CreatedMatch>;
}

export async function fetchMatchState(
  matchId: string
): Promise<MatchStateResponse> {
  const response = await fetch(`${MATCH_API_URL}/api/matches/${matchId}/state`, {
    headers: requestHeaders(false),
  });

  if (!response.ok) {
    throw new Error(`Could not load match state (${response.status}).`);
  }

  return response.json() as Promise<MatchStateResponse>;
}

export async function passTurn(
  matchId: string,
  player: PlayerId,
) {
  const response = await fetch(
    `${MATCH_API_URL}/api/matches/${matchId}/actions/pass`,
    {
      method: "POST",
      headers: requestHeaders(true),
      body: JSON.stringify({ player }),
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(error?.error ?? `Could not pass turn (${response.status}).`);
  }

  return response.json();
}

export interface PlayCardInput {
  player: PlayerId;
  moduleId: number;
  instanceId: string;
  targets?: EffectTargets;
}

export async function playCard(
  matchId: string,
  input: PlayCardInput,
) {
  const response = await fetch(
    `${MATCH_API_URL}/api/matches/${matchId}/actions/play-card`,
    {
      method: "POST",
      headers: requestHeaders(true),
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(error?.error ?? `Could not play card (${response.status}).`);
  }

  return response.json();
}
export interface MatchCard {
  id: string;
  cardId: string;
  owner: PlayerId;
}

/** A paused effect waiting for a player's answer (e.g. rearranging the top of the deck). */
export type PendingDecisionView = PendingDecision & {
  cards: { id: string; cardId: string }[];
};

/** A finished round, kept so the client can explain how it was decided. */
export interface CompletedRoundView {
  round: number;
  startingPlayer: PlayerId;
  winner: PlayerId | null;
  lanes: LaneResult[];
  lanesWon: Record<PlayerId, number>;
  modules: GameState["modules"];
  events: ResolutionEvent[];
}

export interface MatchStateResponse {
  pendingDecision?: PendingDecisionView;
  completedRounds: CompletedRoundView[];
  matchId: string;
  status: string;
  round: number;
  turn: number;
  phase: GameState["phase"];
  activePlayer: PlayerId;
  startingPlayer: PlayerId;
  roundStartingPlayer: PlayerId;
  roundWins: Record<PlayerId, number>;
  winner: PlayerId | null;
  /** In an online match the opponent's hand is empty: only its size is sent. */
  hands: Record<PlayerId, MatchCard[]>;
  handCounts?: Record<PlayerId, number>;
  /** True for a two-device match. */
  online?: boolean;
  /** The seat this state was prepared for (online), or null (local). */
  viewer?: PlayerId | null;
  /** Each player's name and deck name. */
  players?: Record<PlayerId, PlayerInfo>;
  /** Why the match ended, once it has ("forfeit" when a player left). */
  endReason?: "round-victory" | "resource-exhaustion" | "mutual-exhaustion" | "forfeit" | null;
  /** Online only: whether each player is still connected, or chose to leave. */
  presence?: Record<PlayerId, { connected: boolean; left: boolean }> | null;
  /**
   * When the current move's time runs out (ms since epoch, server clock);
   * then the server passes for that player. serverNow is the server's clock
   * when it answered, to correct for this device's clock being off.
   */
  turnTimer?: { deadline: number; limitMs: number; serverNow: number } | null;
  modules: GameState["modules"];
  pendingActions: GameState["pendingActions"];
  lastTurnEvents: GameState["lastTurnEvents"];
  createdAt: string;
  pendingSpells: NonNullable<GameState["pendingSpells"]>;
}

export interface SubmitDecisionInput {
  player: PlayerId;
  decisionId: string;
  order: string[];
}

export async function submitDecision(
  matchId: string,
  input: SubmitDecisionInput,
) {
  const response = await fetch(
    `${MATCH_API_URL}/api/matches/${matchId}/actions/decision`,
    {
      method: "POST",
      headers: requestHeaders(true),
      body: JSON.stringify(input),
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(error?.error ?? `Could not submit decision (${response.status}).`);
  }

  return response.json();
}

// ---------- Online (two-device) matches ----------

export interface OnlineSeat {
  code: string;
  player: PlayerId;
  token: string;
  matchId?: string;
}

export interface OnlineStatus {
  code: string;
  player: PlayerId;
  status: "waiting" | "started";
  matchId: string | null;
}

async function readError(response: Response, fallback: string): Promise<never> {
  const error = await response.json().catch(() => null);
  throw new Error(error?.error ?? `${fallback} (${response.status}).`);
}

/** Host a game. Returns the join code to share and this player's seat. */
export async function createOnlineMatch(
  deck: string[],
  info: Partial<PlayerInfo> = {},
): Promise<OnlineSeat> {
  const response = await fetch(`${MATCH_API_URL}/api/online-matches`, {
    method: "POST",
    headers: requestHeaders(true),
    body: JSON.stringify({ deck, ...info }),
  });

  if (!response.ok) return readError(response, "Could not host the game");

  return response.json() as Promise<OnlineSeat>;
}

/** Join a hosted game by its code. The match starts straight away. */
export async function joinOnlineMatch(
  code: string,
  deck: string[],
  info: Partial<PlayerInfo> = {},
): Promise<OnlineSeat> {
  const response = await fetch(
    `${MATCH_API_URL}/api/online-matches/${encodeURIComponent(code.trim())}/join`,
    {
      method: "POST",
      headers: requestHeaders(true),
      body: JSON.stringify({ deck, ...info }),
    },
  );

  if (!response.ok) return readError(response, "Could not join the game");

  return response.json() as Promise<OnlineSeat>;
}

/** Has an opponent joined yet? Needs this player's seat token. */
export async function fetchOnlineMatch(code: string): Promise<OnlineStatus> {
  const response = await fetch(
    `${MATCH_API_URL}/api/online-matches/${encodeURIComponent(code)}`,
    { headers: requestHeaders(false) },
  );

  if (!response.ok) return readError(response, "Could not load the game");

  return response.json() as Promise<OnlineStatus>;
}

/** Leave an online match. A match still in progress is forfeited to the opponent. */
export async function leaveMatch(matchId: string): Promise<void> {
  const response = await fetch(`${MATCH_API_URL}/api/matches/${matchId}/leave`, {
    method: "POST",
    headers: requestHeaders(false),
  });

  if (!response.ok) return readError(response, "Could not leave the match");
}

/** The host cancels a game nobody has joined yet. */
export async function cancelOnlineMatch(code: string): Promise<void> {
  const response = await fetch(
    `${MATCH_API_URL}/api/online-matches/${encodeURIComponent(code)}/cancel`,
    { method: "POST", headers: requestHeaders(false) },
  );

  if (!response.ok) return readError(response, "Could not cancel the game");
}
