import { AndroidAdMobAdapter } from './AndroidAdMobAdapter';
import { PlatformAdapter } from './types';

export function createActivePlatformAdapter(): PlatformAdapter {
  return new AndroidAdMobAdapter();
}
