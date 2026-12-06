import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { DeckBuilder } from "./pages/DeckBuilder";
import { GameScreen } from "./pages/GameScreen";
import { LocalSetup } from "./pages/LocalSetup";
import { MainMenu } from "./pages/MainMenu";
import { OnlineSetup } from "./pages/OnlineSetup";
import { HowToPlay } from "./components/tutorial/HowToPlay";
import { ONLINE_POLL_MS, useGameStore } from "./stores/gameStore";

/** A join code from a shared link such as http://host:5173/?join=ABC123. */
function readJoinCode(): string {
  const code = new URLSearchParams(window.location.search).get("join");
  return code ? code.trim().toUpperCase() : "";
}

export default function App() {
  const screen = useGameStore((state) => state.screen);
  const mode = useGameStore((state) => state.mode);
  const online = useGameStore((state) => state.online);
  const openScreen = useGameStore((state) => state.openScreen);
  const setDeckPlayer = useGameStore((state) => state.setDeckPlayer);
  const refreshOnline = useGameStore((state) => state.refreshOnline);
  const resumeOnline = useGameStore((state) => state.resumeOnline);
  const [joinCode] = useState(readJoinCode);
  // Where the deck forge returns to.
  const [forgeReturn, setForgeReturn] = useState<"home" | "local-setup" | "online-setup">("home");

  // After a refresh, rejoin this tab's online seat; a shared link opens the join form.
  useEffect(() => {
    void resumeOnline().then(() => {
      if (joinCode && !useGameStore.getState().online) openScreen("online-setup");
    });
  }, [resumeOnline, openScreen, joinCode]);

  // Online, keep asking the server for the opponent's moves (or whether they joined).
  const polling = mode === "online" && online !== null;
  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => void refreshOnline(), ONLINE_POLL_MS);
    return () => window.clearInterval(timer);
  }, [polling, refreshOnline]);

  const openForge = (from: typeof forgeReturn) => {
    setForgeReturn(from);
    openScreen("decks");
  };

  return (
    // Each screen fades in. There is deliberately no exit animation: an
    // AnimatePresence "wait" transition waited on every animated card that had
    // ever been on the outgoing screen and could hang after a full match,
    // leaving a blank page instead of the next screen.
    <>
      <motion.div key={screen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
        {screen === "home" && (
          <MainMenu
            onLocal={() => openScreen("local-setup")}
            onOnline={() => openScreen("online-setup")}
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
            onDecks={() => openForge("online-setup")}
            initialCode={joinCode}
          />
        )}
        {screen === "decks" && (
          <DeckBuilder
            onBack={() => openScreen(forgeReturn === "home" && useGameStore.getState().game ? "game" : forgeReturn)}
            onStart={() => openScreen("local-setup")}
          />
        )}
        {screen === "game" && <GameScreen onBack={() => openScreen("home")} onDecks={() => openForge("home")} />}
      </motion.div>
      <HowToPlay />
    </>
  );
}
