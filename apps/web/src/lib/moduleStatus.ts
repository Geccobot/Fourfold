import { isModuleLocked } from "@fourfold/game-engine";
import type { Module } from "@fourfold/game-engine/types";

export interface ModuleStatus {
  locked: boolean;
  lockLabel: string;
  lockText: string;
  protected: boolean;
  protectText: string;
}

export function getModuleStatus(
  module: Pick<Module, "lockedThroughTurn" | "protectedFromReduction">,
  turn: number,
): ModuleStatus {
  const forRound = module.lockedThroughTurn === "round";

  return {
    locked: isModuleLocked(module, turn),
    lockLabel: forRound ? "Locked" : `Locked · T${module.lockedThroughTurn}`,
    lockText: forRound
      ? "Locked for the rest of the round: no cards can be played here"
      : `Locked through turn ${module.lockedThroughTurn}: no cards can be played here`,
    protected: !!module.protectedFromReduction,
    protectText: "Protected: enemy effects cannot reduce scores in this module",
  };
}
