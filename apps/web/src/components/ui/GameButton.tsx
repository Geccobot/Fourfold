import type { ButtonHTMLAttributes } from "react";
import "./GameUI.css";

interface GameButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  size?: "small" | "medium" | "large";
  fullWidth?: boolean;
}

export function GameButton({
  children,
  variant = "secondary",
  size = "medium",
  fullWidth = false,
  className = "",
  type = "button",
  ...props
}: GameButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={[
        "ff-game-button",
        `ff-game-button--${variant}`,
        `ff-game-button--${size}`,
        fullWidth ? "ff-game-button--full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        className="ff-game-button-frame"
        aria-hidden="true"
      />

      <span
        className="ff-game-button-shine"
        aria-hidden="true"
      />

      <span
        className="ff-game-button-diamond ff-game-button-diamond--left"
        aria-hidden="true"
      />

      <span className="ff-game-button-content">
        {children}
      </span>

      <span
        className="ff-game-button-diamond ff-game-button-diamond--right"
        aria-hidden="true"
      />
    </button>
  );
}