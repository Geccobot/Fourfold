import type { CardDefinition } from "./types";

export const ALPHA_WIND: Record<string, CardDefinition> = {
  "FAL-A01": {
    "id": "FAL-A01",
    "name": "Pilgrim of the Seventh Direction",
    "element": "wind",
    "type": "creature",
    "baseScore": 4,
    "description": "On reveal, move a selected friendly creature to another friendly module.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "move-creature"
          }
        ]
      }
    ]
  },
  "FAL-A02": {
    "id": "FAL-A02",
    "name": "The Unmoored",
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
  "FAL-A03": {
    "id": "FAL-A03",
    "name": "Architect of the Inverted Spire",
    "element": "wind",
    "type": "creature",
    "baseScore": 3,
    "description": "On reveal, swap two selected creatures belonging to the same player in different modules.",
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
  "FAL-A04": {
    "id": "FAL-A04",
    "name": "Vestige of the Unborn",
    "element": "wind",
    "type": "creature",
    "baseScore": 2,
    "description": "Whenever a friendly creature moves, gain 1 score (maximum three times per turn).",
    "effects": [
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "source",
            "amount": 1
          }
        ],
        "relationship": "friendly",
        "maxTriggersPerTurn": 3
      }
    ]
  },
  "FAL-A05": {
    "id": "FAL-A05",
    "name": "The Last Bellkeeper",
    "element": "wind",
    "type": "creature",
    "baseScore": 2,
    "description": "Delayed on reveal: return a selected enemy creature to its owner’s hand.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "return-to-hand",
            "cardType": "creature",
            "relationship": "enemy"
          }
        ],
        "timing": "delayed"
      }
    ]
  },
  "FAL-A06": {
    "id": "FAL-A06",
    "name": "Bend the Horizon",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Move a selected enemy creature to another module belonging to its owner.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "move-enemy-creature"
          }
        ]
      }
    ]
  },
  "FAL-A07": {
    "id": "FAL-A07",
    "name": "Retrace Existence",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Return a selected creature to its owner’s hand. If successful, draw 1.",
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
  "FAL-A08": {
    "id": "FAL-A08",
    "name": "Sever the Sequence",
    "element": "wind",
    "type": "spell",
    "baseScore": 0,
    "description": "Return a selected pending enemy spell to its owner’s hand.",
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
  "FAL-A09": {
    "id": "FAL-A09",
    "name": "The Seventh Direction",
    "element": "wind",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly creature moves into your side of this lane, it gains 2 score.",
    "effects": [
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "event-card",
            "amount": 2
          }
        ],
        "relationship": "friendly",
        "destinationInFriendlyLane": true
      }
    ]
  },
  "FAL-A10": {
    "id": "FAL-A10",
    "name": "The Distance Between Seconds",
    "element": "wind",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly spell is prevented, friendly creatures in this lane gain 1 score.",
    "effects": [
      {
        "trigger": "onSpellPrevented",
        "actions": [
          {
            "type": "increase-score",
            "target": "friendly-in-source-lane",
            "amount": 1
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "FAL-A11": {
    "id": "FAL-A11",
    "name": "Ilyr, Time Transcendent",
    "element": "wind",
    "type": "creature",
    "baseScore": 6,
    "description": "At the end of each turn, move to the next friendly module, wrapping around. Whenever this creature moves, other friendly creatures in the destination gain 2 score and this creature loses 1.",
    "effects": [
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "move-creature",
            "target": "source",
            "cyclic": true
          }
        ]
      },
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "friendly-in-event-destination",
            "excludeSource": true,
            "amount": 2
          },
          {
            "type": "reduce-score",
            "target": "source",
            "friendly": true,
            "amount": 1
          }
        ],
        "relationship": "self"
      }
    ],
    "legendary": true
  },
  "FAL-A12": {
    "id": "FAL-A12",
    "name": "The Inverted Spire",
    "element": "wind",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly creature moves, it gains 2 score. Whenever an enemy creature moves, it gains 1 score.",
    "effects": [
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "event-card",
            "amount": 2
          }
        ],
        "relationship": "friendly"
      },
      {
        "trigger": "onCreatureMoved",
        "actions": [
          {
            "type": "increase-score",
            "target": "event-card",
            "enemy": true,
            "amount": 1
          }
        ],
        "relationship": "enemy"
      }
    ],
    "legendary": true
  }
};
