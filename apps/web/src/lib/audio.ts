
import mainTheme from "../Music-SFX/Fourfold-MainTheme.mp3";
import gameplayTheme from "../Music-SFX/Fourfold-Gameplay.mp3";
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
  private tracks = new Map<MusicTrack, HTMLAudioElement>();

  private currentTrack: MusicTrack | null = null;
  private desiredTrack: MusicTrack = "title";

  private unlocked = false;
  private initialized = false;

  private requestId = 0;

  private pending:
    | { track: MusicTrack; id: number }
    | null = null;

  private musicTracks = new Map<HTMLAudioElement, number>();

  private fadingTracks = new Map<HTMLAudioElement, number>();

  private activeEffects = new Map<HTMLAudioElement, SoundEffect>();

  private settings = loadSettings();

  private lastHoverTime = -Infinity;

  private initialize() {
    if (this.initialized) return;

    this.initialized = true;

    for (const track of Object.keys(MUSIC_FILES) as MusicTrack[]) {
      const audio = new Audio();

      audio.preload = "auto";
      audio.loop = true;
      audio.volume = 0;
      audio.muted = this.settings.muted;
      audio.src = MUSIC_FILES[track];

      this.tracks.set(track, audio);
      this.musicTracks.set(audio, 0);

      audio.load();
    }
  }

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
      // Audio still works without local storage.
    }
  }

  private applyVolumes() {
    for (const [track, gain] of this.musicTracks) {
      track.muted = this.settings.muted;

      track.volume = this.settings.muted
        ? 0
        : clamp(this.settings.musicVolume * gain);
    }

    for (const [effect, type] of this.activeEffects) {
      const multiplier =
        type === "menuHover" ? 0.45 : 1;

      effect.muted = this.settings.muted;

      effect.volume = this.settings.muted
        ? 0
        : clamp(this.settings.sfxVolume * multiplier);
    }
  }

  private cancelFade(audio: HTMLAudioElement) {
    const previous = this.fadingTracks.get(audio);

    if (previous !== undefined) {
      cancelAnimationFrame(previous);
      this.fadingTracks.delete(audio);
    }
  }

  private fade(
    audio: HTMLAudioElement,
    target: number,
    duration: number,
    onComplete?: () => void,
  ) {
    this.cancelFade(audio);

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

  private startTrack(track: MusicTrack) {
    const nextMusic = this.tracks.get(track);

    if (!nextMusic) return;

    if (this.pending?.track === track) return;

    if (
      this.currentTrack === track &&
      !nextMusic.paused &&
      !this.pending
    ) {
      return;
    }

    const id = ++this.requestId;

    this.pending = { track, id };

    this.cancelFade(nextMusic);

    if (this.currentTrack !== track) {
      this.musicTracks.set(nextMusic, 0);
      this.applyVolumes();
    }

    void nextMusic.play()
      .then(() => {
        if (id !== this.requestId) {
          if (
            this.desiredTrack !== track &&
            this.currentTrack !== track
          ) {
            nextMusic.pause();
          }

          return;
        }

        this.pending = null;
        this.currentTrack = track;

        this.fade(nextMusic, 1, 800);

        for (const [otherTrack, audio] of this.tracks) {
          if (otherTrack === track) continue;

          this.fade(audio, 0, 800, () => {
            if (this.desiredTrack !== otherTrack) {
              audio.pause();
              audio.currentTime = 0;
            }
          });
        }
      })
      .catch((error) => {
        if (id !== this.requestId) return;

        this.pending = null;

        if (error?.name !== "NotAllowedError") {
          console.warn(
            "Fourfold music playback failed:",
            error,
          );
        }

        // Retry on the next user interaction.
      });
  }

  playMusic(track: MusicTrack) {
    this.initialize();

    this.desiredTrack = track;

    if (!this.unlocked) return;

    this.startTrack(track);
  }

  unlock() {
    this.initialize();

    this.unlocked = true;

    this.startTrack(this.desiredTrack);
  }

  playSfx(effect: SoundEffect) {
    if (this.settings.muted) return;
    if (this.settings.sfxVolume === 0) return;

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
