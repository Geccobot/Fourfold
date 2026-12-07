
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { DeckBuilder } from "./pages/DeckBuilder";
import { GameScreen } from "./pages/GameScreen";
import { LocalSetup } from "./pages/LocalSetup";
import { MainMenu } from "./pages/MainMenu";
import { OnlineSetup } from "./pages/OnlineSetup";
import { TitleScreen } from "./pages/TitleScreen";

import { HowToPlay } from "./components/tutorial/HowToPlay";
import { AudioSettings } from "./components/AudioSettings";
import { GlobalAudio } from "./components/GlobalAudio";

import { audioManager } from "./lib/audio";
import "./pages/MobilePolish.css";

import {
  ONLINE_POLL_MS,
  useGameStore,
} from "./stores/gameStore";

function readJoinCode(): string {
  const code = new URLSearchParams(
    window.location.search,
  ).get("join");

  return code ? code.trim().toUpperCase() : "";
}

export default function App() {
  const screen = useGameStore((state) => state.screen);
  const mode = useGameStore((state) => state.mode);
  const online = useGameStore((state) => state.online);

  const openScreen = useGameStore(
    (state) => state.openScreen,
  );

  const setDeckPlayer = useGameStore(
    (state) => state.setDeckPlayer,
  );

  const refreshOnline = useGameStore(
    (state) => state.refreshOnline,
  );

  const resumeOnline = useGameStore(
    (state) => state.resumeOnline,
  );

  const reduceMotion = useReducedMotion();

  const [joinCode] = useState(readJoinCode);

  const [hasEntered, setHasEntered] = useState(
    () => Boolean(joinCode),
  );

  const [isRestoring, setIsRestoring] = useState(true);

  const [forgeReturn, setForgeReturn] = useState<
    "home" | "local-setup" | "online-setup"
  >("home");

  useEffect(() => {
    let active = true;

    void resumeOnline()
      .then(() => {
        if (!active) return;

        const currentState = useGameStore.getState();

        if (joinCode && !currentState.online) {
          openScreen("online-setup");
        }

        if (
          joinCode ||
          currentState.online ||
          currentState.screen !== "home"
        ) {
          setHasEntered(true);
        }
      })
      .catch((error) => {
        console.error(
          "Could not restore online session:",
          error,
        );

        if (active && joinCode) {
          openScreen("online-setup");
        }
      })
      .finally(() => {
        if (active) {
          setIsRestoring(false);
        }
      });

    return () => {
      active = false;
    };
  }, [resumeOnline, openScreen, joinCode]);

  const polling = mode === "online" && online !== null;

  useEffect(() => {
    if (!polling) return;

    const timer = window.setInterval(
      () => void refreshOnline(),
      ONLINE_POLL_MS,
    );

    return () => window.clearInterval(timer);
  }, [polling, refreshOnline]);

  const showTitle =
    !hasEntered &&
    screen === "home" &&
    !online;

  // Keep the main theme playing throughout the menus.
  // Only switch to gameplay music on the battlefield.
  useEffect(() => {
    if (isRestoring) return;

    audioManager.playMusic(
      screen === "game" ? "gameplay" : "title",
    );
  }, [screen, isRestoring]);

  const openForge = (from: typeof forgeReturn) => {
    setForgeReturn(from);
    openScreen("decks");
  };

  const enterGame = () => {
    audioManager.playMusic("title");
    audioManager.unlock();
    audioManager.playSfx("enterGame");

    setHasEntered(true);
  };

  if (isRestoring) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          background: "#090b0e",
        }}
        aria-busy="true"
      />
    );
  }

  return (
    <>
      <GlobalAudio />

      {showTitle ? (
        <TitleScreen onPlay={enterGame} />
      ) : (
        <>
          <motion.div
            key={screen}
            initial={
              reduceMotion ? false : { opacity: 0 }
            }
            animate={{ opacity: 1 }}
            transition={{
              duration: reduceMotion ? 0 : 0.18,
            }}
          >
            {screen === "home" && (
              <MainMenu
                onLocal={() =>
                  openScreen("local-setup")
                }
                onOnline={() =>
                  openScreen("online-setup")
                }
                onDecks={() => openForge("home")}
              />
            )}

            {screen === "local-setup" && (
              <LocalSetup
                onBack={() => openScreen("home")}
                onCustomize={(player) => {
                  setDeckPlayer(player);
                  openForge("local-setup");
                }}
              />
            )}

            {screen === "online-setup" && (
              <OnlineSetup
                onBack={() => openScreen("home")}
                onDecks={() =>
                  openForge("online-setup")
                }
                initialCode={joinCode}
              />
            )}

            {screen === "decks" && (
              <DeckBuilder
                onBack={() =>
                  openScreen(
                    forgeReturn === "home" &&
                      useGameStore.getState().game
                      ? "game"
                      : forgeReturn,
                  )
                }
                onStart={() =>
                  openScreen("local-setup")
                }
              />
            )}

            {screen === "game" && (
              <GameScreen
                onBack={() => openScreen("home")}
                onDecks={() => openForge("home")}
              />
            )}
          </motion.div>

          <HowToPlay />
        </>
      )}

      <AudioSettings />
    </>
  );
}
