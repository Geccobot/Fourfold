import type { CardDefinition } from "./types";

export const ALPHA_EARTH: Record<string, CardDefinition> = {
  "FAL-E01": {
    "id": "FAL-E01",
    "name": "Deepstone Custodian",
    "element": "earth",
    "type": "creature",
    "baseScore": 4,
    "description": "Priority on reveal: protect this module from enemy score reduction for the round.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "protect-module"
          }
        ],
        "timing": "priority"
      }
    ]
  },
  "FAL-E02": {
    "id": "FAL-E02",
    "name": "Artificer of the Gilded Crucible",
    "element": "earth",
    "type": "creature",
    "baseScore": 3,
    "description": "On reveal, increase a selected friendly creature’s score by 2.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "increase-score",
            "amount": 2
          }
        ]
      }
    ]
  },
  "FAL-E03": {
    "id": "FAL-E03",
    "name": "Primordial Golem",
    "element": "earth",
    "type": "creature",
    "baseScore": 5,
    "description": "Immune to enemy movement.",
    "effects": [],
    "continuousEffects": [
      {
        "type": "resist-enemy-movement"
      }
    ]
  },
  "FAL-E04": {
    "id": "FAL-E04",
    "name": "The Willing Effigy",
    "element": "earth",
    "type": "creature",
    "baseScore": 2,
    "description": "At the end of each turn, gain 2 score.",
    "effects": [
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "increase-score",
            "target": "source",
            "amount": 2
          }
        ]
      }
    ]
  },
  "FAL-E05": {
    "id": "FAL-E05",
    "name": "Sepulchral Colossus",
    "element": "earth",
    "type": "creature",
    "baseScore": 3,
    "description": "On reveal, remove a selected enemy support.",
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
  },
  "FAL-E06": {
    "id": "FAL-E06",
    "name": "Transmute the Flesh",
    "element": "earth",
    "type": "spell",
    "baseScore": 0,
    "description": "Increase a selected friendly creature’s score by 3.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "increase-score",
            "amount": 3
          }
        ]
      }
    ]
  },
  "FAL-E07": {
    "id": "FAL-E07",
    "name": "Bury Beneath Stone",
    "element": "earth",
    "type": "spell",
    "baseScore": 0,
    "description": "Lock a selected module through the end of the following turn.",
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
  "FAL-E08": {
    "id": "FAL-E08",
    "name": "Arcane Petrification",
    "element": "earth",
    "type": "spell",
    "baseScore": 0,
    "description": "Prevent a selected enemy spell. If successful, lock its module for the round.",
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
            "preventedSpellModule": true,
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "FAL-E09": {
    "id": "FAL-E09",
    "name": "The Sepulchral Foundry",
    "element": "earth",
    "type": "support",
    "baseScore": 0,
    "description": "Friendly creatures in this lane are immune to enemy score reduction.",
    "effects": [],
    "continuousEffects": [
      {
        "type": "protect-friendly-lane"
      }
    ]
  },
  "FAL-E10": {
    "id": "FAL-E10",
    "name": "The Golden Equation",
    "element": "earth",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly spell is prevented, friendly creatures in this lane gain 2 score.",
    "effects": [
      {
        "trigger": "onSpellPrevented",
        "actions": [
          {
            "type": "increase-score",
            "target": "friendly-in-source-lane",
            "amount": 2
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "FAL-E11": {
    "id": "FAL-E11",
    "name": "Aurek, the Final Form",
    "element": "earth",
    "type": "creature",
    "baseScore": 8,
    "description": "Immune to enemy destruction, movement, return-to-hand and score reduction. Cannot gain score from friendly effects. On reveal, lock this module for the round.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "lock-module",
            "duration": "round",
            "sourceModule": true
          }
        ]
      }
    ],
    "continuousEffects": [
      {
        "type": "resist-enemy-destruction"
      },
      {
        "type": "resist-enemy-movement"
      },
      {
        "type": "resist-enemy-return"
      },
      {
        "type": "resist-enemy-reduction"
      },
      {
        "type": "resist-friendly-increase"
      }
    ],
    "legendary": true
  },
  "FAL-E12": {
    "id": "FAL-E12",
    "name": "The Gilded Crucible",
    "element": "earth",
    "type": "support",
    "baseScore": 0,
    "description": "At the end of each turn, friendly creatures in this lane gain 3 score. They cannot move. Whenever you play a spell while this support is active, those creatures lose 2 score during resolution.",
    "effects": [
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "increase-score",
            "target": "friendly-in-source-lane",
            "amount": 3
          }
        ]
      },
      {
        "trigger": "onSpellPlayed",
        "actions": [
          {
            "type": "reduce-score",
            "target": "friendly-in-source-lane",
            "amount": 2,
            "friendly": true
          }
        ],
        "relationship": "friendly"
      }
    ],
    "continuousEffects": [
      {
        "type": "prevent-friendly-lane-movement"
      }
    ],
    "legendary": true
  }
};
