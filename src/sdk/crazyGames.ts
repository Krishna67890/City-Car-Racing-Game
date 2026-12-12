export type CrazyEnvironment = 'crazygames' | 'local' | 'disabled' | 'standalone';

export interface CrazyUser {
  username: string;
  profilePictureUrl: string;
  userId?: string;
}

export interface CrazyAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

export interface CrazyBannerRequest {
  id: string;
  width: number;
  height: number;
}

interface RawCrazyGamesSDK {
  environment?: CrazyEnvironment;
  init: () => Promise<void>;
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks?: CrazyAdCallbacks,
    ) => Promise<void> | void;
  };
  banner?: {
    requestBanner?: (options: CrazyBannerRequest) => Promise<void> | void;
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
    getUser?: () => Promise<CrazyUser | null>;
    showAuthPrompt?: () => Promise<CrazyUser | null>;
    addAuthListener?: (listener: (user: CrazyUser | null) => void) => void;
    removeAuthListener?: (listener: (user: CrazyUser | null) => void) => void;
    getXsollaUserToken?: () => Promise<string>;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
    clear?: () => void;
  };
  leaderboard?: {
    submitScore?: (payload: { encryptedScore: string } | number) => Promise<void> | void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: RawCrazyGamesSDK;
    };
  }
}

export type AdOutcome = 'rewarded' | 'completed' | 'error' | 'unavailable' | 'busy';

export interface SdkStatusSnapshot {
  initialized: boolean;
  initializing: boolean;
  sdkPresent: boolean;
  environment: CrazyEnvironment;
  userAccountAvailable: boolean;
  dataModuleAvailable: boolean;
  user: CrazyUser | null;
  lastError: string | null;
}

type StatusListener = (snapshot: SdkStatusSnapshot) => void;

const BANNER_COOLDOWN_MS = 20_500;
const SDK_SCRIPT_ID = 'crazygames-sdk-v3-script';
const SDK_WAIT_TIMEOUT_MS = 2_400;

// Intercept asynchronous unhandled SDK rejections on non-CrazyGames domains (e.g. Vercel, localhost)
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (
      reason &&
      typeof reason === 'object' &&
      ('code' in reason || 'message' in reason)
    ) {
      const code = String((reason as { code?: string }).code || '');
      const msg = String((reason as { message?: string }).message || '');
      if (
        code === 'sdkDisabled' ||
        code === 'dataModuleDisabled' ||
        code === 'userModuleDisabled' ||
        msg.includes('CrazySDK is disabled') ||
        msg.includes('dataModuleDisabled')
      ) {
        event.preventDefault();
      }
    }
  });
}

class CrazyGamesBridge {
  private initPromise: Promise<SdkStatusSnapshot> | null = null;
  private initialized = false;
  private initializing = false;
  private environment: CrazyEnvironment = 'standalone';
  private userAccountAvailable = false;
  private dataModuleAvailable = false;
  private user: CrazyUser | null = null;
  private lastError: string | null = null;

  private gameplayActive = false;
  private loadingStarted = false;
  private loadingStopped = false;
  private adInFlight = false;
  private lastBannerRequestAt = new Map<string, number>();
  private authListenersInstalled = false;
  private listeners = new Set<StatusListener>();

  private adPauseCallbacks = {
    onPause: null as (() => void) | null,
    onResume: null as (() => void) | null,
    onMute: null as ((muted: boolean) => void) | null,
  };

  public registerAdAudioAndPauseHooks(hooks: {
    onPause: () => void;
    onResume: () => void;
    onMute: (muted: boolean) => void;
  }): void {
    this.adPauseCallbacks = hooks;
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): SdkStatusSnapshot {
    return {
      initialized: this.initialized,
      initializing: this.initializing,
      sdkPresent: Boolean(typeof window !== 'undefined' && window.CrazyGames?.SDK),
      environment: this.environment,
      userAccountAvailable: this.userAccountAvailable,
      dataModuleAvailable: this.dataModuleAvailable,
      user: this.user,
      lastError: this.lastError,
    };
  }

  private emitStatus(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private getRawSdk(): RawCrazyGamesSDK | null {
    if (typeof window === 'undefined') return null;
    return window.CrazyGames?.SDK ?? null;
  }

  private waitForSdkScript(timeoutMs = SDK_WAIT_TIMEOUT_MS): Promise<RawCrazyGamesSDK | null> {
    const existing = this.getRawSdk();
    if (existing) return Promise.resolve(existing);
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return Promise.resolve(null);
    }

    // Only wait if script tag is loading
    const scriptEl = document.getElementById(SDK_SCRIPT_ID) as HTMLScriptElement | null;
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

  public async init(): Promise<SdkStatusSnapshot> {
    if (this.initialized) return this.getSnapshot();
    if (this.initPromise) return this.initPromise;

    this.initializing = true;
    this.lastError = null;
    this.emitStatus();

    this.initPromise = (async () => {
      try {
        const sdk = await this.waitForSdkScript();
        if (!sdk || typeof sdk.init !== 'function') {
          this.initialized = true;
          this.initializing = false;
          this.environment = 'standalone';
          this.userAccountAvailable = false;
          this.dataModuleAvailable = false;
          this.emitStatus();
          return this.getSnapshot();
        }

        try {
          await sdk.init();
        } catch (initErr: unknown) {
          const errMsg =
            typeof initErr === 'object' && initErr && 'message' in initErr
              ? String((initErr as { message?: string }).message)
              : String(initErr);
          this.initialized = true;
          this.initializing = false;
          this.environment = 'disabled';
          this.userAccountAvailable = false;
          this.dataModuleAvailable = false;
          this.lastError = errMsg || 'CrazyGames SDK is disabled on this domain.';
          this.emitStatus();
          return this.getSnapshot();
        }

        this.initialized = true;
        this.initializing = false;
        this.environment = sdk.environment ?? 'local';

        if (this.environment === 'disabled') {
          this.userAccountAvailable = false;
          this.dataModuleAvailable = false;
          this.emitStatus();
          return this.getSnapshot();
        }

        // Probe optional user & cloud data capabilities without breaking local/disabled builds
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
                this.emitStatus();
              });
            } catch {
              // Ignore listener errors in restricted frames
            }
          }
        }

        if (sdk.data && typeof sdk.data.getItem === 'function') {
          try {
            // Probe data module; catches dataModuleDisabled gracefully
            sdk.data.getItem('__cg_probe__');
            this.dataModuleAvailable = true;
          } catch {
            this.dataModuleAvailable = false;
          }
        }

        this.emitStatus();
        return this.getSnapshot();
      } catch (err: unknown) {
        const errMsg =
          typeof err === 'object' && err && 'message' in err
            ? String((err as { message?: string }).message)
            : err instanceof Error
              ? err.message
              : 'CrazyGames SDK unavailable in current environment';
        this.initialized = true;
        this.initializing = false;
        this.environment = 'disabled';
        this.lastError = errMsg;
        this.emitStatus();
        return this.getSnapshot();
      }
    })();

    return this.initPromise;
  }

  public loadingStart(): void {
    if (this.loadingStarted || this.environment === 'disabled' || this.environment === 'standalone') return;
    this.loadingStarted = true;
    const sdk = this.getRawSdk();
    try {
      sdk?.game?.loadingStart?.();
    } catch {
      // Ignore if SDK is uninitialized
    }
  }

  public loadingStop(): void {
    if (this.loadingStopped || this.environment === 'disabled' || this.environment === 'standalone') return;
    this.loadingStopped = true;
    const sdk = this.getRawSdk();
    try {
      sdk?.game?.loadingStop?.();
    } catch {
      // Ignore if SDK is uninitialized
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive || this.environment === 'disabled' || this.environment === 'standalone') return;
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
    if (!this.gameplayActive || this.environment === 'disabled' || this.environment === 'standalone') return;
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
    if (this.environment === 'disabled' || this.environment === 'standalone') return;
    const sdk = this.getRawSdk();
    if (!this.initialized || !sdk?.game?.happytime) return;
    try {
      sdk.game.happytime();
    } catch {
      // Ignore outside CrazyGames
    }
  }

  public isAdAvailable(): boolean {
    if (this.environment === 'disabled' || this.environment === 'standalone') return false;
    const sdk = this.getRawSdk();
    return Boolean(this.initialized && sdk?.ad?.requestAd);
  }

  public requestAd(type: 'midgame' | 'rewarded'): Promise<AdOutcome> {
    if (this.adInFlight) {
      return Promise.resolve('busy');
    }
    if (
      !this.initialized ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return Promise.resolve('unavailable');
    }
    const sdk = this.getRawSdk();
    if (!sdk?.ad?.requestAd) {
      return Promise.resolve('unavailable');
    }

    this.adInFlight = true;
    const wasGameplayActive = this.gameplayActive;

    return new Promise((resolve) => {
      let settled = false;
      const finish = (outcome: AdOutcome) => {
        if (settled) return;
        settled = true;
        this.adInFlight = false;
        this.adPauseCallbacks.onMute?.(false);
        this.adPauseCallbacks.onResume?.();
        if (wasGameplayActive) {
          this.gameplayStart();
        }
        resolve(outcome);
      };

      const callbacks: CrazyAdCallbacks = {
        adStarted: () => {
          this.gameplayStop();
          this.adPauseCallbacks.onPause?.();
          this.adPauseCallbacks.onMute?.(true);
        },
        adFinished: () => {
          finish(type === 'rewarded' ? 'rewarded' : 'completed');
        },
        adError: () => {
          finish('error');
        },
      };

      try {
        const maybePromise = sdk.ad!.requestAd!(type, callbacks);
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
    opts?: { responsive?: boolean; width?: number; height?: number },
  ): Promise<boolean> {
    if (
      !this.initialized ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return false;
    }
    const sdk = this.getRawSdk();
    if (!sdk?.banner) {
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
    if (this.environment === 'disabled' || this.environment === 'standalone') return;
    const sdk = this.getRawSdk();
    if (!sdk?.banner) return;
    try {
      await sdk.banner.clearBanner?.(containerId);
    } catch {
      // Ignore cleanup errors
    }
  }

  public async clearAllBanners(): Promise<void> {
    if (this.environment === 'disabled' || this.environment === 'standalone') return;
    const sdk = this.getRawSdk();
    if (!sdk?.banner) return;
    try {
      await sdk.banner.clearAllBanners?.();
    } catch {
      // Ignore cleanup errors
    }
  }

  public async promptLogin(): Promise<CrazyUser | null> {
    if (
      !this.initialized ||
      !this.userAccountAvailable ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return null;
    }
    const sdk = this.getRawSdk();
    if (!sdk?.user?.showAuthPrompt) {
      return null;
    }
    try {
      const user = await sdk.user.showAuthPrompt();
      this.user = user ?? null;
      this.emitStatus();
      return this.user;
    } catch {
      return null;
    }
  }

  public async refreshUser(): Promise<CrazyUser | null> {
    if (
      !this.initialized ||
      !this.userAccountAvailable ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return null;
    }
    const sdk = this.getRawSdk();
    if (!sdk?.user?.getUser) {
      return null;
    }
    try {
      this.user = await sdk.user.getUser();
      this.emitStatus();
      return this.user;
    } catch {
      return null;
    }
  }

  public readCloudItem(key: string): string | null {
    if (
      !this.initialized ||
      !this.dataModuleAvailable ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return null;
    }
    const sdk = this.getRawSdk();
    if (!sdk?.data?.getItem) {
      return null;
    }
    try {
      return sdk.data.getItem(key);
    } catch {
      return null;
    }
  }

  public writeCloudItem(key: string, value: string): boolean {
    if (
      !this.initialized ||
      !this.dataModuleAvailable ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return false;
    }
    const sdk = this.getRawSdk();
    if (!sdk?.data?.setItem) {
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
    if (
      !this.initialized ||
      this.environment === 'disabled' ||
      this.environment === 'standalone'
    ) {
      return {
        token: null,
        reason: 'CrazyGames SDK is running in standalone/local mode.',
      };
    }
    const sdk = this.getRawSdk();
    if (!sdk?.user) {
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
        return { token: null, reason: 'Sign in with a CrazyGames account to receive an Xsolla token.' };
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

export const crazyGames = new CrazyGamesBridge();
