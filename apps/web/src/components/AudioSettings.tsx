import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { audioManager } from "../lib/audio";
import "./AudioSettings.css";

export function AudioSettings() {
  const [open, setOpen] = useState(false);

  const [settings, setSettings] = useState(
    () => audioManager.getSettings(),
  );

  const containerRef = useRef<HTMLDivElement>(null);

  const updateMusic = (volume: number) => {
    audioManager.setMusicVolume(volume);
    setSettings(audioManager.getSettings());
  };

  const updateSfx = (volume: number) => {
    audioManager.setSfxVolume(volume);
    setSettings(audioManager.getSettings());
  };

  const toggleMute = () => {
    audioManager.setMuted(!settings.muted);
    setSettings(audioManager.getSettings());
  };

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutside,
    );

    document.addEventListener(
      "keydown",
      handleKey,
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutside,
      );

      document.removeEventListener(
        "keydown",
        handleKey,
      );
    };
  }, [open]);

  return (
    <div
      className="ff-audio-settings"
      ref={containerRef}
    >
      <AnimatePresence>
        {open && (
          <motion.section
            id="ff-audio-panel"
            className="ff-audio-panel"
            aria-label="Audio settings"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <header className="ff-audio-header">
              <h2>Audio Settings</h2>

              <button
                type="button"
                className="ff-audio-close"
                aria-label="Close audio settings"
                data-audio-sound="back"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="ff-audio-control">
              <label htmlFor="ff-music-volume">
                Music

                <span>
                  {Math.round(
                    settings.musicVolume * 100,
                  )}%
                </span>
              </label>

              <input
                id="ff-music-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(
                  settings.musicVolume * 100,
                )}
                onChange={(event) =>
                  updateMusic(
                    Number(event.target.value) / 100,
                  )
                }
              />
            </div>

            <div className="ff-audio-control">
              <label htmlFor="ff-sfx-volume">
                Sound Effects

                <span>
                  {Math.round(
                    settings.sfxVolume * 100,
                  )}%
                </span>
              </label>

              <input
                id="ff-sfx-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(
                  settings.sfxVolume * 100,
                )}
                onChange={(event) =>
                  updateSfx(
                    Number(event.target.value) / 100,
                  )
                }
                onPointerUp={() =>
                  audioManager.playSfx("menuHover")
                }
                onKeyUp={(event) => {
                  if (
                    event.key.startsWith("Arrow")
                  ) {
                    audioManager.playSfx("menuHover");
                  }
                }}
              />
            </div>

            <button
              type="button"
              className="ff-audio-mute"
              aria-pressed={settings.muted}
              onClick={toggleMute}
            >
              {settings.muted ? (
                <VolumeX size={17} />
              ) : (
                <Volume2 size={17} />
              )}

              {settings.muted
                ? "Unmute Audio"
                : "Mute Audio"}
            </button>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        className="ff-audio-toggle"
        aria-label="Audio settings"
        aria-expanded={open}
        aria-controls="ff-audio-panel"
        onClick={() => setOpen((previous) => !previous)}
      >
        {settings.muted ? (
          <VolumeX size={21} />
        ) : (
          <Volume2 size={21} />
        )}
      </button>
    </div>
  );
}