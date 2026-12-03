import type { CardDefinition } from "./types";

export const ALPHA_FIRE: Record<string, CardDefinition> = {
  "FAL-F01": {
    "id": "FAL-F01",
    "name": "Knight of the First Flame",
    "element": "fire",
    "type": "creature",
    "baseScore": 5,
    "description": "On reveal, reduce a selected enemy creature by 2.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 2
          }
        ]
      }
    ]
  },
  "FAL-F02": {
    "id": "FAL-F02",
    "name": "Pyre Executioner",
    "element": "fire",
    "type": "creature",
    "baseScore": 2,
    "description": "On reveal, destroy a selected enemy creature with current score 4 or less.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "destroy-creature",
            "maxScore": 4
          }
        ]
      }
    ]
  },
  "FAL-F03": {
    "id": "FAL-F03",
    "name": "Cinder-scarred Revenant",
    "element": "fire",
    "type": "creature",
    "baseScore": 3,
    "description": "Whenever another friendly creature is sacrificed, gain 2 score.",
    "effects": [
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "increase-score",
            "amount": 2,
            "target": "source"
          }
        ],
        "relationship": "friendly",
        "excludeSelfEvent": true
      }
    ]
  },
  "FAL-F04": {
    "id": "FAL-F04",
    "name": "Ashen Martyr",
    "element": "fire",
    "type": "creature",
    "baseScore": 2,
    "description": "When destroyed or sacrificed, reduce every enemy creature in the opposing module by 2.",
    "effects": [
      {
        "trigger": "onCreatureDestroyed",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 2,
            "target": "enemy-in-opposing-module"
          }
        ],
        "relationship": "self"
      },
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 2,
            "target": "enemy-in-opposing-module"
          }
        ],
        "relationship": "self"
      }
    ]
  },
  "FAL-F05": {
    "id": "FAL-F05",
    "name": "Heretic of the Veil",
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
            "amount": 3,
            "target": "source"
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "FAL-F06": {
    "id": "FAL-F06",
    "name": "Reduce to Cinders",
    "element": "fire",
    "type": "spell",
    "baseScore": 0,
    "description": "Reduce a selected enemy creature by 3.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 3
          }
        ]
      }
    ]
  },
  "FAL-F07": {
    "id": "FAL-F07",
    "name": "A Debt Paid in Blood",
    "element": "fire",
    "type": "spell",
    "baseScore": 0,
    "description": "Sacrifice a friendly creature. If successful, reduce a selected enemy creature by 4.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "sacrifice-creature"
          },
          {
            "type": "reduce-score",
            "amount": 4,
            "requiresPreviousSuccess": true
          }
        ]
      }
    ]
  },
  "FAL-F08": {
    "id": "FAL-F08",
    "name": "Profane Intervention",
    "element": "fire",
    "type": "spell",
    "baseScore": 0,
    "description": "Sacrifice a friendly creature to prevent a selected enemy spell.",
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
  "FAL-F09": {
    "id": "FAL-F09",
    "name": "Altar of Cinders",
    "element": "fire",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly creature is sacrificed, reduce every enemy creature in this lane by 1.",
    "effects": [
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 1,
            "target": "enemy-in-source-lane"
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "FAL-F10": {
    "id": "FAL-F10",
    "name": "The Smoldering Veil",
    "element": "fire",
    "type": "support",
    "baseScore": 0,
    "description": "At the end of each turn, reduce every enemy creature in this lane by 1.",
    "effects": [
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 1,
            "target": "enemy-in-source-lane"
          }
        ]
      }
    ]
  },
  "FAL-F11": {
    "id": "FAL-F11",
    "name": "Vhalakor, Bound to Ash",
    "element": "fire",
    "type": "creature",
    "baseScore": 9,
    "description": "On reveal, sacrifice every other friendly creature in this module. Whenever another friendly creature is sacrificed, reduce every enemy creature in the opposing module by 2. At the end of each turn, lose 3 score.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "sacrifice-creature",
            "target": "friendly-in-source-module",
            "excludeSource": true
          }
        ]
      },
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 2,
            "target": "enemy-in-opposing-module"
          }
        ],
        "relationship": "friendly",
        "excludeSelfEvent": true
      },
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 3,
            "target": "source",
            "friendly": true
          }
        ]
      }
    ],
    "legendary": true
  },
  "FAL-F12": {
    "id": "FAL-F12",
    "name": "The Eternal Pyre",
    "element": "fire",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly creature is sacrificed, reduce every enemy creature in this lane by 2. Whenever an enemy creature is destroyed, that opponent discards one card.",
    "effects": [
      {
        "trigger": "onCreatureSacrificed",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 2,
            "target": "enemy-in-source-lane"
          }
        ],
        "relationship": "friendly"
      },
      {
        "trigger": "onCreatureDestroyed",
        "actions": [
          {
            "type": "discard-cards",
            "amount": 1,
            "player": "opponent"
          }
        ],
        "relationship": "enemy"
      }
    ],
    "legendary": true
  }
};
