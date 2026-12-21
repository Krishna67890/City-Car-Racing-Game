import { createActivePlatformAdapter } from './activeAdapter';
import type { AndroidAdMobAdapter } from './AndroidAdMobAdapter';
import {
  AdOutcome,
  AdType,
  BannerRequestOptions,
  PlatformAdapter,
  PlatformSnapshot,
  PlatformType,
  PlatformUser,
} from './types';

class PlatformSDKManager {
  private readonly adapter: PlatformAdapter;

  constructor() {
    this.adapter = createActivePlatformAdapter();
  }

  private getAndroidAdapter(): AndroidAdMobAdapter | null {
    if (this.adapter.platform !== 'android') return null;
    return this.adapter as unknown as AndroidAdMobAdapter;
  }

  public recordRaceCompleted(): void {
    this.getAndroidAdapter()?.recordRaceCompleted();
  }

  public setAndroidBannerVisible(visible: boolean): void {
    const android = this.getAndroidAdapter();
    if (!android) return;
    if (visible) {
      android.showNativeBanner();
    } else {
      android.hideNativeBanner();
    }
  }

  public subscribeBannerHeight(listener: (heightPx: number) => void): () => void {
    const android = this.getAndroidAdapter();
    if (!android) {
      listener(0);
      return () => undefined;
    }
    return android.subscribeBannerHeight(listener);
  }

  public getPlatform(): PlatformType {
    return this.adapter.platform;
  }

  public getSnapshot(): PlatformSnapshot {
    return this.adapter.getSnapshot();
  }

  public subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void {
    return this.adapter.subscribe(listener);
  }

  public init(): Promise<PlatformSnapshot> {
    return this.adapter.init();
  }

  public loadingStart(): void {
    this.adapter.loadingStart();
  }

  public loadingStop(): void {
    this.adapter.loadingStop();
  }

  public gameplayStart(): void {
    this.adapter.gameplayStart();
  }

  public gameplayStop(): void {
    this.adapter.gameplayStop();
  }

  public happytime(): void {
    this.adapter.happytime();
  }

  public canShowAds(type: AdType = 'midgame'): boolean {
    return this.adapter.isAdAvailable(type);
  }

  public canShowRewardedAd(): boolean {
    return this.adapter.isAdAvailable('rewarded');
  }

  public canShowBanners(): boolean {
    return this.adapter.getSnapshot().bannersAvailable;
  }

  public showAd(type: AdType): Promise<AdOutcome> {
    return this.adapter.showAd(type);
  }

  public requestBanner(containerId: string, opts?: BannerRequestOptions): Promise<boolean> {
    return this.adapter.requestBanner(containerId, opts);
  }

  public clearBanner(containerId: string): Promise<void> {
    return this.adapter.clearBanner(containerId);
  }

  public clearAllBanners(): Promise<void> {
    return this.adapter.clearAllBanners();
  }

  public promptLogin(): Promise<PlatformUser | null> {
    return this.adapter.promptLogin();
  }

  public refreshUser(): Promise<PlatformUser | null> {
    return this.adapter.refreshUser();
  }

  public readCloudItem(key: string): string | null {
    return this.adapter.readCloudItem(key);
  }

  public writeCloudItem(key: string, value: string): boolean {
    return this.adapter.writeCloudItem(key, value);
  }

  public getXsollaUserToken(): Promise<{ token: string | null; reason?: string }> {
    return this.adapter.getXsollaUserToken();
  }
}

export const platformSDKManager = new PlatformSDKManager();
