import { audioAdController } from './AudioAdController';
import {
  AdOutcome,
  AdType,
  BannerRequestOptions,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformUser,
} from './types';

interface CrazyAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface RawCrazyGamesSDK {
  environment?: 'crazygames' | 'local' | 'disabled';
  init: () => Promise<void>;
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks?: CrazyAdCallbacks,
    ) => Promise<void> | void;
  };
  banner?: {
    requestBanner?: (options: { id: string; width: number; height: number }) => Promise<void> | void;
    requestResponsiveBanner?: (containerId: string) => Promise<void> | void;
    clearBanner?: (containerId: string) => Promise<void> | void;
    clearAllBanners?: () => Promise<void> | void;
  };
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
  user?: {
    isUserAccountAvailable?: boolean | (() => Promise<boolean>);
    getUser?: () => Promise<PlatformUser | null>;
    showAuthPrompt?: () => Promise<PlatformUser | null>;
    addAuthListener?: (listener: (user: PlatformUser | null) => void) => void;
    removeAuthListener?: (listener: (user: PlatformUser | null) => void) => void;
    getXsollaUserToken?: () => Promise<string>;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
    clear?: () => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: RawCrazyGamesSDK;
    };
  }
}

const CG_SCRIPT_ID = 'crazygames-sdk-v3-script';
const CG_SCRIPT_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const BANNER_COOLDOWN_MS = 20_500;
const SDK_WAIT_TIMEOUT_MS = 2_400;
const AD_SAFETY_TIMEOUT_MS = 90_000;

export class CrazyGamesAdapter implements PlatformAdapter {
  public readonly platform = 'crazygames' as const;

  private initPromise: Promise<PlatformSnapshot> | null = null;
  private initialized = false;
  private initializing = false;
  private environment: 'crazygames' | 'local' | 'disabled' | 'standalone' = 'standalone';
  private userAccountAvailable = false;
  private dataModuleAvailable = false;
  private user: PlatformUser | null = null;
  private lastError: string | null = null;

  private gameplayActive = false;
  private loadingStarted = false;
  private loadingStopped = false;
  private adInFlight = false;
  private lastBannerRequestAt = new Map<string, number>();
  private authListenersInstalled = false;
  private listeners = new Set<(snapshot: PlatformSnapshot) => void>();

  public subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): PlatformSnapshot {
    const sdk = this.getRawSdk();
    const liveAds = Boolean(
      this.initialized &&
        sdk?.ad?.requestAd &&
        this.environment !== 'disabled' &&
        this.environment !== 'standalone',
    );
    const liveBanners = Boolean(
      this.initialized &&
        sdk?.banner &&
        this.environment !== 'disabled' &&
        this.environment !== 'standalone',
    );

    return {
      platform: 'crazygames',
      platformLabel: 'CrazyGames HTML5 SDK v3',
      initialized: this.initialized,
      initializing: this.initializing,
      sdkPresent: Boolean(sdk),
      environment: this.environment,
      adsAvailable: liveAds,
      rewardedAdsAvailable: liveAds,
      bannersAvailable: liveBanners,
      userAccountAvailable: this.userAccountAvailable,
      dataModuleAvailable: this.dataModuleAvailable,
      user: this.user,
      lastError: this.lastError,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private getRawSdk(): RawCrazyGamesSDK | null {
    if (typeof window === 'undefined') return null;
    return window.CrazyGames?.SDK ?? null;
  }

  private ensureScriptIfHosted(): HTMLScriptElement | null {
    if (typeof document === 'undefined' || typeof window === 'undefined') return null;
    const existing = document.getElementById(CG_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) return existing;

    // Never inject CrazyGames if GameDistribution is present
    if (window.gdsdk || window.GD_OPTIONS) return null;

    const script = document.createElement('script');
    script.id = CG_SCRIPT_ID;
    script.src = CG_SCRIPT_URL;
    script.async = true;
    document.head.appendChild(script);
    return script;
  }

  private waitForSdkScript(timeoutMs = SDK_WAIT_TIMEOUT_MS): Promise<RawCrazyGamesSDK | null> {
    const existing = this.getRawSdk();
    if (existing) return Promise.resolve(existing);
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return Promise.resolve(null);
    }

    const scriptEl = this.ensureScriptIfHosted();
    if (!scriptEl) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      const start = Date.now();
      let settled = false;
      const done = (val: RawCrazyGamesSDK | null) => {
        if (settled) return;
        settled = true;
        clearInterval(poll);
        clearTimeout(timer);
        resolve(val);
      };

      const poll = window.setInterval(() => {
        const sdk = this.getRawSdk();
        if (sdk) done(sdk);
        else if (Date.now() - start >= timeoutMs) done(null);
      }, 60);

      scriptEl.addEventListener('error', () => done(null), { once: true });
      const timer = window.setTimeout(() => done(this.getRawSdk()), timeoutMs);
    });
  }

  public async init(): Promise<PlatformSnapshot> {
    if (this.initialized) return this.getSnapshot();
    if (this.initPromise) return this.initPromise;

    this.initializing = true;
    this.lastError = null;
    this.emit();

    this.initPromise = (async () => {
      try {
        const sdk = await this.waitForSdkScript();
        if (!sdk || typeof sdk.init !== 'function') {
          this.initialized = true;
          this.initializing = false;
          this.environment = 'standalone';
          this.userAccountAvailable = false;
          this.dataModuleAvailable = false;
          this.emit();
          return this.getSnapshot();
        }

        await sdk.init();
        this.initialized = true;
        this.initializing = false;
        this.environment = sdk.environment ?? 'local';

        if (sdk.user) {
          try {
            const avail = sdk.user.isUserAccountAvailable;
            this.userAccountAvailable =
              typeof avail === 'function' ? Boolean(await avail()) : Boolean(avail);
          } catch {
            this.userAccountAvailable = false;
          }

          if (this.userAccountAvailable && typeof sdk.user.getUser === 'function') {
            try {
              this.user = await sdk.user.getUser();
            } catch {
              this.user = null;
            }
          }

          if (!this.authListenersInstalled && typeof sdk.user.addAuthListener === 'function') {
            this.authListenersInstalled = true;
            try {
              sdk.user.addAuthListener((nextUser) => {
                this.user = nextUser ?? null;
                this.emit();
              });
            } catch {
              // Ignore listener errors in restricted frames
            }
          }
        }

        if (sdk.data && typeof sdk.data.getItem === 'function') {
          try {
            sdk.data.getItem('__cg_probe__');
            this.dataModuleAvailable = true;
          } catch {
            this.dataModuleAvailable = false;
          }
        }

        this.emit();
        return this.getSnapshot();
      } catch (err) {
        this.initialized = true;
        this.initializing = false;
        this.environment = 'standalone';
        this.lastError =
          err instanceof Error ? err.message : 'CrazyGames SDK unavailable in current environment';
        this.emit();
        return this.getSnapshot();
      }
    })();

    return this.initPromise;
  }

  public loadingStart(): void {
    if (this.loadingStarted) return;
    this.loadingStarted = true;
    try {
      this.getRawSdk()?.game?.loadingStart?.();
    } catch {
      // Ignore if SDK is uninitialized
    }
  }

  public loadingStop(): void {
    if (this.loadingStopped) return;
    this.loadingStopped = true;
    try {
      this.getRawSdk()?.game?.loadingStop?.();
    } catch {
      // Ignore if SDK is uninitialized
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    const sdk = this.getRawSdk();
    if (!this.initialized || !sdk?.game?.gameplayStart) return;
    try {
      sdk.game.gameplayStart();
    } catch {
      // Ignore outside CrazyGames
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    const sdk = this.getRawSdk();
    if (!this.initialized || !sdk?.game?.gameplayStop) return;
    try {
      sdk.game.gameplayStop();
    } catch {
      // Ignore outside CrazyGames
    }
  }

  public happytime(): void {
    const sdk = this.getRawSdk();
    if (!this.initialized || !sdk?.game?.happytime) return;
    try {
      sdk.game.happytime();
    } catch {
      // Ignore outside CrazyGames
    }
  }

  public isAdAvailable(): boolean {
    const sdk = this.getRawSdk();
    return Boolean(
      this.initialized &&
        sdk?.ad?.requestAd &&
        this.environment !== 'disabled' &&
        this.environment !== 'standalone',
    );
  }

  public showAd(type: AdType): Promise<AdOutcome> {
    if (this.adInFlight) {
      return Promise.resolve('busy');
    }
    const sdk = this.getRawSdk();
    if (
      !this.initialized ||
      !sdk?.ad?.requestAd ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return Promise.resolve('unavailable');
    }

    const cgType: 'midgame' | 'rewarded' = type === 'rewarded' ? 'rewarded' : 'midgame';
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
        audioAdController.handleAdResume();
        if (wasGameplayActive) {
          this.gameplayStart();
        }
        resolve(outcome);
      };

      const callbacks: CrazyAdCallbacks = {
        adStarted: () => {
          this.gameplayStop();
          audioAdController.handleAdPause();
        },
        adFinished: () => {
          finish(cgType === 'rewarded' ? 'rewarded' : 'completed');
        },
        adError: () => {
          finish('error');
        },
      };

      try {
        const maybePromise = sdk.ad!.requestAd!(cgType, callbacks);
        if (maybePromise && typeof (maybePromise as Promise<void>).catch === 'function') {
          (maybePromise as Promise<void>).catch(() => finish('error'));
        }
      } catch {
        finish('error');
      }
    });
  }

  public async requestBanner(
    containerId: string,
    opts?: BannerRequestOptions,
  ): Promise<boolean> {
    const sdk = this.getRawSdk();
    if (
      !this.initialized ||
      !sdk?.banner ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return false;
    }

    const now = Date.now();
    const last = this.lastBannerRequestAt.get(containerId) ?? 0;
    if (now - last < BANNER_COOLDOWN_MS) {
      return false;
    }
    this.lastBannerRequestAt.set(containerId, now);

    try {
      if (opts?.responsive !== false && typeof sdk.banner.requestResponsiveBanner === 'function') {
        await sdk.banner.requestResponsiveBanner(containerId);
        return true;
      }
      if (typeof sdk.banner.requestBanner === 'function') {
        await sdk.banner.requestBanner({
          id: containerId,
          width: opts?.width ?? 728,
          height: opts?.height ?? 90,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  public async clearBanner(containerId: string): Promise<void> {
    const sdk = this.getRawSdk();
    if (!sdk?.banner) return;
    try {
      await sdk.banner.clearBanner?.(containerId);
    } catch {
      // Ignore cleanup errors
    }
  }

  public async clearAllBanners(): Promise<void> {
    const sdk = this.getRawSdk();
    if (!sdk?.banner) return;
    try {
      await sdk.banner.clearAllBanners?.();
    } catch {
      // Ignore cleanup errors
    }
  }

  public async promptLogin(): Promise<PlatformUser | null> {
    const sdk = this.getRawSdk();
    if (!this.initialized || !this.userAccountAvailable || !sdk?.user?.showAuthPrompt) {
      return null;
    }
    try {
      const user = await sdk.user.showAuthPrompt();
      this.user = user ?? null;
      this.emit();
      return this.user;
    } catch {
      return null;
    }
  }

  public async refreshUser(): Promise<PlatformUser | null> {
    const sdk = this.getRawSdk();
    if (!this.initialized || !this.userAccountAvailable || !sdk?.user?.getUser) {
      return null;
    }
    try {
      this.user = await sdk.user.getUser();
      this.emit();
      return this.user;
    } catch {
      return null;
    }
  }

  public readCloudItem(key: string): string | null {
    const sdk = this.getRawSdk();
    if (!this.initialized || !this.dataModuleAvailable || !sdk?.data?.getItem) {
      return null;
    }
    try {
      return sdk.data.getItem(key);
    } catch {
      return null;
    }
  }

  public writeCloudItem(key: string, value: string): boolean {
    const sdk = this.getRawSdk();
    if (!this.initialized || !this.dataModuleAvailable || !sdk?.data?.setItem) {
      return false;
    }
    try {
      sdk.data.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  public async getXsollaUserToken(): Promise<{ token: string | null; reason?: string }> {
    const sdk = this.getRawSdk();
    if (!this.initialized || !sdk?.user) {
      return {
        token: null,
        reason: 'CrazyGames SDK is running in standalone/local mode.',
      };
    }
    if (!this.userAccountAvailable || typeof sdk.user.getXsollaUserToken !== 'function') {
      return {
        token: null,
        reason: 'CrazyGames user account & Xsolla in-game purchases are only active on CrazyGames.',
      };
    }
    try {
      const token = await sdk.user.getXsollaUserToken();
      if (!token) {
        return {
          token: null,
          reason: 'Sign in with a CrazyGames account to receive an Xsolla token.',
        };
      }
      return { token };
    } catch (err) {
      return {
        token: null,
        reason:
          err instanceof Error
            ? err.message
            : 'Xsolla token unavailable (enable In-Game Purchases in CrazyGames Developer Portal).',
      };
    }
  }
}
