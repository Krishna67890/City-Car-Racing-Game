import {
  BUILT_IN_MAPS,
  CAR_CATALOG,
  CarSpec,
  CircuitWeather,
  ControlScheme,
  CustomMapSpec,
  DRIVER_NAMES,
} from './carCatalog';

export interface RaceRecord {
  raceId: string;
  playerName: string;
  position: number;
  totalRacers: number;
  raceTime: number;
  lapsCompleted: number;
  coinsAwarded: number;
  trackCoinsCollected: number;
  xpAwarded: number;
  opponents: string;
  carName: string;
  mapName: string;
  mode: 'peer-room';
  dateUtc: string;
}

export interface AchievementProgress {
  id: string;
  progress: number;
  unlocked: boolean;
  rewardClaimed: boolean;
}

export interface CarUpgradeRecord {
  carId: string;
  performanceLevel: number;
}

export interface PlayerStats {
  totalRaces: number;
  wins: number;
  losses: number;
  podiums: number;
  bestRaceTime: number;
  topSpeedKmh: number;
  trackCoinsTotal: number;
}

export interface SettingsData {
  musicVolume: number;
  sfxVolume: number;
  qualityLevel: number; // 0 = Low, 1 = Medium, 2 = High
  vibrationEnabled: boolean;
  cameraSensitivity: number;
  weather: CircuitWeather;
  controlScheme: ControlScheme;
  preferredMapId: string;
  preferredLaps: number;
}

export interface SaveData {
  version: number;
  hasConfirmedName: boolean;
  driverMode: 'preset' | 'custom';
  playerName: string;
  selectedPlayerIndex: number;
  customName: string;
  unlockedCarIds: string[];
  selectedCarIndex: number;
  customCars: CarSpec[];
  customMaps: CustomMapSpec[];
  carUpgrades: CarUpgradeRecord[];
  coins: number;
  xp: number;
  stats: PlayerStats;
  recentRaces: RaceRecord[];
  achievements: AchievementProgress[];
  settings: SettingsData;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
}

export const UPGRADE_STAGE_LABELS = [
  'Stock Factory Spec',
  'Stage 1 · Sport Brembo Brakes',
  'Stage 2 · Carbon Front Splitter & Skirts',
  'Stage 3 · Titanium Twin-Exhaust & Diffuser',
  'Stage 4 · GT Carbon Downforce Wing',
  'Stage 5 · Twin-Turbo Nitrous & Underbody Kit',
] as const;

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'first_race',
    title: 'First Checkered Flag',
    description: 'Complete your first circuit race and earn your opening Coins.',
    target: 1,
    rewardCoins: 150,
  },
  {
    id: 'first_win',
    title: 'City Champion',
    description: 'Finish 1st overall against live peers and AI rivals.',
    target: 1,
    rewardCoins: 300,
  },
  {
    id: 'coin_hunter',
    title: 'Track Coin Hunter',
    description: 'Collect 25 spinning gold Coins directly off the race track.',
    target: 25,
    rewardCoins: 250,
  },
  {
    id: 'five_races',
    title: 'Street Veteran',
    description: 'Complete 5 city circuit races.',
    target: 5,
    rewardCoins: 400,
  },
  {
    id: 'speed_demon',
    title: '220 KM/H Club',
    description: 'Reach 220 km/h top speed in any car.',
    target: 220,
    rewardCoins: 350,
  },
  {
    id: 'master_tuner',
    title: 'Master Garage Tuner',
    description: 'Upgrade any car in your garage to Stage 5.',
    target: 5,
    rewardCoins: 450,
  },
  {
    id: 'peer_racer',
    title: 'Peer Room Contender',
    description: 'Race inside a multiplayer Peer ID room.',
    target: 1,
    rewardCoins: 250,
  },
  {
    id: 'car_collector',
    title: 'Full Showroom',
    description: 'Unlock all 12 factory vehicles in your garage.',
    target: CAR_CATALOG.length,
    rewardCoins: 750,
  },
];

export const QUALITY_NAMES = ['Low', 'Medium', 'High'] as const;
const STORAGE_KEY = 'city_car_racing_save_v3';

function createDefaultSaveData(): SaveData {
  return {
    version: 3,
    hasConfirmedName: false,
    driverMode: 'preset',
    playerName: DRIVER_NAMES[0],
    selectedPlayerIndex: 0,
    customName: '',
    unlockedCarIds: ['Fury', 'Diesel', 'Lagoon', 'Zegato'],
    selectedCarIndex: 0,
    customCars: [],
    customMaps: [],
    carUpgrades: [],
    coins: 0,
    xp: 0,
    stats: {
      totalRaces: 0,
      wins: 0,
      losses: 0,
      podiums: 0,
      bestRaceTime: 0,
      topSpeedKmh: 0,
      trackCoinsTotal: 0,
    },
    recentRaces: [],
    achievements: ACHIEVEMENT_DEFS.map((a) => ({
      id: a.id,
      progress: a.id === 'car_collector' ? 4 : 0,
      unlocked: false,
      rewardClaimed: false,
    })),
    settings: {
      musicVolume: 0.6,
      sfxVolume: 0.8,
      qualityLevel: 2,
      vibrationEnabled: true,
      cameraSensitivity: 1.0,
      weather: 'day',
      controlScheme: 'auto',
      preferredMapId: BUILT_IN_MAPS[0].id,
      preferredLaps: 3,
    },
  };
}

function normalizeSave(raw: Partial<SaveData> | null | undefined): SaveData {
  const def = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return def;

  const customCars = Array.isArray(raw.customCars) ? raw.customCars : [];
  const customMaps = Array.isArray(raw.customMaps) ? raw.customMaps : [];

  const unlocked =
    Array.isArray(raw.unlockedCarIds) && raw.unlockedCarIds.length > 0
      ? Array.from(new Set([...raw.unlockedCarIds, ...customCars.map((c) => c.id)]))
      : def.unlockedCarIds;

  const upgrades = Array.isArray(raw.carUpgrades) ? raw.carUpgrades : [];
  const maxUpgrade = upgrades.reduce((acc, u) => Math.max(acc, u?.performanceLevel ?? 0), 0);
  const trackCoinsTotal = Math.max(0, raw.stats?.trackCoinsTotal ?? 0);

  const factoryUnlockedCount = unlocked.filter((id) =>
    CAR_CATALOG.some((c) => c.id === id),
  ).length;

  const achievements = ACHIEVEMENT_DEFS.map((aDef) => {
    const existing = Array.isArray(raw.achievements)
      ? raw.achievements.find((a) => a && a.id === aDef.id)
      : undefined;
    let defaultProg = 0;
    if (aDef.id === 'car_collector') defaultProg = factoryUnlockedCount;
    if (aDef.id === 'master_tuner') defaultProg = maxUpgrade;
    if (aDef.id === 'speed_demon') defaultProg = Math.round(raw.stats?.topSpeedKmh ?? 0);
    if (aDef.id === 'coin_hunter') defaultProg = trackCoinsTotal;
    const prog = Math.max(existing?.progress ?? 0, defaultProg);
    return {
      id: aDef.id,
      progress: prog,
      unlocked: Boolean(existing?.unlocked) || prog >= aDef.target,
      rewardClaimed: Boolean(existing?.rewardClaimed),
    };
  });

  const selectedPlayerIndex = Math.max(
    0,
    Math.min(DRIVER_NAMES.length - 1, raw.selectedPlayerIndex ?? 0),
  );
  const customName = typeof raw.customName === 'string' ? raw.customName : '';
  const driverMode: 'preset' | 'custom' =
    raw.driverMode === 'custom' && customName.trim().length > 0 ? 'custom' : 'preset';
  const effectiveName =
    driverMode === 'custom' && customName.trim().length > 0
      ? customName.trim()
      : DRIVER_NAMES[selectedPlayerIndex];

  const totalCarsCount = CAR_CATALOG.length + customCars.length;

  // Enforce 0 starting coins if migrating from earlier starter-grant saves with 0 races
  const totalRaces = raw.stats?.totalRaces ?? 0;
  let coins = Math.max(0, raw.coins ?? 0);
  if (raw.version !== 3 && totalRaces === 0 && coins === 1200) {
    coins = 0;
  }

  return {
    version: 3,
    hasConfirmedName: Boolean(raw.hasConfirmedName),
    driverMode,
    playerName: effectiveName,
    selectedPlayerIndex,
    customName,
    unlockedCarIds: unlocked,
    selectedCarIndex: Math.max(0, Math.min(totalCarsCount - 1, raw.selectedCarIndex ?? 0)),
    customCars,
    customMaps,
    carUpgrades: upgrades,
    coins,
    xp: Math.max(0, raw.xp ?? 0),
    stats: {
      totalRaces,
      wins: raw.stats?.wins ?? 0,
      losses: raw.stats?.losses ?? 0,
      podiums: raw.stats?.podiums ?? 0,
      bestRaceTime: raw.stats?.bestRaceTime ?? 0,
      topSpeedKmh: raw.stats?.topSpeedKmh ?? 0,
      trackCoinsTotal,
    },
    recentRaces: Array.isArray(raw.recentRaces) ? raw.recentRaces.slice(0, 20) : [],
    achievements,
    settings: {
      musicVolume: clamp01(raw.settings?.musicVolume ?? 0.6),
      sfxVolume: clamp01(raw.settings?.sfxVolume ?? 0.8),
      qualityLevel: Math.max(0, Math.min(2, raw.settings?.qualityLevel ?? 2)),
      vibrationEnabled: raw.settings?.vibrationEnabled ?? true,
      cameraSensitivity: Math.max(0.25, Math.min(2.0, raw.settings?.cameraSensitivity ?? 1.0)),
      weather:
        raw.settings?.weather === 'night' ||
        raw.settings?.weather === 'overcast' ||
        raw.settings?.weather === 'cyberpunk'
          ? raw.settings.weather
          : 'day',
      controlScheme:
        raw.settings?.controlScheme === 'touch' || raw.settings?.controlScheme === 'keyboard'
          ? raw.settings.controlScheme
          : 'auto',
      preferredMapId:
        typeof raw.settings?.preferredMapId === 'string' && raw.settings.preferredMapId.length > 0
          ? raw.settings.preferredMapId
          : BUILT_IN_MAPS[0].id,
      preferredLaps: Math.max(1, Math.min(6, Math.round(raw.settings?.preferredLaps ?? 3))),
    },
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function loadSaveData(): SaveData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('city_car_racing_save_v2');
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return normalizeSave(parsed);
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function levelFromXp(xp: number): number {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 100));
}

export function xpForLevel(level: number): number {
  const l = Math.max(1, level) - 1;
  return 100 * l * l;
}

export function levelProgress01(xp: number): number {
  const lvl = levelFromXp(xp);
  const a = xpForLevel(lvl);
  const b = xpForLevel(lvl + 1);
  return clamp01((xp - a) / Math.max(1, b - a));
}

export function getWinPercentage(stats: PlayerStats): number {
  return stats.totalRaces <= 0 ? 0 : (100 * stats.wins) / stats.totalRaces;
}

export function getPerformanceLevel(data: SaveData, carId: string): number {
  const rec = data.carUpgrades.find((u) => u.carId === carId);
  return rec ? Math.max(0, Math.min(5, rec.performanceLevel)) : 0;
}

export function formatRaceTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rem = safe - minutes * 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = rem.toFixed(2).padStart(5, '0');
  return `${mm}:${ss}`;
}
