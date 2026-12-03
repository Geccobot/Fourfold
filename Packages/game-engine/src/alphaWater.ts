import type { CardDefinition } from "./types";

export const ALPHA_WATER: Record<string, CardDefinition> = {
  "FAL-W01": {
    "id": "FAL-W01",
    "name": "Scholar of the Drowned Archive",
    "element": "water",
    "type": "creature",
    "baseScore": 3,
    "description": "On reveal, draw 1.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "draw-cards",
            "amount": 1
          }
        ]
      }
    ]
  },
  "FAL-W02": {
    "id": "FAL-W02",
    "name": "The Many-Eyed, Ninth Convolution",
    "element": "water",
    "type": "creature",
    "baseScore": 3,
    "description": "On reveal, inspect and rearrange the top 3 cards of your deck.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "reorder-deck",
            "amount": 3
          }
        ]
      }
    ]
  },
  "FAL-W03": {
    "id": "FAL-W03",
    "name": "Disciple of the Inward Spiral",
    "element": "water",
    "type": "creature",
    "baseScore": 2,
    "description": "Whenever you draw a card, gain 1 score, up to 3 times per turn.",
    "effects": [
      {
        "trigger": "onCardDrawn",
        "actions": [
          {
            "type": "increase-score",
            "amount": 1,
            "target": "source"
          }
        ],
        "relationship": "friendly",
        "maxTriggersPerTurn": 3
      }
    ]
  },
  "FAL-W04": {
    "id": "FAL-W04",
    "name": "That Which Thinks",
    "element": "water",
    "type": "creature",
    "baseScore": 4,
    "description": "Whenever an opponent discards a card, gain 2 score, up to twice per turn.",
    "effects": [
      {
        "trigger": "onCardDiscarded",
        "actions": [
          {
            "type": "increase-score",
            "amount": 2,
            "target": "source"
          }
        ],
        "relationship": "enemy",
        "maxTriggersPerTurn": 2
      }
    ]
  },
  "FAL-W05": {
    "id": "FAL-W05",
    "name": "Witness from Below",
    "element": "water",
    "type": "creature",
    "baseScore": 5,
    "description": "On reveal, discard 1. If successful, draw 2.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "discard-cards",
            "amount": 1,
            "player": "self"
          },
          {
            "type": "draw-cards",
            "amount": 2,
            "requiresPreviousSuccess": true
          }
        ]
      }
    ]
  },
  "FAL-W06": {
    "id": "FAL-W06",
    "name": "Beneath Reason",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Discard 1. If successful, draw 3.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "discard-cards",
            "amount": 1,
            "player": "self"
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
  "FAL-W07": {
    "id": "FAL-W07",
    "name": "Forbidden Silence",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "Prevent a selected enemy spell. If successful, the opponent draws 2.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "prevent-spell"
          },
          {
            "type": "draw-cards",
            "amount": 2,
            "player": "opponent",
            "requiresPreviousSuccess": true
          }
        ],
        "timing": "interaction"
      }
    ]
  },
  "FAL-W08": {
    "id": "FAL-W08",
    "name": "The Mind Unravels",
    "element": "water",
    "type": "spell",
    "baseScore": 0,
    "description": "The opponent discards 2.",
    "effects": [
      {
        "trigger": "onReveal",
        "actions": [
          {
            "type": "discard-cards",
            "amount": 2,
            "player": "opponent"
          }
        ]
      }
    ]
  },
  "FAL-W09": {
    "id": "FAL-W09",
    "name": "Archive of the Unspoken",
    "element": "water",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever a friendly spell is prevented, draw 2.",
    "effects": [
      {
        "trigger": "onSpellPrevented",
        "actions": [
          {
            "type": "draw-cards",
            "amount": 2
          }
        ],
        "relationship": "friendly"
      }
    ]
  },
  "FAL-W10": {
    "id": "FAL-W10",
    "name": "Communion of the Coil",
    "element": "water",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever you discard a card, friendly creatures in this lane gain 1 score, up to twice per turn.",
    "effects": [
      {
        "trigger": "onCardDiscarded",
        "actions": [
          {
            "type": "increase-score",
            "amount": 1,
            "target": "friendly-in-source-lane"
          }
        ],
        "relationship": "friendly",
        "maxTriggersPerTurn": 2
      }
    ]
  },
  "FAL-W11": {
    "id": "FAL-W11",
    "name": "Vaelith, the Unspoken",
    "element": "water",
    "type": "creature",
    "baseScore": 2,
    "description": "Whenever a friendly spell is prevented, gain 4 score and draw 2. Whenever a friendly spell resolves, lose 1 score.",
    "effects": [
      {
        "trigger": "onSpellPrevented",
        "actions": [
          {
            "type": "increase-score",
            "amount": 4,
            "target": "source"
          },
          {
            "type": "draw-cards",
            "amount": 2
          }
        ],
        "relationship": "friendly"
      },
      {
        "trigger": "onSpellResolved",
        "actions": [
          {
            "type": "reduce-score",
            "amount": 1,
            "target": "source",
            "friendly": true
          }
        ],
        "relationship": "friendly"
      }
    ],
    "legendary": true
  },
  "FAL-W12": {
    "id": "FAL-W12",
    "name": "The Eye Beneath All",
    "element": "water",
    "type": "support",
    "baseScore": 0,
    "description": "Whenever you draw a card, friendly creatures in this lane gain 1 score. At the end of each turn, discard 2.",
    "effects": [
      {
        "trigger": "onCardDrawn",
        "actions": [
          {
            "type": "increase-score",
            "amount": 1,
            "target": "friendly-in-source-lane"
          }
        ],
        "relationship": "friendly"
      },
      {
        "trigger": "onTurnEnd",
        "actions": [
          {
            "type": "discard-cards",
            "amount": 2,
            "player": "self"
          }
        ]
      }
    ],
    "legendary": true
  }
};
