import { soundEngine } from '../audio/soundEngine';

export interface AudioAdGameHooks {
  isRaceActive: () => boolean;
  isSoloRace: () => boolean;
  isRacePaused: () => boolean;
  setRacePaused: (paused: boolean) => void;
}

export interface AudioAdStateSnapshot {
  manualMuted: boolean;
  adPaused: boolean;
  focusMuted: boolean;
  effectivelyMuted: boolean;
}

type AudioAdListener = (state: AudioAdStateSnapshot) => void;

class AudioAdController {
  private hooks: AudioAdGameHooks = {
    isRaceActive: () => false,
    isSoloRace: () => false,
    isRacePaused: () => false,
    setRacePaused: () => undefined,
  };

  private adPaused = false;
  private focusMuted = false;
  private manualMuted = false;
  private wasGameplayActiveBeforeAd = false;
  private listeners = new Set<AudioAdListener>();

  public registerGameHooks(hooks: AudioAdGameHooks): void {
    this.hooks = hooks;
  }

  public getState(): AudioAdStateSnapshot {
    return {
      manualMuted: this.manualMuted,
      adPaused: this.adPaused,
      focusMuted: this.focusMuted,
      effectivelyMuted: this.manualMuted || this.adPaused || this.focusMuted,
    };
  }

  public subscribe(listener: AudioAdListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public isAdPaused(): boolean {
    return this.adPaused;
  }

  public isManualMuted(): boolean {
    return this.manualMuted;
  }

  public setManualMuted(muted: boolean): void {
    if (this.manualMuted === muted) return;
    this.manualMuted = muted;
    soundEngine.setManualMuted(muted);
    this.emit();
  }

  public toggleManualMute(): boolean {
    this.setManualMuted(!this.manualMuted);
    return this.manualMuted;
  }

  /**
   * Called when an ad starts (CrazyGames `adStarted` or GameDistribution `SDK_GAME_PAUSE`).
   * Idempotent so duplicate SDK events never overwrite pre-ad gameplay state.
   */
  public handleAdPause(): void {
    if (this.adPaused) return;
    this.adPaused = true;
    this.wasGameplayActiveBeforeAd =
      this.hooks.isRaceActive() && !this.hooks.isRacePaused();

    soundEngine.setAdMuted(true);

    if (this.hooks.isSoloRace() && !this.hooks.isRacePaused()) {
      this.hooks.setRacePaused(true);
    }
    this.emit();
  }

  /**
   * Called when an ad ends or errors (`adFinished` / `adError` / `SDK_GAME_START`).
   * Never unpauses if player exited race or finished before ad ended; preserves manual mute.
   */
  public handleAdResume(): void {
    if (!this.adPaused) {
      soundEngine.setAdMuted(false);
      return;
    }

    const shouldResumeRace =
      this.wasGameplayActiveBeforeAd && this.hooks.isSoloRace();

    this.adPaused = false;
    this.wasGameplayActiveBeforeAd = false;
    soundEngine.setAdMuted(false);

    if (shouldResumeRace) {
      this.hooks.setRacePaused(false);
    }
    this.emit();
  }

  /**
   * Independent browser visibility / focus handling so tab switches never collide with ad audio state.
   */
  public handleVisibilityChange(hidden: boolean): void {
    this.focusMuted = hidden;
    soundEngine.setFocusMuted(hidden);
    if (hidden && this.hooks.isSoloRace() && !this.hooks.isRacePaused()) {
      this.hooks.setRacePaused(true);
    }
    this.emit();
  }

  public handleWindowBlur(): void {
    this.focusMuted = true;
    soundEngine.setFocusMuted(true);
    if (this.hooks.isSoloRace() && !this.hooks.isRacePaused()) {
      this.hooks.setRacePaused(true);
    }
    this.emit();
  }

  public handleWindowFocus(documentHidden: boolean): void {
    this.focusMuted = documentHidden;
    soundEngine.setFocusMuted(documentHidden);
    this.emit();
  }
}

export const audioAdController = new AudioAdController();
