import { CARD_REGISTRY } from "../../../Packages/game-engine/src/cards";
import type { CardDefinition } from "../../../Packages/game-engine/src/types";

const experimental: Record<string, CardDefinition> = {
  "bloodfire-ritual": {
    "id": "bloodfire-ritual",
    "name": "Bloodfire Ritual",
    "element": "fire",
    "type": "spell",
    "baseScore": 0,
    "description": "Sacrifice a friendly creature. If successful, reduce an enemy creature by 4.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "sacrifice-creature"
          },
          {
            "type": "reduce-score",
            "target": "secondary",
            "amount": 4,
            "requiresPreviousSuccess": true
          }
        ]
      }
    ]
  },
  "altar-of-cinders": {
    "id": "altar-of-cinders",
    "name": "Altar of Cinders",
    "element": "fire",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever you sacrifice a creature, reduce enemy creatures in the opposing module by 1.",
    "effects": [
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "reduce-score",
            "target": "enemy-in-opposing-module",
            "amount": 1
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "ashen-executioner": {
    "id": "ashen-executioner",
    "name": "Ashen Executioner",
    "element": "fire",
    "type": "creature",
    "baseScore": 2,
    "description": "Destroy an enemy creature.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "destroy-creature"
          }
        ]
      }
    ]
  },
  "archivist-of-the-deep": {
    "id": "archivist-of-the-deep",
    "name": "Archivist of the Deep",
    "element": "water",
    "type": "creature",
    "baseScore": 2,
    "description": "Whenever you draw a card, gain 1 score.",
    "effects": [
      {
        "trigger": "onCardDrawn",
        "actions": [
          {
            "type": "increase-score",
            "target": "source",
            "amount": 1
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "forbidden-knowledge": {
    "id": "forbidden-knowledge",
    "name": "Forbidden Knowledge",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Discard a card. If successful, draw three.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "discard-cards",
            "player": "self",
            "amount": 1
          },
          {
            "type": "draw-cards",
            "amount": 3,
            "requiresPreviousSuccess": true
          }
        ]
      }
    ]
  },
  "abyssal-whisper": {
    "id": "abyssal-whisper",
    "name": "Abyssal Whisper",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Opponent discards two cards.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "discard-cards",
            "player": "opponent",
            "amount": 2
          }
        ]
      }
    ]
  },
  "stormbound-pilgrim": {
    "id": "stormbound-pilgrim",
    "name": "Stormbound Pilgrim",
    "element": "wind",
    "type": "creature",
    "baseScore": 3,
    "description": "Whenever this creature moves, gain 2 score.",
    "effects": [
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "source",
            "amount": 2
          }
        ],
        "relationship": "self"
      }
    ]
  },
  "temporal-reversal": {
    "id": "temporal-reversal",
    "name": "Temporal Reversal",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Return a creature to its owner’s hand. If successful, draw a card.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "return-to-hand",
            "cardType": "creature"
          },
          {
            "type": "draw-cards",
            "amount": 1,
            "requiresPreviousSuccess": true
          }
        ]
      }
    ]
  },
  "winds-of-discord": {
    "id": "winds-of-discord",
    "name": "Winds of Discord",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Swap two creatures belonging to the same player in different modules.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "swap-creatures"
          }
        ]
      }
    ]
  },
  "obsidian-sanctuary": {
    "id": "obsidian-sanctuary",
    "name": "Obsidian Sanctuary",
    "element": "earth",
    "type": "support",
    "baseScore": 0,
    "description": "At each turn start, friendly creatures in this module gain 1 score.",
    "effects": [
      {
        "trigger": "onTurnStart",
        "actions": [
          {
            "type": "increase-score",
            "target": "friendly-in-source-module",
            "amount": 1
          }
        ],
        "relationship": "any"
      }
    ]
  },
  "petrifying-seal": {
    "id": "petrifying-seal",
    "name": "Petrifying Seal",
    "element": "earth",
    "type": "spell",
    "baseScore": 0,
    "description": "Lock a module for the next turn.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "lock-module",
            "duration": 1
          }
        ]
      }
    ]
  },
  "ruinbreaker": {
    "id": "ruinbreaker",
    "name": "Ruinbreaker",
    "element": "earth",
    "type": "creature",
    "baseScore": 3,
    "description": "Remove an enemy support.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "remove-support"
          }
        ]
      }
    ]
  }
};

Object.assign(experimental, {
  "scorched-offering": {
    "id": "scorched-offering",
    "name": "Scorched Offering",
    "element": "fire",
    "type": "spell",
    "baseScore": 0,
    "description": "Sacrifice a friendly creature to prevent an enemy spell.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "sacrifice-creature"
          },
          {
            "type": "prevent-spell",
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "forbidden-silence": {
    "id": "forbidden-silence",
    "name": "Forbidden Silence",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Prevent an enemy spell. Its owner draws two cards.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "prevent-spell"
          },
          {
            "type": "draw-cards",
            "player": "opponent",
            "amount": 2,
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "fractured-time": {
    "id": "fractured-time",
    "name": "Fractured Time",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Return an enemy pending spell to hand.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "return-spell-to-hand"
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "spiteborn-revenant": {
    "id": "spiteborn-revenant",
    "name": "Spiteborn Revenant",
    "element": "fire",
    "type": "creature",
    "baseScore": 3,
    "description": "Whenever a friendly spell is prevented, gain 3 score.",
    "effects": [
      {
        "trigger": "onSpellPrevented",
        "actions": [
          {
            "type": "increase-score",
            "target": "source",
            "amount": 3
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "abandoned-incantation": {
    "id": "abandoned-incantation",
    "name": "Abandoned Incantation",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Prevent another friendly spell. If successful, draw three cards.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "prevent-spell",
            "relationship": "friendly"
          },
          {
            "type": "draw-cards",
            "amount": 3,
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "oathbound-sentinel": {
    "id": "oathbound-sentinel",
    "name": "Oathbound Sentinel",
    "element": "earth",
    "type": "creature",
    "baseScore": 1,
    "description": "Prevent an enemy spell, then lock this module for the round.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "prevent-spell"
          },
          {
            "type": "lock-module",
            "duration": "round",
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  }
});

export function registerExperimentalCards() {
  Object.assign(CARD_REGISTRY, experimental);
}
export function createExperimentalDeck(): string[] {
  return ["ember-knight", "scorching-ruin", "drowned-oracle", "tidal-insight", "gale-wanderer", "displacement", "stone-warden", "ancient-bastion", "bloodfire-ritual", "altar-of-cinders", "ashen-executioner", "archivist-of-the-deep", "stormbound-pilgrim", "obsidian-sanctuary", ...["scorched-offering", "forbidden-silence", "fractured-time", "spiteborn-revenant", "abandoned-incantation", "oathbound-sentinel"]];
}
