import {
  BUILT_IN_MAPS,
  CAR_CATALOG,
  CarSpec,
  CircuitWeather,
  ControlScheme,
  CustomMapSpec,
  DRIVER_NAMES,
  RaceMode,
} from './carCatalog';
import { progressSaveManager } from '../platform/ProgressSaveManager';

export interface RaceRecord {
  raceId: string;
  playerName: string;
  position: number;
  totalRacers: number;
  raceTime: number;
  bestLapTime?: number;
  distanceMeters?: number;
  lapsCompleted: number;
  coinsAwarded: number;
  trackCoinsCollected: number;
  xpAwarded: number;
  opponents: string;
  carName: string;
  mapName: string;
  mode: RaceMode | 'peer-room';
  stuntScore?: number;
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
  bestLapTime: number;
  topSpeedKmh: number;
  trackCoinsTotal: number;
  totalDistanceMeters: number;
  cleanLaps: number;
  championshipWins: number;
  totalStuntScore: number;
  bestStuntScore: number;
  longestJumpMeters: number;
  totalFlips: number;
  loopsCompleted: number;
  cratesBroken: number;
  boostsUsed: number;
}

export interface ChampionshipState {
  active: boolean;
  roundIndex: number; // 0..2
  pointsByDriver: Record<string, number>;
  lastStandings: Array<{ name: string; points: number; isPlayer: boolean }>;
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
  preferredRaceMode: RaceMode;
}

export interface SaveData {
  version: number;
  updatedAt: number;
  hasConfirmedName: boolean;
  driverMode: 'preset' | 'custom';
  playerName: string;
  selectedPlayerIndex: number;
  customName: string;
  unlockedCarIds: string[];
  unlockedTrackIds: string[];
  selectedCarIndex: number;
  customCars: CarSpec[];
  customMaps: CustomMapSpec[];
  carUpgrades: CarUpgradeRecord[];
  carColors: Record<string, string>;
  unlockedCosmetics: string[];
  coins: number;
  xp: number;
  stats: PlayerStats;
  bestLapTimesByMap: Record<string, number>;
  bestRaceTimesByMap: Record<string, number>;
  championship: ChampionshipState;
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
    title: 'First Victory',
    description: 'Finish 1st overall against live peers or AI rivals.',
    target: 1,
    rewardCoins: 300,
  },
  {
    id: 'perfect_lap',
    title: 'Perfect Clean Lap',
    description: 'Finish a full race lap with zero wall or car collisions.',
    target: 1,
    rewardCoins: 350,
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
    id: 'ten_races',
    title: 'Circuit Regular',
    description: 'Complete 10 races across any game mode.',
    target: 10,
    rewardCoins: 550,
  },
  {
    id: 'fifty_races',
    title: 'Endurance Legend',
    description: 'Complete 50 races across any game mode.',
    target: 50,
    rewardCoins: 1500,
  },
  {
    id: 'speed_demon',
    title: 'Speed Demon (220 KM/H)',
    description: 'Reach 220 km/h top speed in any car.',
    target: 220,
    rewardCoins: 350,
  },
  {
    id: 'racing_champion',
    title: 'Racing Championship',
    description: 'Win a 3-Round AI Championship Series overall.',
    target: 1,
    rewardCoins: 900,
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
  {
    id: 'first_jump',
    title: 'Airborne Rookie',
    description: 'Launch off a stunt ramp and land a 25m+ jump.',
    target: 25,
    rewardCoins: 250,
  },
  {
    id: 'loop_master',
    title: '360° Loop Master',
    description: 'Successfully drive through a full 360° vertical loop.',
    target: 1,
    rewardCoins: 400,
  },
  {
    id: 'stunt_legend',
    title: 'Stunt Legend',
    description: 'Accumulate 2,500 total stunt points across races.',
    target: 2500,
    rewardCoins: 650,
  },
  {
    id: 'flip_artist',
    title: 'Aerial Flip Artist',
    description: 'Land 5 flips or barrel rolls cleanly in midair.',
    target: 5,
    rewardCoins: 450,
  },
  {
    id: 'crate_smasher',
    title: 'Barrier Smasher',
    description: 'Smash through 10 breakable stunt crates or barriers.',
    target: 10,
    rewardCoins: 300,
  },
  {
    id: 'boost_addict',
    title: 'Turbo Surge',
    description: 'Hit 15 speed booster pads or nitro pickups on track.',
    target: 15,
    rewardCoins: 300,
  },
];

export const QUALITY_NAMES = ['Low', 'Medium', 'High'] as const;

function createDefaultSaveData(): SaveData {
  return {
    version: 4,
    updatedAt: 0,
    hasConfirmedName: false,
    driverMode: 'preset',
    playerName: DRIVER_NAMES[0],
    selectedPlayerIndex: 0,
    customName: '',
    unlockedCarIds: ['Fury', 'Diesel', 'Lagoon', 'Zegato'],
    unlockedTrackIds: [],
    selectedCarIndex: 0,
    customCars: [],
    customMaps: [],
    carUpgrades: [],
    carColors: {},
    unlockedCosmetics: [],
    coins: 0,
    xp: 0,
    stats: {
      totalRaces: 0,
      wins: 0,
      losses: 0,
      podiums: 0,
      bestRaceTime: 0,
      bestLapTime: 0,
      topSpeedKmh: 0,
      trackCoinsTotal: 0,
      totalDistanceMeters: 0,
      cleanLaps: 0,
      championshipWins: 0,
      totalStuntScore: 0,
      bestStuntScore: 0,
      longestJumpMeters: 0,
      totalFlips: 0,
      loopsCompleted: 0,
      cratesBroken: 0,
      boostsUsed: 0,
    },
    bestLapTimesByMap: {},
    bestRaceTimesByMap: {},
    championship: {
      active: false,
      roundIndex: 0,
      pointsByDriver: {},
      lastStandings: [],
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
      preferredRaceMode: 'quick',
    },
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function sanitizeNumberRecord(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeStringRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string') {
      out[k] = v;
    }
  }
  return out;
}

export function normalizeSave(raw: Partial<SaveData> | null | undefined): SaveData {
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
  const totalRaces = Math.max(0, raw.stats?.totalRaces ?? 0);
  const wins = Math.max(0, raw.stats?.wins ?? 0);
  const cleanLaps = Math.max(0, raw.stats?.cleanLaps ?? 0);
  const championshipWins = Math.max(0, raw.stats?.championshipWins ?? 0);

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
    if (aDef.id === 'first_race' || aDef.id === 'five_races' || aDef.id === 'ten_races' || aDef.id === 'fifty_races') {
      defaultProg = totalRaces;
    }
    if (aDef.id === 'first_win') defaultProg = wins;
    if (aDef.id === 'perfect_lap') defaultProg = cleanLaps;
    if (aDef.id === 'racing_champion') defaultProg = championshipWins;
    if (aDef.id === 'first_jump') defaultProg = Math.round(raw.stats?.longestJumpMeters ?? 0);
    if (aDef.id === 'loop_master') defaultProg = Math.max(0, raw.stats?.loopsCompleted ?? 0);
    if (aDef.id === 'stunt_legend') defaultProg = Math.max(0, raw.stats?.totalStuntScore ?? 0);
    if (aDef.id === 'flip_artist') defaultProg = Math.max(0, raw.stats?.totalFlips ?? 0);
    if (aDef.id === 'crate_smasher') defaultProg = Math.max(0, raw.stats?.cratesBroken ?? 0);
    if (aDef.id === 'boost_addict') defaultProg = Math.max(0, raw.stats?.boostsUsed ?? 0);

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

  let coins = Math.max(0, raw.coins ?? 0);
  if ((raw.version ?? 0) < 3 && totalRaces === 0 && coins === 1200) {
    coins = 0;
  }

  const rawMode = raw.settings?.preferredRaceMode;
  const preferredRaceMode: RaceMode =
    rawMode === 'trial' ||
    rawMode === 'circuit' ||
    rawMode === 'championship' ||
    rawMode === 'practice'
      ? rawMode
      : 'quick';

  return {
    version: 4,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    hasConfirmedName: Boolean(raw.hasConfirmedName),
    driverMode,
    playerName: effectiveName,
    selectedPlayerIndex,
    customName,
    unlockedCarIds: unlocked,
    unlockedTrackIds: Array.isArray(raw.unlockedTrackIds)
      ? Array.from(new Set(raw.unlockedTrackIds.filter((x): x is string => typeof x === 'string')))
      : [],
    selectedCarIndex: Math.max(0, Math.min(totalCarsCount - 1, raw.selectedCarIndex ?? 0)),
    customCars,
    customMaps,
    carUpgrades: upgrades,
    carColors: sanitizeStringRecord(raw.carColors),
    unlockedCosmetics: Array.isArray(raw.unlockedCosmetics)
      ? Array.from(new Set(raw.unlockedCosmetics.filter((x): x is string => typeof x === 'string')))
      : [],
    coins,
    xp: Math.max(0, raw.xp ?? 0),
    stats: {
      totalRaces,
      wins,
      losses: Math.max(0, raw.stats?.losses ?? 0),
      podiums: Math.max(0, raw.stats?.podiums ?? 0),
      bestRaceTime: Math.max(0, raw.stats?.bestRaceTime ?? 0),
      bestLapTime: Math.max(0, raw.stats?.bestLapTime ?? 0),
      topSpeedKmh: Math.max(0, raw.stats?.topSpeedKmh ?? 0),
      trackCoinsTotal,
      totalDistanceMeters: Math.max(0, raw.stats?.totalDistanceMeters ?? 0),
      cleanLaps,
      championshipWins,
      totalStuntScore: Math.max(0, raw.stats?.totalStuntScore ?? 0),
      bestStuntScore: Math.max(0, raw.stats?.bestStuntScore ?? 0),
      longestJumpMeters: Math.max(0, raw.stats?.longestJumpMeters ?? 0),
      totalFlips: Math.max(0, raw.stats?.totalFlips ?? 0),
      loopsCompleted: Math.max(0, raw.stats?.loopsCompleted ?? 0),
      cratesBroken: Math.max(0, raw.stats?.cratesBroken ?? 0),
      boostsUsed: Math.max(0, raw.stats?.boostsUsed ?? 0),
    },
    bestLapTimesByMap: sanitizeNumberRecord(raw.bestLapTimesByMap),
    bestRaceTimesByMap: sanitizeNumberRecord(raw.bestRaceTimesByMap),
    championship: {
      active: Boolean(raw.championship?.active),
      roundIndex: Math.max(0, Math.min(2, raw.championship?.roundIndex ?? 0)),
      pointsByDriver: sanitizeNumberRecord(raw.championship?.pointsByDriver),
      lastStandings: Array.isArray(raw.championship?.lastStandings)
        ? raw.championship!.lastStandings.slice(0, 4)
        : [],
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
      preferredRaceMode,
    },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = progressSaveManager.readRawLocalSave();
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return normalizeSave(parsed);
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  const stamped: SaveData = { ...data, updatedAt: Date.now() };
  try {
    progressSaveManager.writeLocalSave(JSON.stringify(stamped));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
  // Keep lightweight cloud payload (strip imported large custom models/maps if needed)
  try {
    const cloudSafe: SaveData = {
      ...stamped,
      customCars: stamped.customCars.filter((c) => c.customSourceType === 'url').slice(0, 4),
      customMaps: stamped.customMaps.slice(0, 4),
    };
    progressSaveManager.writeCloudSave(JSON.stringify(cloudSafe));
  } catch {
    // Ignore cloud payload limits
  }
}

export function mergeSaveData(local: SaveData, cloud: SaveData): SaveData {
  const preferCloud = cloud.updatedAt > local.updatedAt && cloud.xp >= local.xp;
  const base = preferCloud ? cloud : local;
  const other = preferCloud ? local : cloud;

  const minPos = (a: number, b: number) => {
    if (a > 0 && b > 0) return Math.min(a, b);
    return Math.max(a, b);
  };

  const bestLapTimesByMap: Record<string, number> = { ...local.bestLapTimesByMap };
  for (const [k, v] of Object.entries(cloud.bestLapTimesByMap)) {
    bestLapTimesByMap[k] = minPos(bestLapTimesByMap[k] ?? 0, v);
  }
  const bestRaceTimesByMap: Record<string, number> = { ...local.bestRaceTimesByMap };
  for (const [k, v] of Object.entries(cloud.bestRaceTimesByMap)) {
    bestRaceTimesByMap[k] = minPos(bestRaceTimesByMap[k] ?? 0, v);
  }

  const upgradeMap = new Map<string, number>();
  for (const u of [...other.carUpgrades, ...base.carUpgrades]) {
    upgradeMap.set(u.carId, Math.max(upgradeMap.get(u.carId) ?? 0, u.performanceLevel));
  }

  const achievements = ACHIEVEMENT_DEFS.map((def) => {
    const aL = local.achievements.find((a) => a.id === def.id);
    const aC = cloud.achievements.find((a) => a.id === def.id);
    return {
      id: def.id,
      progress: Math.max(aL?.progress ?? 0, aC?.progress ?? 0),
      unlocked: Boolean(aL?.unlocked || aC?.unlocked),
      rewardClaimed: Boolean(aL?.rewardClaimed || aC?.rewardClaimed),
    };
  });

  return normalizeSave({
    ...base,
    hasConfirmedName: local.hasConfirmedName || cloud.hasConfirmedName,
    unlockedCarIds: Array.from(new Set([...local.unlockedCarIds, ...cloud.unlockedCarIds])),
    unlockedTrackIds: Array.from(
      new Set([...local.unlockedTrackIds, ...cloud.unlockedTrackIds]),
    ),
    unlockedCosmetics: Array.from(
      new Set([...local.unlockedCosmetics, ...cloud.unlockedCosmetics]),
    ),
    carColors: { ...other.carColors, ...base.carColors },
    carUpgrades: Array.from(upgradeMap.entries()).map(([carId, performanceLevel]) => ({
      carId,
      performanceLevel,
    })),
    coins: Math.max(local.coins, cloud.coins),
    xp: Math.max(local.xp, cloud.xp),
    stats: {
      totalRaces: Math.max(local.stats.totalRaces, cloud.stats.totalRaces),
      wins: Math.max(local.stats.wins, cloud.stats.wins),
      losses: Math.max(local.stats.losses, cloud.stats.losses),
      podiums: Math.max(local.stats.podiums, cloud.stats.podiums),
      bestRaceTime: minPos(local.stats.bestRaceTime, cloud.stats.bestRaceTime),
      bestLapTime: minPos(local.stats.bestLapTime, cloud.stats.bestLapTime),
      topSpeedKmh: Math.max(local.stats.topSpeedKmh, cloud.stats.topSpeedKmh),
      trackCoinsTotal: Math.max(local.stats.trackCoinsTotal, cloud.stats.trackCoinsTotal),
      totalDistanceMeters: Math.max(
        local.stats.totalDistanceMeters,
        cloud.stats.totalDistanceMeters,
      ),
      cleanLaps: Math.max(local.stats.cleanLaps, cloud.stats.cleanLaps),
      championshipWins: Math.max(local.stats.championshipWins, cloud.stats.championshipWins),
      totalStuntScore: Math.max(local.stats.totalStuntScore, cloud.stats.totalStuntScore),
      bestStuntScore: Math.max(local.stats.bestStuntScore, cloud.stats.bestStuntScore),
      longestJumpMeters: Math.max(local.stats.longestJumpMeters, cloud.stats.longestJumpMeters),
      totalFlips: Math.max(local.stats.totalFlips, cloud.stats.totalFlips),
      loopsCompleted: Math.max(local.stats.loopsCompleted, cloud.stats.loopsCompleted),
      cratesBroken: Math.max(local.stats.cratesBroken, cloud.stats.cratesBroken),
      boostsUsed: Math.max(local.stats.boostsUsed, cloud.stats.boostsUsed),
    },
    bestLapTimesByMap,
    bestRaceTimesByMap,
    achievements,
  });
}

export function loadMergedCloudSave(currentLocal: SaveData): {
  merged: SaveData;
  syncedFromCloud: boolean;
} {
  const rawCloud = progressSaveManager.readRawCloudSave();
  if (!rawCloud) {
    return { merged: currentLocal, syncedFromCloud: false };
  }
  try {
    const parsedCloud = normalizeSave(JSON.parse(rawCloud) as Partial<SaveData>);
    const merged = mergeSaveData(currentLocal, parsedCloud);
    return { merged, syncedFromCloud: true };
  } catch {
    return { merged: currentLocal, syncedFromCloud: false };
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

export function getTrackUnlockStatus(
  rule: { type: 'free' | 'races' | 'stuntScore' | 'coins'; value: number } | undefined,
  save: SaveData,
  trackId?: string,
  coinCost = 0,
): { unlocked: boolean; reason: string; coinCost: number; canBuy: boolean; purchased: boolean } {
  if (trackId && save.unlockedTrackIds.includes(trackId)) {
    return { unlocked: true, reason: '', coinCost: 0, canBuy: false, purchased: true };
  }
  if (!rule || rule.type === 'free' || rule.value <= 0) {
    return { unlocked: true, reason: '', coinCost: 0, canBuy: false, purchased: false };
  }
  if (rule.type === 'coins') {
    const ok = save.coins >= rule.value;
    const price = coinCost > 0 ? coinCost : rule.value;
    return {
      unlocked: ok,
      reason: ok ? '' : `Reach ${rule.value.toLocaleString()} coins`,
      coinCost: price,
      canBuy: !ok && save.coins >= price,
      purchased: false,
    };
  }
  if (rule.type === 'races') {
    const ok = save.stats.totalRaces >= rule.value;
    return {
      unlocked: ok,
      reason: ok ? '' : `Complete ${rule.value} race${rule.value === 1 ? '' : 's'}`,
      coinCost,
      canBuy: !ok && coinCost > 0 && save.coins >= coinCost,
      purchased: false,
    };
  }
  const ok = save.stats.totalStuntScore >= rule.value;
  return {
    unlocked: ok,
    reason: ok ? '' : `Earn ${rule.value.toLocaleString()} stunt pts`,
    coinCost,
    canBuy: !ok && coinCost > 0 && save.coins >= coinCost,
    purchased: false,
  };
}

