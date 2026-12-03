import { ALPHA_FIRE } from "../../../Packages/game-engine/src/alphaFire";
import { ALPHA_WATER } from "../../../Packages/game-engine/src/alphaWater";
import { ALPHA_WIND } from "../../../Packages/game-engine/src/alphaWind";
import { ALPHA_EARTH } from "../../../Packages/game-engine/src/alphaEarth";
import { validateDeck } from "../../../Packages/game-engine/src/deck";
import type { PlayerId } from "../../../Packages/game-engine/src/types";

export const alphaCards = { ...ALPHA_FIRE, ...ALPHA_WATER, ...ALPHA_WIND, ...ALPHA_EARTH };
export type Decks = Record<PlayerId, string[]>;
const make = (prefix: string, singles: number[]) => Array.from({length:12}, (_,i) => `FAL-${prefix}${String(i+1).padStart(2,"0")}`).flatMap((id,i) => singles.includes(i+1) ? [id] : [id,id]);
export const presets = [
  {name:"The Eternal Pyre", element:"fire", cards:make("F",[2,8,11,12])},
  {name:"The Drowned Archive", element:"water", cards:make("W",[2,7,11,12])},
  {name:"The Inverted Spire", element:"wind", cards:make("A",[3,8,11,12])},
  {name:"The Gilded Crucible", element:"earth", cards:make("E",[5,8,11,12])},
];
export const defaultDecks = (): Decks => ({player1:[...presets[0].cards],player2:[...presets[3].cards]});
export function validateAlphaDeck(cards: string[]) {
  if (!cards.every(id => Object.hasOwn(alphaCards,id))) throw new Error("Only Alpha cards are allowed.");
  validateDeck(cards);
}
