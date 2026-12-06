import { motion } from "framer-motion";
import { ArrowDownRight, BookOpen, CircleHelp, Flame, Globe, Users, Waves } from "lucide-react";
import { Button } from "../components/ui/button";
import { useTutorialStore } from "../components/tutorial/tutorialStore";

interface MainMenuProps {
  onLocal: () => void;
  onOnline: () => void;
  onDecks: () => void;
}

export function MainMenu({ onLocal, onOnline, onDecks }: MainMenuProps) {
  const openTutorial = useTutorialStore((state) => state.openTutorial);

  return (
    <main className="home-screen">
      <div className="home-glow home-glow-left" />
      <div className="home-glow home-glow-right" />
      <header className="site-header home-header">
        <a className="brand" href="#" aria-label="Fourfold home">
          <span className="brand-mark"><span>F</span></span>
          <span className="brand-name">FOURFOLD<small>THE ELEMENTAL CONFLICT</small></span>
        </a>
        <div className="header-actions">
          <Button variant="ghost" onClick={openTutorial}><CircleHelp size={16} /> How to play</Button>
          <Button variant="ghost" onClick={onDecks}><BookOpen size={16} /> Deck forge</Button>
        </div>
      </header>

      <motion.section className="hero" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="hero-kicker"><span /> A TWO-PLAYER CARD GAME <span /></div>
        <h1>Four elements.<br /><em>One</em> battlefield.</h1>
        <p className="hero-intro">Outthink your rival. Commit your creatures in secret. Claim the lanes before the truth is revealed.</p>
        <div className="hero-actions">
          <Button className="hero-start" onClick={onLocal}><Users size={17} /> Local game</Button>
          <Button className="hero-start" variant="secondary" onClick={onOnline}><Globe size={17} /> Online game</Button>
          <Button variant="ghost" onClick={onDecks}>Build your decks <ArrowDownRight size={16} /></Button>
        </div>
        <p className="mode-hint">Local: two players share this device. Online: each player uses their own device.</p>
        <div className="element-orbit" aria-hidden="true">
          <span className="orbit-line" />
          <span className="orbit-symbol orbit-fire"><Flame /></span>
          <span className="orbit-symbol orbit-water"><Waves /></span>
          <span className="orbit-symbol orbit-wind">⌁</span>
          <span className="orbit-symbol orbit-earth">⬡</span>
          <span className="orbit-core">✦</span>
        </div>
      </motion.section>

      <footer className="home-footer">
        <span>THREE LANES · SIX MODULES · FOUR ELEMENTS</span>
        <span>SAME DEVICE OR ACROSS THE TABLE</span>
      </footer>
    </main>
  );
}
