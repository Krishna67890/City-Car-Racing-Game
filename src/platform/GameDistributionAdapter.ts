import { audioAdController } from './AudioAdController';
import { getConfiguredGdGameId, isConfiguredGdGameId } from './PlatformDetector';
import {
  AdOutcome,
  AdType,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformUser,
} from './types';

export type GdEventName =
  | 'SDK_READY'
  | 'SDK_ERROR'
  | 'SDK_GAME_PAUSE'
  | 'SDK_GAME_START'
  | 'SDK_GDPR_TRACKING'
  | 'SDK_GDPR_TARGETING'
  | 'SDK_GDPR_THIRD_PARTY'
  | 'SDK_REWARDED_WATCH_COMPLETE'
  | string;

export interface GdEvent {
  name: GdEventName;
  message?: string;
  status?: string;
}

export interface GdOptions {
  gameId: string;
  onEvent?: (event: GdEvent) => void;
}

export interface RawGdSdk {
  showAd?: (type?: 'rewarded' | 'display') => Promise<void> | void;
  preloadAd?: (type: 'rewarded') => Promise<void> | void;
  openConsole?: () => void;
}

declare global {
  interface Window {
    GD_OPTIONS?: GdOptions;
    gdsdk?: RawGdSdk;
    __CCR_GD_EVENT_QUEUE__?: GdEvent[];
    __CCR_GD_DISPATCH__?: (event: GdEvent) => void;
  }
}

const GD_SCRIPT_ID = 'gamedistribution-jssdk';
const GD_SCRIPT_URL = 'https://html5.api.gamedistribution.com/main.min.js';
const SDK_WAIT_TIMEOUT_MS = 4_000;
const AD_SAFETY_TIMEOUT_MS = 90_000;

export class GameDistributionAdapter implements PlatformAdapter {
  public readonly platform = 'gamedistribution' as const;

  private initPromise: Promise<PlatformSnapshot> | null = null;
  private initialized = false;
  private initializing = false;
  private sdkReady = false;
  private rewardedReady = false;
  private placeholderWarned = false;
  private gdprConsentState: string | null = null;
  private lastError: string | null = null;
  private gameplayActive = false;
  private adInFlight = false;
  private listeners = new Set<(snapshot: PlatformSnapshot) => void>();

  private activeAdResolver: {
    type: AdType;
    rewardCompleted: boolean;
    finish: (outcome: AdOutcome) => void;
  } | null = null;

  public subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): PlatformSnapshot {
    const sdk = this.getRawSdk();
    const gameId = getConfiguredGdGameId();
    const hasValidId = isConfiguredGdGameId(gameId);
    const adsReady = Boolean(
      this.initialized &&
        this.sdkReady &&
        sdk &&
        typeof sdk.showAd === 'function' &&
        hasValidId,
    );

    return {
      platform: 'gamedistribution',
      platformLabel: 'GameDistribution HTML5 SDK',
      initialized: this.initialized,
      initializing: this.initializing,
      sdkPresent: Boolean(sdk),
      environment: hasValidId ? 'gamedistribution' : 'disabled',
      adsAvailable: adsReady,
      rewardedAdsAvailable: adsReady && this.rewardedReady,
      bannersAvailable: false,
      userAccountAvailable: false,
      dataModuleAvailable: false,
      user: null,
      lastError: this.lastError,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private getRawSdk(): RawGdSdk | null {
    if (typeof window === 'undefined') return null;
    return window.gdsdk ?? null;
  }

  private handleGdEvent = (event: GdEvent): void => {
    if (!event || !event.name) return;

    switch (event.name) {
      case 'SDK_READY': {
        this.sdkReady = true;
        this.lastError = null;
        void this.probeRewardedAd();
        this.emit();
        break;
      }
      case 'SDK_ERROR': {
        this.lastError = event.message || 'GameDistribution SDK reported an error.';
        if (this.activeAdResolver) {
          this.activeAdResolver.finish('error');
        }
        audioAdController.handleAdResume();
        this.emit();
        break;
      }
      case 'SDK_GAME_PAUSE': {
        this.gameplayStop();
        audioAdController.handleAdPause();
        break;
      }
      case 'SDK_REWARDED_WATCH_COMPLETE': {
        if (this.activeAdResolver && this.activeAdResolver.type === 'rewarded') {
          this.activeAdResolver.rewardCompleted = true;
        }
        break;
      }
      case 'SDK_GAME_START': {
        audioAdController.handleAdResume();
        if (this.activeAdResolver) {
          const resolver = this.activeAdResolver;
          // Allow microtask tick in case SDK_REWARDED_WATCH_COMPLETE arrives right after SDK_GAME_START
          window.setTimeout(() => {
            if (resolver.type === 'rewarded') {
              resolver.finish(resolver.rewardCompleted ? 'rewarded' : 'completed');
            } else {
              resolver.finish('completed');
            }
          }, 40);
        }
        break;
      }
      case 'SDK_GDPR_TRACKING':
      case 'SDK_GDPR_TARGETING':
      case 'SDK_GDPR_THIRD_PARTY': {
        this.gdprConsentState = `${event.name}:${event.status ?? 'updated'}`;
        break;
      }
      default:
        break;
    }
  };

  private async probeRewardedAd(): Promise<void> {
    const sdk = this.getRawSdk();
    if (!sdk || typeof sdk.preloadAd !== 'function') {
      this.rewardedReady = false;
      this.emit();
      return;
    }
    try {
      await sdk.preloadAd('rewarded');
      this.rewardedReady = true;
    } catch {
      this.rewardedReady = false;
    }
    this.emit();
  }

  private installOptionsAndEnsureScript(): HTMLScriptElement | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;

    // Never inject GameDistribution if CrazyGames SDK is present
    if (window.CrazyGames?.SDK) return null;

    // Attach persistent dispatcher so pre-existing window.GD_OPTIONS.onEvent reference is NEVER broken
    window.__CCR_GD_DISPATCH__ = this.handleGdEvent;

    const gameId = getConfiguredGdGameId();
    if (!window.GD_OPTIONS) {
      window.GD_OPTIONS = {
        gameId,
        onEvent: (event: GdEvent) => {
          if (typeof window.__CCR_GD_DISPATCH__ === 'function') {
            window.__CCR_GD_DISPATCH__(event);
          } else {
            window.__CCR_GD_EVENT_QUEUE__ = window.__CCR_GD_EVENT_QUEUE__ || [];
            window.__CCR_GD_EVENT_QUEUE__.push(event);
          }
        },
      };
    } else if (!isConfiguredGdGameId(window.GD_OPTIONS.gameId) && isConfiguredGdGameId(gameId)) {
      // Safe property update without replacing the GD_OPTIONS object reference
      window.GD_OPTIONS.gameId = gameId;
    }

    // Replay any early events buffered before React mounted
    if (Array.isArray(window.__CCR_GD_EVENT_QUEUE__) && window.__CCR_GD_EVENT_QUEUE__.length > 0) {
      const buffered = [...window.__CCR_GD_EVENT_QUEUE__];
      window.__CCR_GD_EVENT_QUEUE__ = [];
      buffered.forEach((evt) => this.handleGdEvent(evt));
    }

    const existing =
      (document.getElementById(GD_SCRIPT_ID) as HTMLScriptElement | null) ||
      (document.querySelector(`script[src*="html5.api.gamedistribution.com"]`) as HTMLScriptElement | null);
    if (existing) return existing;

    if (!isConfiguredGdGameId(window.GD_OPTIONS.gameId)) {
      return null;
    }

    const script = document.createElement('script');
    script.id = GD_SCRIPT_ID;
    script.src = GD_SCRIPT_URL;
    script.async = true;
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
    return script;
  }

  public async init(): Promise<PlatformSnapshot> {
    if (this.initialized) return this.getSnapshot();
    if (this.initPromise) return this.initPromise;

    this.initializing = true;
    this.lastError = null;
    this.emit();

    this.initPromise = (async () => {
      const gameId = getConfiguredGdGameId();
      const scriptEl = this.installOptionsAndEnsureScript();

      if (!isConfiguredGdGameId(gameId) && !this.getRawSdk()) {
        if (!this.placeholderWarned) {
          this.placeholderWarned = true;
          console.warn(
            '[GameDistribution] Placeholder Game ID detected. Set VITE_GD_GAME_ID or replace YOUR_GAMEDISTRIBUTION_GAME_ID in index.html before submitting to GameDistribution.',
          );
        }
        this.initialized = true;
        this.initializing = false;
        this.sdkReady = false;
        this.rewardedReady = false;
        this.lastError =
          'Set your real GameDistribution Game ID in VITE_GD_GAME_ID or index.html (GD_OPTIONS.gameId).';
        this.emit();
        return this.getSnapshot();
      }

      if (this.sdkReady) {
        await this.probeRewardedAd();
        this.initialized = true;
        this.initializing = false;
        this.emit();
        return this.getSnapshot();
      }

      if (!scriptEl) {
        this.initialized = true;
        this.initializing = false;
        this.sdkReady = Boolean(this.getRawSdk());
        if (this.sdkReady) {
          await this.probeRewardedAd();
        }
        this.emit();
        return this.getSnapshot();
      }

      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearInterval(poll);
          window.clearTimeout(timer);
          resolve();
        };

        const poll = window.setInterval(() => {
          if (this.sdkReady) {
            done();
          }
        }, 75);

        scriptEl.addEventListener(
          'error',
          () => {
            this.lastError =
              'Failed to load GameDistribution SDK script (network blocked or offline).';
            done();
          },
          { once: true },
        );

        const timer = window.setTimeout(() => {
          if (this.getRawSdk()) {
            this.sdkReady = true;
          }
          done();
        }, SDK_WAIT_TIMEOUT_MS);
      });

      if (this.sdkReady) {
        await this.probeRewardedAd();
      }

      this.initialized = true;
      this.initializing = false;
      this.emit();
      return this.getSnapshot();
    })();

    return this.initPromise;
  }

  public loadingStart(): void {}
  public loadingStop(): void {}

  public gameplayStart(): void {
    this.gameplayActive = true;
  }

  public gameplayStop(): void {
    this.gameplayActive = false;
  }

  public happytime(): void {}

  public getGdprStatus(): string | null {
    return this.gdprConsentState;
  }

  public isAdAvailable(type?: AdType): boolean {
    const sdk = this.getRawSdk();
    const gameId = getConfiguredGdGameId();
    if (!this.initialized || !this.sdkReady || !sdk?.showAd || !isConfiguredGdGameId(gameId)) {
      return false;
    }
    if (type === 'rewarded') {
      return this.rewardedReady;
    }
    return true;
  }

  public showAd(type: AdType): Promise<AdOutcome> {
    if (this.adInFlight || this.activeAdResolver) {
      return Promise.resolve('busy');
    }

    const sdk = this.getRawSdk();
    if (!this.isAdAvailable(type) || !sdk?.showAd) {
      return Promise.resolve('unavailable');
    }

    this.adInFlight = true;
    const wasGameplayActive = this.gameplayActive;

    return new Promise((resolve) => {
      let settled = false;
      const safetyTimer = window.setTimeout(() => finish('error'), AD_SAFETY_TIMEOUT_MS);

      const finish = (outcome: AdOutcome) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        this.adInFlight = false;
        this.activeAdResolver = null;
        audioAdController.handleAdResume();
        if (wasGameplayActive) {
          this.gameplayStart();
        }
        if (type === 'rewarded') {
          void this.probeRewardedAd();
        }
        resolve(outcome);
      };

      this.activeAdResolver = {
        type,
        rewardCompleted: false,
        finish,
      };

      try {
        const res = type === 'rewarded' ? sdk.showAd!('rewarded') : sdk.showAd!();

        if (res && typeof (res as Promise<void>).then === 'function') {
          (res as Promise<void>)
            .then(() => {
              window.setTimeout(() => {
                if (!settled && this.activeAdResolver) {
                  const rw = this.activeAdResolver.rewardCompleted;
                  finish(type === 'rewarded' ? (rw ? 'rewarded' : 'completed') : 'completed');
                }
              }, 160);
            })
            .catch(() => finish('error'));
        }
      } catch {
        finish('error');
      }
    });
  }

  public async requestBanner(): Promise<boolean> {
    return false;
  }

  public async clearBanner(): Promise<void> {}
  public async clearAllBanners(): Promise<void> {}

  public async promptLogin(): Promise<PlatformUser | null> {
    return null;
  }

  public async refreshUser(): Promise<PlatformUser | null> {
    return null;
  }

  public readCloudItem(): string | null {
    return null;
  }

  public writeCloudItem(): boolean {
    return false;
  }

  public async getXsollaUserToken(): Promise<{ token: string | null; reason?: string }> {
    return {
      token: null,
      reason: 'In-Game Xsolla bundles are only available on the CrazyGames platform.',
    };
  }
}
