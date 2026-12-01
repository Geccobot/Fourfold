import { CARD_REGISTRY } from "@fourfold/game-engine/cards";
import type { Element } from "@fourfold/game-engine/types";

export const CARD_CATALOG = Object.values(CARD_REGISTRY);

export const CARD_BY_ID = new Map(
  CARD_CATALOG.map((card) => [card.id, card]),
);

export const DEFAULT_DECK = CARD_CATALOG.map((card) => card.id);

export const ELEMENT_LABELS: Record<Element, string> = {
  fire: "Fire",
  water: "Water",
  wind: "Wind",
  earth: "Earth",
};