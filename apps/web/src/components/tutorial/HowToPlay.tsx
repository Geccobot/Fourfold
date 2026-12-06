import { useEffect } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { Button } from "../ui/button";
import { useTutorialStore } from "./tutorialStore";

/*
 * How to Play: ported from the "How to Play" guide on the Q-tutorial-of-game
 * branch (old sandbox UI) and updated for this app. It opens by itself the
 * first time someone visits, can be skipped, and can be reopened at any time.
 */

interface TutorialStep {
  title: string;
  body: React.ReactNode;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "The goal",
    body: (
      <>
        <p>
          Two players compete across three lanes. Build your score, win more lanes than your
          opponent, and claim the round. The first player to win two rounds wins the match.
        </p>
        <p>
          Each lane is your module against the opponent&apos;s module directly across from it.
          Online, your side of the board is at the bottom; on a shared device, Player One&apos;s
          side is.
        </p>
      </>
    ),
  },
  {
    title: "Playing a card",
    body: (
      <ol>
        <li>
          <strong>Click a card</strong> in your hand to select it. Each card says what it does.
        </li>
        <li>
          <strong>Click a highlighted module</strong> to play it there. Creatures go on your own
          modules. A module marked <strong>Locked</strong> can&apos;t be used for now.
        </li>
        <li>
          If the card has a target, a banner asks you to pick one: <strong>click a highlighted
          card or module</strong>. You can only target cards already on the board.
        </li>
        <li>
          Cards are played <strong>face down</strong>. Your opponent sees that you played
          something, but not what.
        </li>
      </ol>
    ),
  },
  {
    title: "Turns and responses",
    body: (
      <>
        <p>Every turn gives three chances to act, one card each:</p>
        <ol>
          <li>The active player plays a card or passes.</li>
          <li>The other player may respond with a card, or pass.</li>
          <li>The active player gets a final response.</li>
        </ol>
        <p>
          Then every card flips face up and their effects happen. Press <strong>Pass</strong> to
          keep your cards for later: both players draw a card at the start of each turn.
        </p>
        <p>
          Online, each move has a <strong>45-second clock</strong>. If it runs out, you pass
          automatically.
        </p>
      </>
    ),
  },
  {
    title: "Winning",
    body: (
      <>
        <p>
          The higher total in a lane wins it; a tie awards it to neither player. A round lasts
          three turns, and whoever wins more lanes takes the round. First to two rounds wins.
        </p>
        <p>
          Run out of cards in your hand and deck and you lose, so don&apos;t spend everything
          early.
        </p>
        <p>
          Decks are exactly 20 cards, at most 2 copies of each. Start with a prebuilt deck, or
          build your own in the <strong>Deck forge</strong>. Play <strong>Local</strong> on one
          device, or <strong>Online</strong> by sharing a game code.
        </p>
      </>
    ),
  },
];

export function HowToPlay() {
  const open = useTutorialStore((state) => state.open);
  const step = useTutorialStore((state) => state.step);
  const closeTutorial = useTutorialStore((state) => state.closeTutorial);
  const goToStep = useTutorialStore((state) => state.goToStep);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeTutorial();
      if (event.key === "ArrowRight" && step < TUTORIAL_STEPS.length - 1) goToStep(step + 1);
      if (event.key === "ArrowLeft" && step > 0) goToStep(step - 1);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, step, closeTutorial, goToStep]);

  if (!open) return null;

  const current = TUTORIAL_STEPS[step];
  const last = step === TUTORIAL_STEPS.length - 1;

  return (
    <div
      className="guide-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeTutorial();
      }}
    >
      <section
        className="how-to-play-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
      >
        <div className="guide-heading">
          <div>
            <p className="eyebrow">
              HOW TO PLAY · STEP {step + 1} OF {TUTORIAL_STEPS.length}
            </p>
            <h2 id="how-to-play-title">{current.title}</h2>
          </div>
          <button className="guide-close" onClick={closeTutorial} aria-label="Close How to Play">
            <X size={18} />
          </button>
        </div>

        <div className="guide-section">{current.body}</div>

        <div className="guide-dots" aria-hidden="true">
          {TUTORIAL_STEPS.map((item, index) => (
            <span key={item.title} className={index === step ? "is-current" : ""} />
          ))}
        </div>

        <div className="guide-actions">
          <Button variant="ghost" onClick={closeTutorial}>
            Skip tutorial
          </Button>
          <div className="guide-nav">
            {step > 0 && (
              <Button variant="secondary" onClick={() => goToStep(step - 1)}>
                <ArrowLeft size={15} /> Back
              </Button>
            )}
            {last ? (
              <Button onClick={closeTutorial} autoFocus>
                Start playing
              </Button>
            ) : (
              <Button onClick={() => goToStep(step + 1)} autoFocus>
                Next <ArrowRight size={15} />
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
