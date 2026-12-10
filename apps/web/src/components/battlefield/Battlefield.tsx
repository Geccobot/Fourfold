import type {
  KeyboardEvent,
  ReactNode,
} from "react";

import {
  Lock,
  Shield,
} from "lucide-react";

import {
  getLaneScores,
  getLaneWinner,
  getModuleScore,
} from "@fourfold/game-engine";

import type {
  GameState,
  PlayerId,
} from "@fourfold/game-engine/types";

import type {
  TargetKind,
  TargetValue,
} from "../../lib/targeting";

import {
  getModuleStatus,
} from "../../lib/moduleStatus";

import {
  AnimatedScore,
} from "../game/AnimatedScore";

import {
  BattlefieldCard,
} from "./BattlefieldCard";

export const laneNames = [
  "The Cinder March",
  "Moonwater Basin",
  "Skyroot Pass",
];

export interface TargetingView {
  kind: TargetKind;
  validIds: ReadonlySet<TargetValue>;
}

interface BattlefieldProps {
  game: GameState;
  actor: PlayerId | null;
  selectedCardId: string | null;
  onPlace: (moduleId: number) => void;
  targeting?: TargetingView | null;
  onTarget?: (value: TargetValue) => void;
  cardText?: ReadonlyMap<string, string>;
  homePlayer?: PlayerId;
  names?: Record<PlayerId, string>;
}

type GameModule =
  GameState["modules"][number];

export function Battlefield({
  game,
  actor,
  selectedCardId,
  onPlace,
  targeting = null,
  onTarget,
  cardText,
  homePlayer = "player1",
  names,
}: BattlefieldProps) {
  const awayPlayer: PlayerId =
    homePlayer === "player1"
      ? "player2"
      : "player1";

  const label = (player: PlayerId) =>
    names?.[player] ??
    (
      player === "player1"
        ? "Player One"
        : "Player Two"
    );

  return (
    <div
      className="battlefield"
      aria-label="Six-module battlefield"
    >
      <div className="battlefield-labels">
        <span className="side-label player-two-label">
          {label(awayPlayer)}
          <i />
        </span>

        <span className="lane-label">
          LANE SCORES
        </span>

        <span className="side-label player-one-label">
          <i />
          {label(homePlayer)}
        </span>
      </div>

      <div className="lane-list">
        {laneNames.map((name, laneId) => {
          const moduleOf = (
            player: PlayerId,
          ) =>
            game.modules.find(
              (module) =>
                module.id ===
                (
                  player === "player1"
                    ? laneId
                    : laneId + 3
                ),
            );

          const upper = moduleOf(awayPlayer);
          const lower = moduleOf(homePlayer);

          if (!upper || !lower) return null;

          const scores = getLaneScores(
            game,
            laneId,
          );

          const winner = getLaneWinner(
            game,
            laneId,
          );

          return (
            <section
              className={`lane-row${winner ? ` lane-won-${winner}` : ""}`}
              key={laneId}
            >
              <ModuleZone
                module={upper}
                game={game}
                zoneClass="opponent-zone"
                placeLabel={`Place selected card in ${label(awayPlayer)}'s ${name} module`}
                canPlace={
                  actor === awayPlayer &&
                  actor === upper.owner &&
                  !!selectedCardId
                }
                onPlace={onPlace}
                targeting={targeting}
                onTarget={onTarget}
                cardText={cardText}
                inspectionEnabled={
                  !selectedCardId &&
                  !targeting
                }
              />

              <div className="lane-center">
                <span className="lane-name">
                  {name}
                </span>

                <div
                  className="lane-score"
                  aria-label={`${name} score`}
                >
                  <strong
                    className={
                      winner === awayPlayer
                        ? "winning-score"
                        : ""
                    }
                  >
                    <AnimatedScore
                      value={scores[awayPlayer]}
                    />
                  </strong>

                  <span>VS</span>

                  <strong
                    className={
                      winner === homePlayer
                        ? "winning-score"
                        : ""
                    }
                  >
                    <AnimatedScore
                      value={scores[homePlayer]}
                    />
                  </strong>
                </div>

                <span className="ff-lane-leader">
                  {winner
                    ? `${label(winner)} leads`
                    : "Tied"}
                </span>
              </div>

              <ModuleZone
                module={lower}
                game={game}
                zoneClass="home-zone"
                placeLabel={`Place selected card in ${label(homePlayer)}'s ${name} module`}
                canPlace={
                  actor === homePlayer &&
                  actor === lower.owner &&
                  !!selectedCardId
                }
                onPlace={onPlace}
                targeting={targeting}
                onTarget={onTarget}
                cardText={cardText}
                inspectionEnabled={
                  !selectedCardId &&
                  !targeting
                }
              />

              <div
                className="lane-rune"
                aria-hidden="true"
              >
                {["ᚠ", "ᛟ", "ᚱ"][laneId]}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

interface ModuleZoneProps {
  module: GameModule;
  game: GameState;
  zoneClass: string;
  placeLabel: string;
  canPlace: boolean;
  onPlace: (moduleId: number) => void;
  targeting: TargetingView | null;
  onTarget?: (value: TargetValue) => void;
  cardText?: ReadonlyMap<string, string>;
  inspectionEnabled: boolean;
}

function ModuleZone({
  module,
  game,
  zoneClass,
  placeLabel,
  canPlace,
  onPlace,
  targeting,
  onTarget,
  cardText,
  inspectionEnabled,
}: ModuleZoneProps) {
  const status = getModuleStatus(
    module,
    game.turn,
  );

  const {
    locked,
    lockText,
    protectText: shieldText,
  } = status;

  const shielded = status.protected;

  const moduleIsTarget =
    targeting?.kind === "module" &&
    targeting.validIds.has(module.id);

  const canCommit =
    !targeting &&
    canPlace &&
    !locked;

  const interactive =
    moduleIsTarget || canCommit;

  const activate = () => {
    if (moduleIsTarget) {
      onTarget?.(module.id);
    } else if (canCommit) {
      onPlace(module.id);
    }
  };

  return (
    <div
      className={[
        "module-zone",
        zoneClass,
        canCommit ? "can-place" : "",
        moduleIsTarget ? "target-zone" : "",
        locked ? "is-locked" : "",
        shielded ? "ff-module-protected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={
        moduleIsTarget
          ? `Choose Module ${module.id + 1}`
          : canCommit
            ? placeLabel
            : undefined
      }
      onClick={
        interactive ? activate : undefined
      }
      onKeyDown={
        interactive
          ? activateOnKey(activate)
          : undefined
      }
      title={locked ? lockText : undefined}
    >
      {(locked || shielded) && (
        <span className="module-status">
          {locked && (
            <span
              className="module-badge is-locked"
              title={lockText}
            >
              <Lock size={12} />
              {status.lockLabel}

              <span className="visually-hidden">
                : {lockText}
              </span>
            </span>
          )}

          {shielded && (
            <span
              className="module-badge is-shielded"
              title={shieldText}
            >
              <Shield size={12} />
              Protected

              <span className="visually-hidden">
                : {shieldText}
              </span>
            </span>
          )}
        </span>
      )}

      <ModuleCards
        creatures={module.creatures}
        supports={module.supports ?? []}
        pendingSpells={
          (game.pendingSpells ?? []).filter(
            (spell) =>
              spell.moduleId === module.id,
          )
        }
        targeting={targeting}
        onTarget={onTarget}
        cardText={cardText}
        inspectionEnabled={inspectionEnabled}
      />

      <span className="zone-total">
        <AnimatedScore
          value={getModuleScore(module)}
        />
      </span>
    </div>
  );
}

function activateOnKey(
  action: () => void,
) {
  return (event: KeyboardEvent) => {
    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      event.stopPropagation();
      action();
    }
  };
}

interface TargetableProps {
  id: string;
  kind: TargetKind;
  label: string;
  targeting: TargetingView | null;
  onTarget?: (value: TargetValue) => void;
  children: ReactNode;
}

function Targetable({
  id,
  kind,
  label,
  targeting,
  onTarget,
  children,
}: TargetableProps) {
  if (
    !targeting ||
    targeting.kind !== kind
  ) {
    return <>{children}</>;
  }

  const valid = targeting.validIds.has(id);

  const pick = () => onTarget?.(id);

  return (
    <span
      className={`target-chip ${valid ? "is-valid" : "is-dimmed"}`}
      role={valid ? "button" : undefined}
      tabIndex={valid ? 0 : undefined}
      aria-label={
        valid ? `Target ${label}` : undefined
      }
      onClick={
        valid
          ? (event) => {
              event.stopPropagation();
              pick();
            }
          : undefined
      }
      onKeyDown={
        valid
          ? activateOnKey(pick)
          : undefined
      }
    >
      {children}
    </span>
  );
}

interface ModuleCardsProps {
  creatures: GameModule["creatures"];

  supports: NonNullable<
    GameModule["supports"]
  >;

  pendingSpells: NonNullable<
    GameState["pendingSpells"]
  >;

  targeting: TargetingView | null;
  onTarget?: (value: TargetValue) => void;
  cardText?: ReadonlyMap<string, string>;
  inspectionEnabled: boolean;
}

function ModuleCards({
  creatures,
  supports,
  pendingSpells,
  targeting,
  onTarget,
  cardText,
  inspectionEnabled,
}: ModuleCardsProps) {
  return (
    <span className="module-creatures">
      {creatures.map((creature) => (
        <Targetable
          key={creature.id}
          id={creature.id}
          kind="creature"
          label={
            creature.revealed
              ? creature.name
              : "unrevealed creature"
          }
          targeting={targeting}
          onTarget={onTarget}
        >
          <BattlefieldCard
            revealed={creature.revealed}
            name={
              creature.revealed
                ? creature.name
                : ""
            }
            element={
              creature.revealed
                ? creature.element
                : ""
            }
            badge={
              creature.revealed
                ? (
                    <AnimatedScore
                      value={
                        creature.currentScore ??
                        creature.baseScore
                      }
                    />
                  )
                : null
            }
            description={
              creature.revealed &&
              creature.cardId
                ? cardText?.get(creature.cardId)
                : undefined
            }
            inspectionEnabled={
              inspectionEnabled
            }
          />
        </Targetable>
      ))}

      {supports.map((support) => (
        <Targetable
          key={support.id}
          id={support.id}
          kind="support"
          label={
            support.revealed
              ? support.name
              : "unrevealed support"
          }
          targeting={targeting}
          onTarget={onTarget}
        >
          <BattlefieldCard
            revealed={support.revealed}
            name={
              support.revealed
                ? support.name
                : ""
            }
            element={
              support.revealed
                ? support.element
                : ""
            }
            badge="Support"
            description={
              support.revealed &&
              support.cardId
                ? cardText?.get(support.cardId)
                : undefined
            }
            inspectionEnabled={
              inspectionEnabled
            }
          />
        </Targetable>
      ))}

      {pendingSpells.map((spell) => (
        <Targetable
          key={spell.id}
          id={spell.id}
          kind="spell"
          label={
            spell.revealed
              ? spell.name
              : "unrevealed spell"
          }
          targeting={targeting}
          onTarget={onTarget}
        >
          <BattlefieldCard
            revealed={spell.revealed}
            name={
              spell.revealed
                ? spell.name
                : ""
            }
            element={
              spell.revealed
                ? spell.element
                : ""
            }
            badge="Spell"
            description={
              spell.revealed &&
              spell.cardId
                ? cardText?.get(spell.cardId)
                : undefined
            }
            inspectionEnabled={
              inspectionEnabled
            }
          />
        </Targetable>
      ))}
    </span>
  );
}