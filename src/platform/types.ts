export type PlatformType = 'android' | 'crazygames' | 'gamedistribution' | 'gamemonetize' | 'standalone';

export type PlatformRuntimeEnvironment =
  | 'android'
  | 'crazygames'
  | 'gamedistribution'
  | 'gamemonetize'
  | 'local'
  | 'disabled'
  | 'standalone';

export type AdType = 'preroll' | 'midgame' | 'rewarded';

export type AdOutcome = 'rewarded' | 'completed' | 'error' | 'unavailable' | 'busy';

export interface PlatformUser {
  username: string;
  profilePictureUrl: string;
  userId?: string;
}

export interface BannerRequestOptions {
  responsive?: boolean;
  width?: number;
  height?: number;
}

export interface PlatformSnapshot {
  platform: PlatformType;
  platformLabel: string;
  initialized: boolean;
  initializing: boolean;
  sdkPresent: boolean;
  environment: PlatformRuntimeEnvironment;
  adsAvailable: boolean;
  rewardedAdsAvailable: boolean;
  bannersAvailable: boolean;
  userAccountAvailable: boolean;
  dataModuleAvailable: boolean;
  user: PlatformUser | null;
  lastError: string | null;
}

export interface PlatformAdapter {
  readonly platform: PlatformType;
  init(): Promise<PlatformSnapshot>;
  getSnapshot(): PlatformSnapshot;
  subscribe(listener: (snapshot: PlatformSnapshot) => void): () => void;
  loadingStart(): void;
  loadingStop(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  happytime(): void;
  isAdAvailable(type?: AdType): boolean;
  showAd(type: AdType): Promise<AdOutcome>;
  requestBanner(containerId: string, opts?: BannerRequestOptions): Promise<boolean>;
  clearBanner(containerId: string): Promise<void>;
  clearAllBanners(): Promise<void>;
  promptLogin(): Promise<PlatformUser | null>;
  refreshUser(): Promise<PlatformUser | null>;
  readCloudItem(key: string): string | null;
  writeCloudItem(key: string, value: string): boolean;
  getXsollaUserToken(): Promise<{ token: string | null; reason?: string }>;
}
