import { AndroidAdMobAdapter } from './AndroidAdMobAdapter';
import { CrazyGamesAdapter } from './CrazyGamesAdapter';
import { GameDistributionAdapter } from './GameDistributionAdapter';
import { GameMonetizeAdapter } from './GameMonetizeAdapter';
import { detectPlatform } from './PlatformDetector';
import { StandaloneAdapter } from './StandaloneAdapter';
import { PlatformAdapter } from './types';

export function createActivePlatformAdapter(): PlatformAdapter {
  const platform = detectPlatform();
  if (platform === 'android') {
    return new AndroidAdMobAdapter();
  }
  if (platform === 'crazygames') {
    return new CrazyGamesAdapter();
  }
  if (platform === 'gamedistribution') {
    return new GameDistributionAdapter();
  }
  if (platform === 'gamemonetize') {
    return new GameMonetizeAdapter();
  }
  return new StandaloneAdapter();
}
