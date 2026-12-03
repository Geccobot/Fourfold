import { CARD_REGISTRY } from "./cards";
import { ALPHA_FIRE } from "./alphaFire";
import { ALPHA_WATER } from "./alphaWater";

import { ALPHA_WIND } from "./alphaWind";

import { ALPHA_EARTH } from "./alphaEarth";

export function registerAlphaCards(): void {
  Object.assign(CARD_REGISTRY, ALPHA_FIRE, ALPHA_WATER, ALPHA_WIND, ALPHA_EARTH);
}
