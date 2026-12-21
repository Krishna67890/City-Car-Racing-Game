import { audioAdController } from './AudioAdController';
import { getConfiguredGmGameId, isConfiguredGmGameId } from './PlatformDetector';
import {
  AdOutcome,
  AdType,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformUser,
} from './types';

export type GmEventName = 'SDK_READY' | 'SDK_GAME_PAUSE' | 'SDK_GAME_START' | 'SDK_ERROR' | string;

export interface GmEvent {
  name: GmEventName;
  message?: string;
  status?: string;
}

export interface GmSdkOptions {
  gameId: string;
  onEvent?: (event: GmEvent) => void;
}

export interface RawGameMonetizeSdk {
  showBanner?: () => Promise<void> | void;
}

declare global {
  interface Window {
    SDK_OPTIONS?: GmSdkOptions;
    sdk?: RawGameMonetizeSdk;
    __CCR_GM_EVENT_QUEUE__?: GmEvent[];
    __CCR_GM_DISPATCH__?: (event: GmEvent) => void;
  }
}

const GM_SCRIPT_ID = 'gamemonetize-sdk';
const GM_SCRIPT_URL = 'https://api.gamemonetize.com/sdk.js';
const SDK_WAIT_TIMEOUT_MS = 4_000;
const AD_START_GRACE_MS = 2_500;
const AD_SAFETY_TIMEOUT_MS = 90_000;
const MIN_AD_COOLDOWN_MS = 30_000;

export class GameMonetizeAdapter implements PlatformAdapter {
  public readonly platform = 'gamemonetize' as const;

  private initPromise: Promise<PlatformSnapshot> | null = null;
  private initialized = false;
  private initializing = false;
  private sdkReady = false;
  private placeholderWarned = false;
  private lastError: string | null = null;
  private gameplayActive = false;
  private adInFlight = false;
  private lastAdTriggeredAt = 0;
  private listeners = new Set<(snapshot: PlatformSnapshot) => void>();

  private activeAdResolver: {
    didPause: boolean;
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
    const gameId = getConfiguredGmGameId();
    const hasValidId = isConfiguredGmGameId(gameId);
    const adsReady = Boolean(
      this.initialized &&
        this.sdkReady &&
        sdk &&
        typeof sdk.showBanner === 'function' &&
        hasValidId,
    );

    return {
      platform: 'gamemonetize',
      platformLabel: 'GameMonetize HTML5 SDK',
      initialized: this.initialized,
      initializing: this.initializing,
      sdkPresent: Boolean(sdk),
      environment: hasValidId ? 'gamemonetize' : 'disabled',
      adsAvailable: adsReady,
      rewardedAdsAvailable: false,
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

  private getRawSdk(): RawGameMonetizeSdk | null {
    if (typeof window === 'undefined') return null;
    return window.sdk ?? null;
  }

  private handleGmEvent = (event: GmEvent): void => {
    if (!event || !event.name) return;

    switch (event.name) {
      case 'SDK_READY': {
        this.sdkReady = true;
        this.lastError = null;
        this.emit();
        break;
      }
      case 'SDK_GAME_PAUSE': {
        if (this.activeAdResolver) {
          this.activeAdResolver.didPause = true;
        }
        this.gameplayStop();
        audioAdController.handleAdPause();
        break;
      }
      case 'SDK_GAME_START': {
        audioAdController.handleAdResume();
        if (this.activeAdResolver) {
          const resolver = this.activeAdResolver;
          resolver.finish('completed');
        }
        break;
      }
      case 'SDK_ERROR': {
        this.lastError = event.message || 'GameMonetize SDK reported an error.';
        if (this.activeAdResolver) {
          this.activeAdResolver.finish('error');
        }
        audioAdController.handleAdResume();
        this.emit();
        break;
      }
      default:
        break;
    }
  };

  private installOptionsAndEnsureScript(): HTMLScriptElement | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;

    // Never inject GameMonetize if CrazyGames or GameDistribution SDK is active
    if (window.CrazyGames?.SDK || window.gdsdk || window.GD_OPTIONS) return null;

    // Attach dispatcher without replacing window.SDK_OPTIONS reference
    window.__CCR_GM_DISPATCH__ = this.handleGmEvent;

    const gameId = getConfiguredGmGameId();
    if (!window.SDK_OPTIONS) {
      window.SDK_OPTIONS = {
        gameId,
        onEvent: (a: GmEvent) => {
          if (typeof window.__CCR_GM_DISPATCH__ === 'function') {
            window.__CCR_GM_DISPATCH__(a);
          } else {
            window.__CCR_GM_EVENT_QUEUE__ = window.__CCR_GM_EVENT_QUEUE__ || [];
            window.__CCR_GM_EVENT_QUEUE__.push(a);
          }
        },
      };
    } else if (!isConfiguredGmGameId(window.SDK_OPTIONS.gameId) && isConfiguredGmGameId(gameId)) {
      window.SDK_OPTIONS.gameId = gameId;
    }

    // Replay any SDK events emitted before React mounted
    if (Array.isArray(window.__CCR_GM_EVENT_QUEUE__) && window.__CCR_GM_EVENT_QUEUE__.length > 0) {
      const buffered = [...window.__CCR_GM_EVENT_QUEUE__];
      window.__CCR_GM_EVENT_QUEUE__ = [];
      buffered.forEach((evt) => this.handleGmEvent(evt));
    }

    // Ensure the GameMonetize script loads only once
    const existing =
      (document.getElementById(GM_SCRIPT_ID) as HTMLScriptElement | null) ||
      (document.querySelector('script[src*="api.gamemonetize.com/sdk.js"]') as HTMLScriptElement | null);
    if (existing) return existing;

    if (!isConfiguredGmGameId(window.SDK_OPTIONS.gameId)) {
      return null;
    }

    const script = document.createElement('script');
    script.id = GM_SCRIPT_ID;
    script.src = GM_SCRIPT_URL;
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
      const gameId = getConfiguredGmGameId();
      const scriptEl = this.installOptionsAndEnsureScript();

      if (!isConfiguredGmGameId(gameId)) {
        if (!this.placeholderWarned) {
          this.placeholderWarned = true;
          console.warn(
            '[GameMonetize] Placeholder Game ID detected. Set VITE_GAMEMONETIZE_GAME_ID or replace YOUR_ACTUAL_GAME_ID in index.html before uploading to GameMonetize.',
          );
        }
        this.initialized = true;
        this.initializing = false;
        this.sdkReady = false;
        this.lastError =
          'Set your actual GameMonetize Game ID in VITE_GAMEMONETIZE_GAME_ID or index.html (SDK_OPTIONS.gameId).';
        this.emit();
        return this.getSnapshot();
      }

      if (this.sdkReady) {
        this.initialized = true;
        this.initializing = false;
        this.emit();
        return this.getSnapshot();
      }

      if (!scriptEl) {
        this.initialized = true;
        this.initializing = false;
        this.sdkReady = Boolean(this.getRawSdk());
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
          if (this.sdkReady || this.getRawSdk()?.showBanner) {
            if (this.getRawSdk()?.showBanner && !this.sdkReady) {
              this.sdkReady = true;
            }
            done();
          }
        }, 75);

        scriptEl.addEventListener(
          'error',
          () => {
            this.lastError =
              'Failed to load GameMonetize SDK script (network blocked or offline).';
            done();
          },
          { once: true },
        );

        const timer = window.setTimeout(() => {
          if (this.getRawSdk()?.showBanner) {
            this.sdkReady = true;
          }
          done();
        }, SDK_WAIT_TIMEOUT_MS);
      });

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

  public isAdAvailable(type?: AdType): boolean {
    if (type === 'rewarded') {
      return false;
    }
    const sdk = this.getRawSdk();
    const gameId = getConfiguredGmGameId();
    return Boolean(
      this.initialized &&
        this.sdkReady &&
        sdk &&
        typeof sdk.showBanner === 'function' &&
        isConfiguredGmGameId(gameId),
    );
  }

  public showAd(type: AdType): Promise<AdOutcome> {
    if (type === 'rewarded') {
      return Promise.resolve('unavailable');
    }
    if (this.adInFlight || this.activeAdResolver) {
      return Promise.resolve('busy');
    }

    const sdk = this.getRawSdk();
    if (!this.isAdAvailable(type) || !sdk?.showBanner) {
      return Promise.resolve('unavailable');
    }

    const now = Date.now();
    if (this.lastAdTriggeredAt > 0 && now - this.lastAdTriggeredAt < MIN_AD_COOLDOWN_MS) {
      return Promise.resolve('completed');
    }

    this.adInFlight = true;
    this.lastAdTriggeredAt = now;
    const wasGameplayActive = this.gameplayActive;

    return new Promise((resolve) => {
      let settled = false;

      const safetyTimer = window.setTimeout(() => finish('error'), AD_SAFETY_TIMEOUT_MS);
      const startGraceTimer = window.setTimeout(() => {
        // If GameMonetize declines / frequency-caps and never emits SDK_GAME_PAUSE, proceed cleanly
        if (!settled && this.activeAdResolver && !this.activeAdResolver.didPause) {
          finish('completed');
        }
      }, AD_START_GRACE_MS);

      const finish = (outcome: AdOutcome) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        window.clearTimeout(startGraceTimer);
        this.adInFlight = false;
        this.activeAdResolver = null;
        audioAdController.handleAdResume();
        if (wasGameplayActive) {
          this.gameplayStart();
        }
        resolve(outcome);
      };

      this.activeAdResolver = {
        didPause: false,
        finish,
      };

      try {
        const res = sdk.showBanner!();
        if (res && typeof (res as Promise<void>).then === 'function') {
          (res as Promise<void>).catch(() => finish('error'));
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
