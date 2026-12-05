import { CARD_CATALOG } from "../data/cards";
import type { CardDefinition } from "@fourfold/game-engine/types";
import type { EffectTargets, GameState } from "@fourfold/game-engine/types";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

const API_URL = apiBaseUrl?.replace(/\/$/, "");

export async function fetchCardCatalog(): Promise<CardDefinition[]> {
  if (!API_URL) {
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

export interface CreateMatchInput {
  player1Deck: string[];
  player2Deck: string[];
  mode?: "standard" | "sandbox";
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
  const response = await fetch(`${API_URL}/api/matches`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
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
  const response = await fetch(`${API_URL}/api/matches/${matchId}/state`);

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
    `${API_URL}/api/matches/${matchId}/actions/pass`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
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
    `${API_URL}/api/matches/${matchId}/actions/play-card`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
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

export interface MatchStateResponse {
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
  modules: GameState["modules"];
  pendingActions: GameState["pendingActions"];
  lastTurnEvents: GameState["lastTurnEvents"];
  createdAt: string;
  pendingSpells: NonNullable<GameState["pendingSpells"]>;
}