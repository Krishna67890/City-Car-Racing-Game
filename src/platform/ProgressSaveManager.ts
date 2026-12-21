import { platformSDKManager } from './PlatformSDKManager';
import { PlatformType } from './types';

const STORAGE_KEYS_BY_PLATFORM: Record<PlatformType, string> = {
  android: 'city_car_racing_android_save_v4',
  crazygames: 'city_car_racing_cg_save_v4',
  gamedistribution: 'city_car_racing_gd_save_v4',
  gamemonetize: 'city_car_racing_gm_save_v4',
  standalone: 'city_car_racing_save_v4',
};

const LEGACY_KEYS = [
  'city_car_racing_save_v4',
  'city_car_racing_save_v3',
  'city_car_racing_save_v2',
];

const CLOUD_KEY = 'ccr_save_v4';
const CLOUD_WRITE_MIN_INTERVAL_MS = 2_000;

class ProgressSaveManager {
  private lastCloudPayload = '';
  private lastCloudWriteAt = 0;
  private memoryFallback = new Map<string, string>();

  public getStorageKey(platform: PlatformType = platformSDKManager.getPlatform()): string {
    return STORAGE_KEYS_BY_PLATFORM[platform];
  }

  public readRawLocalSave(): string | null {
    const platformKey = this.getStorageKey();
    if (typeof window === 'undefined') {
      return this.memoryFallback.get(platformKey) ?? null;
    }
    try {
      const storage = window.localStorage;
      const direct = storage.getItem(platformKey);
      if (direct) return direct;

      for (const legacyKey of LEGACY_KEYS) {
        const legacy = storage.getItem(legacyKey);
        if (legacy) return legacy;
      }
    } catch {
      // Cross-origin iframe or restricted third-party storage: fall back cleanly to memory
    }
    return this.memoryFallback.get(platformKey) ?? null;
  }

  public writeLocalSave(serializedJson: string): boolean {
    const platformKey = this.getStorageKey();
    this.memoryFallback.set(platformKey, serializedJson);
    if (typeof window === 'undefined') return false;
    try {
      window.localStorage.setItem(platformKey, serializedJson);
      return true;
    } catch {
      return false;
    }
  }

  public readRawCloudSave(): string | null {
    try {
      return platformSDKManager.readCloudItem(CLOUD_KEY);
    } catch {
      return null;
    }
  }

  public writeCloudSave(serializedCloudSafeJson: string, force = false): boolean {
    if (!serializedCloudSafeJson) return false;
    const now = Date.now();
    if (
      !force &&
      serializedCloudSafeJson === this.lastCloudPayload &&
      now - this.lastCloudWriteAt < CLOUD_WRITE_MIN_INTERVAL_MS
    ) {
      return false;
    }
    try {
      const ok = platformSDKManager.writeCloudItem(CLOUD_KEY, serializedCloudSafeJson);
      if (ok) {
        this.lastCloudPayload = serializedCloudSafeJson;
        this.lastCloudWriteAt = now;
      }
      return ok;
    } catch {
      return false;
    }
  }
}

export const progressSaveManager = new ProgressSaveManager();
