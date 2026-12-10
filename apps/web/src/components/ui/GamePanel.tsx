import type {
  HTMLAttributes,
  ReactNode,
} from "react";

import "./GameUI.css";

interface GamePanelProps
  extends HTMLAttributes<HTMLElement> {
  title?: string;
  footer?: ReactNode;
  accent?: "gold" | "fire" | "water" | "wind" | "earth";
}

export function GamePanel({
  children,
  title,
  footer,
  accent = "gold",
  className = "",
  ...props
}: GamePanelProps) {
  return (
    <section
      {...props}
      className={[
        "ff-game-panel",
        `ff-game-panel--${accent}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className="ff-game-panel-frame"
        aria-hidden="true"
      />

      <span
        className="ff-panel-corner ff-panel-corner--tl"
        aria-hidden="true"
      />

      <span
        className="ff-panel-corner ff-panel-corner--tr"
        aria-hidden="true"
      />

      <span
        className="ff-panel-corner ff-panel-corner--bl"
        aria-hidden="true"
      />

      <span
        className="ff-panel-corner ff-panel-corner--br"
        aria-hidden="true"
      />

      {title && (
        <header className="ff-game-panel-header">
          <span aria-hidden="true" />

          <h2>{title}</h2>

          <span aria-hidden="true" />
        </header>
      )}

      <div className="ff-game-panel-content">
        {children}
      </div>

      {footer && (
        <footer className="ff-game-panel-footer">
          {footer}
        </footer>
      )}
    </section>
  );
}