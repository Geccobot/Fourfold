interface FourfoldLogoProps {
  compact?: boolean;
}

export function FourfoldLogo({
  compact = false,
}: FourfoldLogoProps) {
  return (
    <div
      className={`ff-brand ${compact ? "ff-brand-compact" : ""}`}
    >
      <svg
        className="ff-emblem"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <g
          transform="translate(50 50)"
          stroke="currentColor"
          strokeWidth="1.2"
        >
          <circle
            className="ff-emblem-ring"
            r="39"
            strokeDasharray="1 5"
            opacity=".6"
          />
          <circle r="32" opacity=".4" />

          <path d="M0 -29 L29 0 L0 29 L-29 0 Z" />

          <path d="M0 -29 V29 M-29 0 H29" />

          <path d="M-14 -14 L14 14 M14 -14 L-14 14" />

          <path
            d="M0 -20 L20 0 L0 20 L-20 0 Z"
            opacity=".6"
          />
        </g>
      </svg>

      <h1 className="ff-wordmark">FOURFOLD</h1>

      <div className="ff-brand-divider" />
    </div>
  );
}