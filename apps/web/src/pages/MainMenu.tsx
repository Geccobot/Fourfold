import {
  motion,
  useReducedMotion,
} from "framer-motion";

import { FourfoldLogo } from "../components/FourfoldLogo";
import { GameButton } from "../components/ui/GameButton";
import { useTutorialStore } from "../components/tutorial/tutorialStore";
import { FourfoldAtmosphere } from "./TitleScreen";

import "./TitleScreen.css";

interface MainMenuProps {
  onLocal: () => void;
  onOnline: () => void;
  onDecks: () => void;
}

export function MainMenu({
  onLocal,
  onOnline,
  onDecks,
}: MainMenuProps) {
  const openTutorial = useTutorialStore(
    (state) => state.openTutorial,
  );

  const reduceMotion = useReducedMotion();

  const menuItems = [
    {
      label: "Local Game",
      action: onLocal,
      primary: true,
    },
    {
      label: "Online Game",
      action: onOnline,
      primary: false,
    },
    {
      label: "Deck Forge",
      action: onDecks,
      primary: false,
    },
    {
      label: "How to Play",
      action: () => openTutorial(),
      primary: false,
    },
  ];

  return (
    <main className="ff-screen ff-main-menu">
      <FourfoldAtmosphere />

      <div className="ff-menu-content">
        <motion.div
          initial={
            reduceMotion
              ? false
              : {
                  opacity: 0,
                  y: 24,
                  scale: 1.08,
                }
          }
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
          }}
          transition={{
            duration: reduceMotion ? 0 : 0.7,
            ease: "easeOut",
          }}
        >
          <FourfoldLogo compact />
        </motion.div>

        <nav
          className="ff-menu-navigation"
          aria-label="Main menu"
        >
          {menuItems.map((item, index) => (
            <motion.div
              key={item.label}
              style={{ width: "100%" }}
              initial={
                reduceMotion
                  ? false
                  : {
                      opacity: 0,
                      y: 12,
                    }
              }
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                delay: reduceMotion
                  ? 0
                  : 0.25 + index * 0.12,
                duration: reduceMotion ? 0 : 0.4,
              }}
            >
              <GameButton
                variant={
                  item.primary
                    ? "primary"
                    : "secondary"
                }
                size="large"
                fullWidth
                onClick={item.action}
              >
                {item.label}
              </GameButton>
            </motion.div>
          ))}
        </nav>
      </div>
    </main>
  );
}