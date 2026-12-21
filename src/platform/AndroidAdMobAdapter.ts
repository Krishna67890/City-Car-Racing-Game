import { audioAdController } from './AudioAdController';
import {
  AdOutcome,
  AdType,
  BannerRequestOptions,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformUser,
} from './types';

export interface NativeAndroidAdMobBridge {
  isReady?: () => boolean;
  isTestMode?: () => boolean;
  showBanner?: () => void;
  hideBanner?: () => void;
  preloadInterstitial?: () => void;
  isInterstitialReady?: () => boolean;
  showInterstitial?: () => boolean;
  setAppState?: (screen: string) => void;
  exitApp?: () => void;
  getBannerHeightPx?: () => number;
}

declare global {
  interface Window {
    AndroidAdMob?: NativeAndroidAdMobBridge;
    __ANDROID_ON_BANNER_HEIGHT__?: (heightPx: number) => void;
    __ANDROID_ON_INTERSTITIAL_EVENT__?: (event: string, message?: string) => void;
    __ANDROID_ON_BANNER_EVENT__?: (event: string, message?: string) => void;
    __ANDROID_INSETS__?: { top: number; bottom: number; left: number; right: number };
    CCR_HANDLE_BACK?: () => boolean;
  }
}

export class AndroidAdMobAdapter implements PlatformAdapter {
  public readonly platform = 'android' as const;

  private listeners = new Set<(snapshot: PlatformSnapshot) => void>();
  private bannerHeightListeners = new Set<(heightPx: number) => void>();
  private bannerVisible = false;
  private bannerHeightPx = 0;
  private interstitialReady = false;
  private pendingInterstitialResolve: ((outcome: AdOutcome) => void) | null = null;
  private pendingInterstitialTimer: number | null = null;
  private completedRacesThisSession = 0;
  private lastInterstitialAt = 0;

  private snapshot: PlatformSnapshot = {
    platform: 'android',
    platformLabel: 'Android · Google AdMob',
    initialized: false,
    initializing: false,
    sdkPresent: false,
    environment: 'android',
    adsAvailable: false,
    rewardedAdsAvailable: false,
    bannersAvailable: false,
    userAccountAvailable: false,
    dataModuleAvailable: false,
    user: null,
    lastError: null,
  };

  constructor() {
    this.registerNativeCallbacks();
  }

  private registerNativeCallbacks(): void {
    if (typeof window === 'undefined') return;

    window.__ANDROID_ON_BANNER_HEIGHT__ = (heightPx: number) => {
      const safe = Math.max(0, Math.round(Number(heightPx) || 0));
      this.bannerHeightPx = safe;
      this.bannerHeightListeners.forEach((fn) => fn(safe));
    };

    window.__ANDROID_ON_BANNER_EVENT__ = (event: string, message?: string) => {
      if (event === 'loaded') {
        this.updateSnapshot({ lastError: null });
      } else if (event === 'failed') {
        this.bannerHeightPx = 0;
        this.bannerHeightListeners.forEach((fn) => fn(0));
        this.updateSnapshot({ lastError: message || 'Banner unavailable' });
      }
    };

    window.__ANDROID_ON_INTERSTITIAL_EVENT__ = (event: string, message?: string) => {
      if (event === 'loaded') {
        this.interstitialReady = true;
        this.updateSnapshot({ adsAvailable: true, lastError: null });
      } else if (event === 'failed_to_load') {
        this.interstitialReady = false;
        this.updateSnapshot({ adsAvailable: false, lastError: message || 'Interstitial unavailable' });
      } else if (event === 'opened') {
        audioAdController.handleAdPause();
      } else if (event === 'dismissed' || event === 'failed_to_show') {
        this.interstitialReady = false;
        this.updateSnapshot({ adsAvailable: false });
        audioAdController.handleAdResume();
        this.resolvePendingInterstitial(event === 'dismissed' ? 'completed' : 'error');
        // Native side reloads automatically; mirror intent defensively
        this.getBridge()?.preloadInterstitial?.();
      }
    };
  }

  public getBannerHeightPx(): number {
    return this.bannerHeightPx;
  }

  public subscribeBannerHeight(listener: (heightPx: number) => void): () => void {
    this.bannerHeightListeners.add(listener);
    listener(this.bannerHeightPx);
    return () => {
      this.bannerHeightListeners.delete(listener);
    };
  }

  public recordRaceCompleted(): void {
    this.completedRacesThisSession += 1;
  }

  private getBridge(): NativeAndroidAdMobBridge | null {
    if (typeof window === 'undefined') return null;
    return window.AndroidAdMob ?? null;
  }

  private updateSnapshot(patch: Partial<PlatformSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l(this.snapshot));
  }

  private resolvePendingInterstitial(outcome: AdOutcome): void {
    if (this.pendingInterstitialTimer !== null) {
      window.clearTimeout(this.pendingInterstitialTimer);
      this.pendingInterstitialTimer = null;
    }
    const resolve = this.pendingInterstitialResolve;
    this.pendingInterstitialResolve = null;
    if (resolve) resolve(outcome);
  }

  public async init(): Promise<PlatformSnapshot> {
    this.registerNativeCallbacks();
    const bridge = this.getBridge();
    const hasNative = Boolean(bridge);
    const ready = hasNative ? Boolean(bridge?.isReady?.() ?? true) : false;
    this.interstitialReady = hasNative ? Boolean(bridge?.isInterstitialReady?.()) : false;

    if (hasNative) {
      try {
        bridge?.preloadInterstitial?.();
      } catch {
        // Ignore bridge invocation error gracefully
      }
    }

    this.updateSnapshot({
      initialized: true,
      initializing: false,
      sdkPresent: hasNative,
      adsAvailable: this.interstitialReady,
      rewardedAdsAvailable: false,
      bannersAvailable: hasNative && ready,
      lastError: hasNative ? null : 'Native Android bridge unavailable (browser preview)',
    });
    return this.snapshot;
  }

  public getSnapshot(): PlatformSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public loadingStart(): void {
    // Native Android app shows its splash/loading view cleanly
  }

  public loadingStop(): void {
    const bridge = this.getBridge();
    bridge?.preloadInterstitial?.();
  }

  public gameplayStart(): void {
    this.hideNativeBanner();
    this.getBridge()?.setAppState?.('race');
  }

  public gameplayStop(): void {
    this.getBridge()?.setAppState?.('menu');
  }

  public happytime(): void {
    // Optional celebration hook (no-op on Android)
  }

  public showNativeBanner(): void {
    const bridge = this.getBridge();
    if (!bridge) return;
    if (this.bannerVisible) return;
    this.bannerVisible = true;
    try {
      bridge.showBanner?.();
      const h = bridge.getBannerHeightPx?.() ?? 0;
      if (h > 0 && h !== this.bannerHeightPx) {
        this.bannerHeightPx = Math.round(h);
        this.bannerHeightListeners.forEach((fn) => fn(this.bannerHeightPx));
      }
    } catch {
      this.bannerVisible = false;
    }
  }

  public hideNativeBanner(): void {
    const bridge = this.getBridge();
    this.bannerVisible = false;
    this.bannerHeightPx = 0;
    this.bannerHeightListeners.forEach((fn) => fn(0));
    if (!bridge) return;
    try {
      bridge.hideBanner?.();
    } catch {
      // Ignore gracefully
    }
  }

  public isAdAvailable(type: AdType = 'midgame'): boolean {
    if (type === 'rewarded') return false;
    if (type === 'preroll') return false;
    const bridge = this.getBridge();
    if (!bridge) return false;
    if (this.completedRacesThisSession < 1) return false;
    const now = Date.now();
    if (now - this.lastInterstitialAt < 25_000) return false;
    const ready = Boolean(bridge.isInterstitialReady?.() ?? this.interstitialReady);
    this.interstitialReady = ready;
    return ready;
  }

  public showAd(type: AdType): Promise<AdOutcome> {
    if (type === 'rewarded' || type === 'preroll') {
      return Promise.resolve('unavailable');
    }
    if (this.pendingInterstitialResolve) {
      return Promise.resolve('busy');
    }
    const bridge = this.getBridge();
    if (!bridge || !this.isAdAvailable('midgame')) {
      return Promise.resolve('unavailable');
    }

    return new Promise<AdOutcome>((resolve) => {
      this.pendingInterstitialResolve = resolve;
      this.lastInterstitialAt = Date.now();
      this.pendingInterstitialTimer = window.setTimeout(() => {
        audioAdController.handleAdResume();
        this.resolvePendingInterstitial('error');
      }, 25_000);

      try {
        const shown = Boolean(bridge.showInterstitial?.());
        if (!shown) {
          this.resolvePendingInterstitial('unavailable');
          bridge.preloadInterstitial?.();
        }
      } catch {
        audioAdController.handleAdResume();
        this.resolvePendingInterstitial('error');
      }
    });
  }

  public async requestBanner(_containerId: string, _opts?: BannerRequestOptions): Promise<boolean> {
    const bridge = this.getBridge();
    if (!bridge) return false;
    this.showNativeBanner();
    return true;
  }

  public async clearBanner(_containerId: string): Promise<void> {
    this.hideNativeBanner();
  }

  public async clearAllBanners(): Promise<void> {
    this.hideNativeBanner();
  }

  public async promptLogin(): Promise<PlatformUser | null> {
    return null;
  }

  public async refreshUser(): Promise<PlatformUser | null> {
    return null;
  }

  public readCloudItem(_key: string): string | null {
    return null;
  }

  public writeCloudItem(_key: string, _value: string): boolean {
    return false;
  }

  public async getXsollaUserToken(): Promise<{ token: string | null; reason?: string }> {
    return { token: null, reason: 'Unavailable on Android.' };
  }
}
