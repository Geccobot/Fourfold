
import {
  useEffect,
  useRef,
  useState,
} from "react";

import { createPortal } from "react-dom";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  Maximize2,
  X,
} from "lucide-react";

import { ELEMENT_LABELS } from "../../data/cards";

import type {
  CardDefinition,
} from "@fourfold/game-engine/types";

import "./CardPolish.css";

interface CardProps {
  card: CardDefinition;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

const elementGlyph = {
  fire: "✦",
  water: "◒",
  wind: "⌁",
  earth: "⬡",
} as const;

const KEYWORD_PATTERN =
  /\b(revealed|reveal|prevented|prevent|discard|sacrifice|move|draw|destroy|return|lock|protect|resist|score|priority|delayed)\b/gi;

function EffectText({ text }: { text: string }) {
  const parts = text.split(KEYWORD_PATTERN);

  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <strong
            className="ff-card-keyword"
            key={index}
          >
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

function CardFace({
  card,
}: {
  card: CardDefinition;
}) {
  const type = card.type ?? "creature";

  return (
    <>
      <span
        className="card-art ff-card-art"
        aria-hidden="true"
      >
        <span className="ff-card-art-ring" />

        <span className="ff-card-art-diamond" />

        <span className="card-art-glyph">
          {elementGlyph[card.element]}
        </span>

        <span className="card-score ff-card-score">
          {type === "spell"
            ? "✧"
            : type === "support"
              ? "◈"
              : card.baseScore}
        </span>
      </span>

      <span className="card-copy ff-card-copy">
        <span className="card-name ff-card-name">
          {card.name}
        </span>

        <span className="card-element ff-card-element">
          {ELEMENT_LABELS[card.element]}

          <span aria-hidden="true">·</span>

          {type}
        </span>

        <span
          className="ff-card-divider"
          aria-hidden="true"
        />

        {card.description && (
          <span className="card-description ff-card-description">
            <EffectText text={card.description} />
          </span>
        )}

        <span
          className="ff-card-ornament"
          aria-hidden="true"
        >
          ◇
        </span>
      </span>
    </>
  );
}

function CardInspection({
  card,
  onClose,
}: {
  card: CardDefinition;
  onClose: () => void;
}) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    const previousFocus =
      document.activeElement as HTMLElement | null;

    dialog.showModal();

    return () => {
      dialog.close();

      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="ff-card-inspection-dialog"
      aria-label={`Inspect ${card.name}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        event.stopPropagation();

        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div
        className="ff-card-inspection-content"
        initial={
          reduceMotion
            ? false
            : {
                opacity: 0,
                scale: 0.94,
                y: 12,
              }
        }
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.22,
          ease: "easeOut",
        }}
      >
        <button
          type="button"
          className="ff-inspection-close"
          aria-label="Close card inspection"
          data-audio-sound="back"
          onClick={onClose}
          autoFocus
        >
          <X size={20} />
        </button>

        <div
          className={[
            "creature-card",
            "ff-card",
            "ff-card-inspected",
            `element-${card.element}`,
            `ff-card-type-${card.type ?? "creature"}`,
          ].join(" ")}
        >
          <CardFace card={card} />
        </div>

        <p className="ff-inspection-hint">
          Press Esc to close
        </p>
      </motion.div>
    </dialog>,
    document.body,
  );
}

export function Card({
  card,
  selected = false,
  onClick,
  compact = false,
}: CardProps) {
  const [inspecting, setInspecting] =
    useState(false);

  const reduceMotion = useReducedMotion();

  const openInspection = () => {
    setInspecting(true);
  };

  const classes = [
    "creature-card",
    "ff-card",
    `element-${card.element}`,
    `ff-card-type-${card.type ?? "creature"}`,
    selected ? "is-selected" : "",
    compact ? "is-compact" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div
        className={[
          "ff-card-shell",
          compact ? "ff-card-shell-compact" : "",
        ].join(" ")}
      >
        <motion.button
          type="button"
          layout
          className={classes}
          whileHover={
            reduceMotion
              ? undefined
              : {
                  y: compact ? -5 : -2,
                }
          }
          whileTap={
            reduceMotion
              ? undefined
              : { scale: 0.98 }
          }
          onClick={onClick ?? openInspection}
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            openInspection();
          }}
          aria-pressed={
            onClick ? selected : undefined
          }
          aria-label={
            onClick
              ? `Select ${card.name}`
              : `Inspect ${card.name}`
          }
        >
          <CardFace card={card} />
        </motion.button>

        <button
          type="button"
          className="ff-card-inspect-button"
          aria-label={`Inspect ${card.name}`}
          title="Inspect card"
          onClick={(event) => {
            event.stopPropagation();
            openInspection();
          }}
        >
          <Maximize2 size={13} />
        </button>
      </div>

      {inspecting && (
        <CardInspection
          card={card}
          onClose={() => setInspecting(false)}
        />
      )}
    </>
  );
}

export function HiddenCard() {
  return (
    <div
      className="hidden-card"
      aria-label="Unrevealed creature"
    >
      <span aria-hidden="true">✦</span>
      <small>UNREVEALED</small>
    </div>
  );
}