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
  }

  return base;
}

const API_URL = resolveApiUrl(
  import.meta.env.VITE_API_BASE_URL,
  typeof window === "undefined" ? undefined : window.location.hostname,
);

const MATCH_API_URL = API_URL ?? "";

let playerToken: string | null = null;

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

export type PlayerId = "player1" | "player2";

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

export type PendingDecisionView = PendingDecision & {
  cards: { id: string; cardId: string }[];
};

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
  hands: Record<PlayerId, MatchCard[]>;
  handCounts?: Record<PlayerId, number>;
  online?: boolean;
  viewer?: PlayerId | null;
  players?: Record<PlayerId, PlayerInfo>;
  endReason?: "round-victory" | "resource-exhaustion" | "mutual-exhaustion" | "forfeit" | null;
  presence?: Record<PlayerId, { connected: boolean; left: boolean }> | null;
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

export async function fetchOnlineMatch(code: string): Promise<OnlineStatus> {
  const response = await fetch(
    `${MATCH_API_URL}/api/online-matches/${encodeURIComponent(code)}`,
    { headers: requestHeaders(false) },
  );

  if (!response.ok) return readError(response, "Could not load the game");

  return response.json() as Promise<OnlineStatus>;
}

export async function leaveMatch(matchId: string): Promise<void> {
  const response = await fetch(`${MATCH_API_URL}/api/matches/${matchId}/leave`, {
    method: "POST",
    headers: requestHeaders(false),
  });

  if (!response.ok) return readError(response, "Could not leave the match");
}

export async function cancelOnlineMatch(code: string): Promise<void> {
  const response = await fetch(
    `${MATCH_API_URL}/api/online-matches/${encodeURIComponent(code)}/cancel`,
    { method: "POST", headers: requestHeaders(false) },
  );

  if (!response.ok) return readError(response, "Could not cancel the game");
}
