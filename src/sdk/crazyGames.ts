import { platformSDKManager } from '../platform/PlatformSDKManager';
import {
  AdOutcome,
  BannerRequestOptions,
  PlatformRuntimeEnvironment,
  PlatformSnapshot,
  PlatformUser,
} from '../platform/types';

export type CrazyEnvironment = PlatformRuntimeEnvironment;
export type CrazyUser = PlatformUser;
export type SdkStatusSnapshot = PlatformSnapshot;
export type { AdOutcome };

/**
 * Compatibility facade delegating to the single active PlatformSDKManager adapter.
 */
export const crazyGames = {
  subscribe: (listener: (snapshot: SdkStatusSnapshot) => void) =>
    platformSDKManager.subscribe(listener),
  getSnapshot: () => platformSDKManager.getSnapshot(),
  init: () => platformSDKManager.init(),
  loadingStart: () => platformSDKManager.loadingStart(),
  loadingStop: () => platformSDKManager.loadingStop(),
  gameplayStart: () => platformSDKManager.gameplayStart(),
  gameplayStop: () => platformSDKManager.gameplayStop(),
  happytime: () => platformSDKManager.happytime(),
  isAdAvailable: () => platformSDKManager.canShowAds(),
  requestAd: (type: 'midgame' | 'rewarded') => platformSDKManager.showAd(type),
  requestBanner: (containerId: string, opts?: BannerRequestOptions) =>
    platformSDKManager.requestBanner(containerId, opts),
  clearBanner: (containerId: string) => platformSDKManager.clearBanner(containerId),
  clearAllBanners: () => platformSDKManager.clearAllBanners(),
  promptLogin: () => platformSDKManager.promptLogin(),
  refreshUser: () => platformSDKManager.refreshUser(),
  readCloudItem: (key: string) => platformSDKManager.readCloudItem(key),
  writeCloudItem: (key: string, value: string) => platformSDKManager.writeCloudItem(key, value),
  getXsollaUserToken: () => platformSDKManager.getXsollaUserToken(),
};
