import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { createPortal } from "react-dom";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

import {
  Search,
  X,
} from "lucide-react";

import { HiddenCard } from "../cards/Card";
import { GameButton } from "../ui/GameButton";

interface BattlefieldCardProps {
  revealed: boolean;
  name: string;
  element: string;
  badge: ReactNode;
  description?: string;
  inspectionEnabled?: boolean;
}

export function BattlefieldCard({
  revealed,
  name,
  element,
  badge,
  description,
  inspectionEnabled = true,
}: BattlefieldCardProps) {
  const [inspecting, setInspecting] =
    useState(false);

  const previousRevealed = useRef(revealed);

  const [revealing, setRevealing] =
    useState(false);

  const closeRef =
    useRef<HTMLButtonElement>(null);

  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const wasRevealed =
      previousRevealed.current;

    previousRevealed.current = revealed;

    if (!wasRevealed && revealed) {
      setRevealing(true);
    }
  }, [revealed]);

  useEffect(() => {
    if (!revealing) return;

    const timeout = window.setTimeout(
      () => setRevealing(false),
      600,
    );

    return () => window.clearTimeout(timeout);
  }, [revealing]);

  useEffect(() => {
    if (!inspecting) return;

    if (!revealed || !inspectionEnabled) {
      setInspecting(false);
      return;
    }

    closeRef.current?.focus();

    const handleKey = (
      event: KeyboardEvent,
    ) => {
      if (event.key === "Escape") {
        setInspecting(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleKey,
    );

    return () =>
      window.removeEventListener(
        "keydown",
        handleKey,
      );
  }, [
    inspecting,
    revealed,
    inspectionEnabled,
  ]);

  return (
    <>
      <motion.span
        className={[
          "ff-battle-card",
          revealed
            ? `element-${element}`
            : "is-hidden",
          revealing
            ? "is-revealing"
            : "",
        ].join(" ")}
        initial={
          reduceMotion
            ? false
            : {
                opacity: 0,
                scale: 1.12,
                y: -12,
              }
        }
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.28,
          ease: "easeOut",
        }}
      >
        {!revealed ? (
          <HiddenCard />
        ) : (
          <span
            className={`revealed-chip element-${element}`}
          >
            <span className="chip-head">
              <span>{name}</span>
              <b>{badge}</b>
            </span>

            {description && (
              <small className="chip-text">
                {description}
              </small>
            )}

            {inspectionEnabled && (
              <button
                type="button"
                className="ff-battle-inspect"
                aria-label={`Inspect ${name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setInspecting(true);
                }}
                onKeyDown={(event) => {
                  event.stopPropagation();
                }}
              >
                <Search size={13} />
                Inspect
              </button>
            )}
          </span>
        )}
      </motion.span>

      {revealed &&
        inspectionEnabled &&
        createPortal(
          <AnimatePresence>
            {inspecting && (
              <motion.div
                className="ff-battle-inspect-backdrop"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0 }
                }
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(event) => {
                  event.stopPropagation();
                  setInspecting(false);
                }}
              >
                <motion.section
                  className={`ff-battle-inspect-panel element-${element}`}
                  role="dialog"
                  aria-modal="true"
                  aria-label={name}
                  initial={
                    reduceMotion
                      ? false
                      : {
                          scale: 0.96,
                          y: 12,
                        }
                  }
                  animate={{
                    scale: 1,
                    y: 0,
                  }}
                  exit={{
                    scale: reduceMotion ? 1 : 0.96,
                  }}
                  onClick={(event) =>
                    event.stopPropagation()
                  }
                >
                  <header>
                    <span>
                      {element.toUpperCase()}
                    </span>

                    <button
                      ref={closeRef}
                      type="button"
                      className="ff-inspect-close"
                      aria-label="Close inspection"
                      data-audio-sound="back"
                      onClick={() =>
                        setInspecting(false)
                      }
                    >
                      <X size={20} />
                    </button>
                  </header>

                  <h2>{name}</h2>

                  <div className="ff-inspect-badge">
                    {badge}
                  </div>

                  <div className="ff-inspect-rules">
                    {description ||
                      "No additional rules text."}
                  </div>

                  <GameButton
                    fullWidth
                    data-audio-sound="back"
                    onClick={() =>
                      setInspecting(false)
                    }
                  >
                    Close
                  </GameButton>
                </motion.section>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}