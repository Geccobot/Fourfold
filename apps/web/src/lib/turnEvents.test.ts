import { describe, expect, it } from "vitest";
import { eventKind, eventText } from "./turnEvents";

describe("turn events", () => {
  it("uses the players' names instead of player ids", () => {
    expect(eventText("player2 drew 1 card.", { player1: "Ana", player2: "Ben" })).toBe("Ben drew 1 card.");
    expect(eventText("Ember Knight reduced Stone Warden.", { player1: "Ana", player2: "Ben" })).toBe(
      "Ember Knight reduced Stone Warden.",
    );
  });

  it("describes triggers in plain words", () => {
    const names = { player1: "Ana", player2: "Ben" };
    expect(eventText("The Willing Effigy activated onTurnEnd.", names)).toBe(
      "The Willing Effigy triggered at the end of the turn.",
    );
    expect(eventText("Ash Seer activated onReveal.", names)).toBe("Ash Seer triggered when revealed.");
  });

  it("marks gains, losses, protection and non-events differently", () => {
    expect(eventKind("score-increased").tone).toBe("gain");
    expect(eventKind("creature-destroyed").tone).toBe("loss");
    expect(eventKind("module-protected").tone).toBe("guard");
    expect(eventKind("effect-fizzled").tone).toBe("quiet");
    expect(eventKind("creature-revealed").tone).toBe("quiet");
  });
});
