import type { Element } from "./types";

export interface StarterDeck {
  id: string;
  name: string;
  element: Element;
  /** Exactly 20 catalog ids: two copies of each Alpha card in the element, one of the four listed. */
  cards: readonly string[];
}

/** Builds a 20-card deck from an element's 12 Alpha cards: one copy of `singles`, two of the rest. */
function elementDeck(prefix: string, singles: readonly number[]): string[] {
  return Array.from({ length: 12 }, (_, index) => index + 1).flatMap((number) => {
    const id = `FAL-${prefix}${String(number).padStart(2, "0")}`;
    return singles.includes(number) ? [id] : [id, id];
  });
}

/** Prebuilt Alpha decks, one per element. They need `registerAlphaCards()` to have run. */
export const STARTER_DECKS: readonly StarterDeck[] = [
  { id: "eternal-pyre", name: "The Eternal Pyre", element: "fire", cards: elementDeck("F", [2, 8, 11, 12]) },
  { id: "drowned-archive", name: "The Drowned Archive", element: "water", cards: elementDeck("W", [2, 7, 11, 12]) },
  { id: "inverted-spire", name: "The Inverted Spire", element: "wind", cards: elementDeck("A", [3, 8, 11, 12]) },
  { id: "gilded-crucible", name: "The Gilded Crucible", element: "earth", cards: elementDeck("E", [5, 8, 11, 12]) },
];
