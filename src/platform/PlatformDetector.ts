import { PlatformType } from './types';

export const PLACEHOLDER_GD_GAME_ID = 'YOUR_GAMEDISTRIBUTION_GAME_ID';
export const PLACEHOLDER_GM_GAME_ID = 'YOUR_ACTUAL_GAME_ID';

function normalizeExplicitTarget(raw: string | undefined): PlatformType | null {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'android') return 'android';
  if (val === 'crazygames') return 'crazygames';
  if (val === 'gamedistribution' || val === 'gd') return 'gamedistribution';
  if (val === 'gamemonetize' || val === 'gm') return 'gamemonetize';
  if (val === 'standalone' || val === 'local') return 'standalone';
  return null;
}

export function isConfiguredGdGameId(gameId: string): boolean {
  const trimmed = gameId.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== PLACEHOLDER_GD_GAME_ID &&
    trimmed !== 'YOUR_GD_GAME_ID' &&
    trimmed !== 'YOUR_GAME_ID_HERE' &&
    trimmed !== '[PASTE YOUR GAME ID HERE]'
  );
}

export function getConfiguredGdGameId(): string {
  const fromEnv = (import.meta.env.VITE_GD_GAME_ID ?? '').trim();
  if (isConfiguredGdGameId(fromEnv)) return fromEnv;

  if (typeof window !== 'undefined') {
    const fromGlobal = window.GD_OPTIONS?.gameId?.trim() ?? '';
    if (isConfiguredGdGameId(fromGlobal)) return fromGlobal;
    if (fromGlobal) return fromGlobal;
  }

  return fromEnv || PLACEHOLDER_GD_GAME_ID;
}

export const DEFAULT_GM_GAME_ID = 'e4c99m05p8w3c8jfru01s8ta224msnsg';

export function isConfiguredGmGameId(gameId: string): boolean {
  const trimmed = gameId.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== PLACEHOLDER_GM_GAME_ID &&
    trimmed !== 'your_game_id_here' &&
    trimmed !== 'YOUR_GAMEMONETIZE_GAME_ID' &&
    trimmed !== 'YOUR_GM_GAME_ID' &&
    trimmed !== 'YOUR_GAME_ID_HERE' &&
    trimmed !== '[PASTE YOUR GAME ID HERE]'
  );
}

export function getConfiguredGmGameId(): string {
  const fromEnv = (import.meta.env.VITE_GAMEMONETIZE_GAME_ID ?? '').trim();
  if (isConfiguredGmGameId(fromEnv)) return fromEnv;

  if (typeof window !== 'undefined') {
    const fromGlobal = window.SDK_OPTIONS?.gameId?.trim() ?? '';
    if (isConfiguredGmGameId(fromGlobal)) return fromGlobal;
  }

  return DEFAULT_GM_GAME_ID;
}

function detectPlatformFromHostSignals(): PlatformType | null {
  if (typeof window === 'undefined') return null;

  if (window.AndroidAdMob) return 'android';

  const hasCgGlobal = Boolean(window.CrazyGames?.SDK);
  const hasGdGlobal = Boolean(
    window.gdsdk ||
      window.GD_OPTIONS ||
      (typeof document !== 'undefined' && document.getElementById('gamedistribution-jssdk')),
  );
  const hasGmGlobal = Boolean(
    window.sdk ||
      window.SDK_OPTIONS ||
      (typeof document !== 'undefined' && document.getElementById('gamemonetize-sdk')),
  );

  // Never allow multiple ad SDKs to be active together
  if (hasGmGlobal && !hasCgGlobal && !hasGdGlobal) return 'gamemonetize';
  if (hasGdGlobal && !hasCgGlobal && !hasGmGlobal) return 'gamedistribution';
  if (hasCgGlobal && !hasGdGlobal && !hasGmGlobal) return 'crazygames';

  const hostname = (window.location?.hostname ?? '').toLowerCase();
  const referrer = (typeof document !== 'undefined' ? document.referrer : '').toLowerCase();
  const signalText = `${hostname} ${referrer}`;

  const isCgHost =
    signalText.includes('crazygames.') ||
    signalText.includes('1001juegos.') ||
    signalText.includes('crazyflashes.');
  const isGdHost =
    signalText.includes('gamedistribution.com') ||
    signalText.includes('html5.api.gamedistribution.com') ||
    signalText.includes('gamedistribution.');
  const isGmHost =
    signalText.includes('gamemonetize.com') ||
    signalText.includes('api.gamemonetize.com') ||
    signalText.includes('gamemonetize.');

  if (isGmHost && !isCgHost && !isGdHost) return 'gamemonetize';
  if (isGdHost && !isCgHost && !isGmHost) return 'gamedistribution';
  if (isCgHost && !isGdHost && !isGmHost) return 'crazygames';

  return null;
}

/**
 * Resolves the single active distribution platform safely.
 * Dedicated builds lock to VITE_TARGET_PLATFORM so ad systems never collide.
 */
export function detectPlatform(): PlatformType {
  const explicitTarget = normalizeExplicitTarget(import.meta.env.VITE_TARGET_PLATFORM);
  if (explicitTarget) {
    return explicitTarget;
  }

  return detectPlatformFromHostSignals() ?? 'standalone';
}
