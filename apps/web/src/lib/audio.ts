import mainTheme from "../Music-SFX/Fourfold-MainTheme.wav";
import gameplayTheme from "../Music-SFX/Fourfold-Gameplay.wav";
import enterGame from "../Music-SFX/EnterGame.mp3";
import menuBack from "../Music-SFX/MenuBack.mp3";
import menuConfirm from "../Music-SFX/MenuConfirm.mp3";
import menuHover from "../Music-SFX/MenuHover.mp3";
import playCard from "../Music-SFX/PlayCard.mp3";

type MusicTrack = "title" | "gameplay";

type SoundEffect =
  | "enterGame"
  | "menuBack"
  | "menuConfirm"
  | "menuHover"
  | "playCard";

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const STORAGE_KEY = "fourfold-audio-settings";

const DEFAULT_SETTINGS: AudioSettings = {
  musicVolume: 0.35,
  sfxVolume: 0.65,
  muted: false,
};

const MUSIC_FILES: Record<MusicTrack, string> = {
  title: mainTheme,
  gameplay: gameplayTheme,
};

const SFX_FILES: Record<SoundEffect, string> = {
  enterGame,
  menuBack,
  menuConfirm,
  menuHover,
  playCard,
};

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function loadSettings(): AudioSettings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return { ...DEFAULT_SETTINGS };

    const parsed = JSON.parse(saved);

    return {
      musicVolume:
        typeof parsed.musicVolume === "number"
          ? clamp(parsed.musicVolume)
          : DEFAULT_SETTINGS.musicVolume,

      sfxVolume:
        typeof parsed.sfxVolume === "number"
          ? clamp(parsed.sfxVolume)
          : DEFAULT_SETTINGS.sfxVolume,

      muted: parsed.muted === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

class AudioManager {
  private music: HTMLAudioElement | null = null;
  private currentTrack: MusicTrack | null = null;

  private musicTracks = new Map<
    HTMLAudioElement,
    number
  >();

  private fadingTracks = new Map<
    HTMLAudioElement,
    number
  >();

  private activeEffects = new Map<
    HTMLAudioElement,
    SoundEffect
  >();

  private settings = loadSettings();

  private lastHoverTime = -Infinity;

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  private saveSettings() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(this.settings),
      );
    } catch {
      // Audio still works if storage is unavailable.
    }
  }

  private applyVolumes() {
    for (const [track, gain] of this.musicTracks) {
      track.volume = this.settings.muted
        ? 0
        : clamp(this.settings.musicVolume * gain);
    }

    for (const [effect, type] of this.activeEffects) {
      const multiplier =
        type === "menuHover" ? 0.45 : 1;

      effect.volume = this.settings.muted
        ? 0
        : clamp(this.settings.sfxVolume * multiplier);
    }
  }

  private fade(
    audio: HTMLAudioElement,
    target: number,
    duration: number,
    onComplete?: () => void,
  ) {
    const previous = this.fadingTracks.get(audio);

    if (previous !== undefined) {
      cancelAnimationFrame(previous);
    }

    const initial = this.musicTracks.get(audio) ?? 0;
    const start = performance.now();

    const update = (now: number) => {
      const progress = Math.min(
        (now - start) / duration,
        1,
      );

      const gain =
        initial + (target - initial) * progress;

      this.musicTracks.set(audio, gain);
      this.applyVolumes();

      if (progress < 1) {
        this.fadingTracks.set(
          audio,
          requestAnimationFrame(update),
        );
      } else {
        this.fadingTracks.delete(audio);
        onComplete?.();
      }
    };

    this.fadingTracks.set(
      audio,
      requestAnimationFrame(update),
    );
  }

  playMusic(track: MusicTrack) {
    if (this.currentTrack === track && this.music) {
      if (this.music.paused) {
        void this.music.play().catch(() => {});
      }

      return;
    }

    const previousMusic = this.music;
    const nextMusic = new Audio(MUSIC_FILES[track]);

    nextMusic.loop = true;
    nextMusic.volume = 0;
    nextMusic.preload = "auto";

    this.music = nextMusic;
    this.currentTrack = track;

    this.musicTracks.set(nextMusic, 0);

    void nextMusic.play().catch(() => {});

    this.fade(nextMusic, 1, 1000);

    if (previousMusic) {
      this.fade(previousMusic, 0, 1000, () => {
        previousMusic.pause();
        previousMusic.currentTime = 0;
        this.musicTracks.delete(previousMusic);
      });
    }
  }

  unlock() {
    if (this.music?.paused) {
      void this.music.play().catch(() => {});
    }
  }

  playSfx(effect: SoundEffect) {
    if (this.settings.muted) return;
    if (this.settings.sfxVolume === 0) return;

    // Prevent rapid hover sounds from becoming overwhelming.
    if (effect === "menuHover") {
      const now = performance.now();

      if (now - this.lastHoverTime < 75) return;

      this.lastHoverTime = now;
    }

    const audio = new Audio(SFX_FILES[effect]);

    this.activeEffects.set(audio, effect);
    this.applyVolumes();

    const cleanup = () => {
      this.activeEffects.delete(audio);
    };

    audio.addEventListener("ended", cleanup, {
      once: true,
    });

    audio.addEventListener("error", cleanup, {
      once: true,
    });

    void audio.play().catch(cleanup);
  }

  setMusicVolume(volume: number) {
    this.settings.musicVolume = clamp(volume);
    this.applyVolumes();
    this.saveSettings();
  }

  setSfxVolume(volume: number) {
    this.settings.sfxVolume = clamp(volume);
    this.applyVolumes();
    this.saveSettings();
  }

  setMuted(muted: boolean) {
    this.settings.muted = muted;
    this.applyVolumes();
    this.saveSettings();
  }
}

export const audioManager = new AudioManager();