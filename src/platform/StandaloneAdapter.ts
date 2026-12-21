import {
  AdOutcome,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformUser,
} from './types';

export class StandaloneAdapter implements PlatformAdapter {
  public readonly platform = 'standalone' as const;
  private initialized = false;
  private listeners = new Set<(snapshot: PlatformSnapshot) => void>();

  public subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): PlatformSnapshot {
    return {
      platform: 'standalone',
      platformLabel: 'Browser HTML5 Standalone',
      initialized: this.initialized,
      initializing: false,
      sdkPresent: false,
      environment: 'standalone',
      adsAvailable: false,
      rewardedAdsAvailable: false,
      bannersAvailable: false,
      userAccountAvailable: false,
      dataModuleAvailable: false,
      user: null,
      lastError: null,
    };
  }

  public async init(): Promise<PlatformSnapshot> {
    this.initialized = true;
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
    return snap;
  }

  public loadingStart(): void {}
  public loadingStop(): void {}
  public gameplayStart(): void {}
  public gameplayStop(): void {}
  public happytime(): void {}

  public isAdAvailable(): boolean {
    return false;
  }

  public async showAd(): Promise<AdOutcome> {
    return 'unavailable';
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
      reason: 'Running in Standalone HTML5 mode. Xsolla store tokens activate in the CrazyGames Portal.',
    };
  }
}
