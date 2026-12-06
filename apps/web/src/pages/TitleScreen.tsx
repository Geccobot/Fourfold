import { motion, useReducedMotion } from "framer-motion";
import { FourfoldLogo } from "../components/FourfoldLogo";
import "./TitleScreen.css";

interface TitleScreenProps {
  onPlay: () => void;
}

export function FourfoldAtmosphere() {
  return (
    <div className="ff-atmosphere" aria-hidden="true">
      <div className="ff-ambient-glow" />

      {Array.from({ length: 36 }, (_, index) => (
        <span
          key={index}
          className="ff-particle"
          style={{
            left: `${(index * 37 + 7) % 100}%`,
            top: `${(index * 23 + 11) % 100}%`,
            width: index % 3 === 0 ? 3 : 2,
            height: index % 3 === 0 ? 3 : 2,
            animationDelay: `${-(index % 9)}s`,
            animationDuration: `${8 + (index % 7)}s`,
          }}
        />
      ))}
    </div>
  );
}

export function TitleScreen({ onPlay }: TitleScreenProps) {
  const reduceMotion = useReducedMotion();

  return (
    <main className="ff-screen ff-title-screen">
      <FourfoldAtmosphere />

      <motion.div
        className="ff-title-content"
        initial={reduceMotion ? false : {
          opacity: 0,
          scale: 0.96,
          filter: "blur(8px)",
        }}
        animate={{
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
        }}
        transition={{
          duration: reduceMotion ? 0 : 1.8,
          ease: "easeOut",
        }}
      >
        <FourfoldLogo />

        <motion.button
          type="button"
          className="ff-press-to-play"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            delay: reduceMotion ? 0 : 1.5,
            duration: reduceMotion ? 0 : 0.8,
          }}
          onClick={onPlay}
          autoFocus
        >
          <span>Press to Play</span>
        </motion.button>
      </motion.div>
    </main>
  );
}