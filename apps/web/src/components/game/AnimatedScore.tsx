import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "framer-motion";

interface AnimatedScoreProps {
  value: number;
  className?: string;
}

interface ScoreChange {
  delta: number;
  revision: number;
}

export function AnimatedScore({
  value,
  className = "",
}: AnimatedScoreProps) {
  const previous = useRef(value);
  const revision = useRef(0);

  const reduceMotion = useReducedMotion();

  const [change, setChange] =
    useState<ScoreChange | null>(null);

  useEffect(() => {
    const delta = value - previous.current;

    previous.current = value;

    if (delta === 0) return;

    revision.current += 1;

    setChange({
      delta,
      revision: revision.current,
    });
  }, [value]);

  useEffect(() => {
    if (!change) return;

    const timeout = window.setTimeout(
      () => setChange(null),
      850,
    );

    return () => window.clearTimeout(timeout);
  }, [change]);

  return (
    <span
      className={[
        "ff-animated-score",
        className,
        change
          ? change.delta > 0
            ? "ff-score-increase"
            : "ff-score-decrease"
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <motion.span
        key={value}
        initial={
          reduceMotion
            ? false
            : { scale: 1.18 }
        }
        animate={{ scale: 1 }}
        transition={{ duration: 0.25 }}
        className="ff-score-value"
      >
        {value}
      </motion.span>

      <AnimatePresence>
        {change && !reduceMotion && (
          <motion.span
            key={change.revision}
            className="ff-score-delta"
            initial={{
              opacity: 0,
              y: 4,
            }}
            animate={{
              opacity: 1,
              y: -8,
            }}
            exit={{
              opacity: 0,
              y: -20,
            }}
            transition={{
              duration: 0.25,
            }}
            aria-hidden="true"
          >
            {change.delta > 0 ? "+" : ""}
            {change.delta}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}