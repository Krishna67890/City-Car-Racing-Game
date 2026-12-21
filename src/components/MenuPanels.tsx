import React from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Gamepad2,
  HelpCircle,
  Lock,
  Play,
  Plus,
  Settings,
  Trophy,
  User,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ControlScheme,
  DRIVER_NAMES,
  getAllCars,
  getCarSpec,
  getEnginePowerHp,
} from '../data/carCatalog';
import {
  ACHIEVEMENT_DEFS,
  formatRaceTime,
  getPerformanceLevel,
  getWinPercentage,
  levelFromXp,
  levelProgress01,
  QUALITY_NAMES,
  SaveData,
  UPGRADE_STAGE_LABELS,
} from '../data/saveManager';
import { PlatformSnapshot } from '../platform/types';

export type ScreenMode =
  | 'welcome'
  | 'garage'
  | 'tracks'
  | 'multiplayer'
  | 'collection'
  | 'profile'
  | 'achievements'
  | 'leaderboards'
  | 'shop'
  | 'settings'
  | 'howToPlay'
  | 'about'
  | 'race';

interface StatBarProps {
  label: string;
  value: number;
  bonus?: number;
}

export const StatBar: React.FC<StatBarProps> = ({ label, value, bonus = 0 }) => {
  const total = Math.min(100, value + bonus);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between text-[10px] font-semibold tracking-wide text-slate-300">
        <span>{label}</span>
        <span className="tabular-nums text-white">
          {value}
          {bonus > 0 ? <span className="text-orange-400"> +{bonus}</span> : null}
        </span>
      </div>
      <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-red-600 to-red-400 transition-all duration-300"
          style={{ width: `${total}%` }}
        />
      </div>
    </div>
  );
};

interface WelcomeDriverScreenProps {
  driverMode: 'preset' | 'custom';
  selectedDriverIndex: number;
  customName: string;
  onSelectDriver: (idx: number) => void;
  onChangeCustomName: (name: string) => void;
  onUseCustomName: () => void;
  onEnterGarage: () => void;
}

export const WelcomeDriverScreen: React.FC<WelcomeDriverScreenProps> = ({
  driverMode,
  selectedDriverIndex,
  customName,
  onSelectDriver,
  onChangeCustomName,
  onUseCustomName,
  onEnterGarage,
}) => {
  const activeName =
    driverMode === 'custom' && customName.trim()
      ? customName.trim()
      : DRIVER_NAMES[selectedDriverIndex];

  return (
    <div className="racing-scroll absolute inset-0 z-30 flex items-center justify-center bg-[#050608]/80 p-2 sm:p-3 pt-11 sm:pt-3">
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#0A0C10]/96 p-3 sm:p-4 shadow-2xl max-h-[84dvh] racing-scroll">
        <p className="text-[10px] font-bold tracking-wider text-red-500 uppercase">
          City Car Racing · Ultimate Drive
        </p>
        <h1 className="font-display mt-0.5 text-base sm:text-xl font-bold tracking-tight text-white">
          Choose Driver
        </h1>
        <p className="mt-1 text-[11px] text-slate-400 leading-snug">
          Select a driver preset or type your own name. Change anytime in Garage.
        </p>

        <div className="mt-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {DRIVER_NAMES.map((driver, idx) => {
              const active = driverMode === 'preset' && selectedDriverIndex === idx;
              return (
                <button
                  key={driver}
                  type="button"
                  onClick={() => onSelectDriver(idx)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-red-500 bg-red-600/20 text-white'
                      : 'border-white/10 bg-[#12151C] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span className="truncate">{driver}</span>
                  {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-red-500" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2.5">
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="welcome-driver-name"
              className="text-[10px] font-semibold text-slate-300"
            >
              Personal Name
            </label>
            {customName.trim() && (
              <button
                type="button"
                onClick={onUseCustomName}
                className={`text-[10px] font-bold cursor-pointer ${
                  driverMode === 'custom' ? 'text-red-500' : 'text-slate-400 hover:text-white'
                }`}
              >
                {driverMode === 'custom' ? 'Active' : 'Use Custom'}
              </button>
            )}
          </div>
          <input
            id="welcome-driver-name"
            type="text"
            maxLength={24}
            value={customName}
            onChange={(e) => onChangeCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onEnterGarage();
            }}
            placeholder="Enter your name..."
            className="w-full rounded-lg border border-white/15 bg-[#07080B] px-3 py-1.5 text-xs font-semibold text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          <div className="text-[10px] text-slate-400 truncate">
            Driver: <span className="font-bold text-white">{activeName}</span>
          </div>
          <button
            type="button"
            onClick={onEnterGarage}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold tracking-wide text-white shadow-lg transition-colors hover:bg-red-500 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Enter Garage
          </button>
        </div>
      </div>
    </div>
  );
};

interface CollectionModalProps {
  save: SaveData;
  inspectedIndex: number;
  trialCarIds: string[];
  adsAvailable: boolean;
  onInspect: (idx: number) => void;
  onSelectCar: (idx: number) => void;
  onPurchaseCar: (carId: string, cost: number, idx: number) => void;
  onRewardTrialCar: (carId: string, idx: number) => void;
  onOpenImportCar: () => void;
  onClose: () => void;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  save,
  inspectedIndex,
  trialCarIds,
  adsAvailable,
  onInspect,
  onSelectCar,
  onPurchaseCar,
  onRewardTrialCar,
  onOpenImportCar,
  onClose,
}) => {
  const allCars = getAllCars(save.customCars);
  const car = getCarSpec(inspectedIndex, save.customCars);
  const owned = save.unlockedCarIds.includes(car.id) || Boolean(car.isCustomImport);
  const isTrialActive = trialCarIds.includes(car.id);
  const unlocked = owned || isTrialActive;
  const canAfford = save.coins >= car.unlockCost;
  const perf = getPerformanceLevel(save, car.id);
  const powerHp = getEnginePowerHp(car, perf);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-start px-2 sm:px-3 pt-11 sm:pt-12 pb-2">
      <div className="racing-scroll pointer-events-auto w-full max-w-[330px] sm:max-w-[375px] rounded-xl border border-white/10 bg-[#0A0C10]/94 p-3 shadow-2xl max-h-[82dvh]">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-red-500">
              Showroom · {save.unlockedCarIds.length}/{allCars.length} Owned
            </p>
            <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
              {car.displayName} · {car.classLetter} · {powerHp} HP
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenImportCar}
              className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-600/15 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-600/25 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Import
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>

        <p className="mb-3 text-xs text-slate-400">{car.tagline}</p>

        <div className="mb-4 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
          {allCars.map((item, idx) => {
            const isUnlocked =
              save.unlockedCarIds.includes(item.id) || Boolean(item.isCustomImport);
            const active = idx === inspectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onInspect(idx)}
                className={`flex flex-col items-center rounded-lg border px-1.5 py-2 text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? 'border-red-500 bg-red-600/20 text-white'
                    : 'border-white/10 bg-[#12151C] text-slate-400 hover:border-white/25'
                }`}
              >
                <span
                  className="mb-1 h-2.5 w-7 rounded-sm border border-white/15"
                  style={{ backgroundColor: item.primaryColor }}
                />
                <span className="truncate w-full text-center">{item.displayName}</span>
                {!isUnlocked && <Lock className="mt-0.5 h-3 w-3 text-slate-500" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-[#12151C] p-3">
          <StatBar label="Top Speed" value={car.speed} bonus={perf * 2} />
          <StatBar label="Acceleration" value={car.acceleration} bonus={perf * 2} />
          <StatBar label="Handling" value={car.handling} bonus={perf} />
          <StatBar label="Braking" value={car.braking} bonus={perf} />
          <p className="pt-1 text-[11px] font-semibold text-red-400">
            {UPGRADE_STAGE_LABELS[perf]}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
          <span className="flex items-center gap-1.5 font-bold text-amber-400 tabular-nums">
            <Coins className="h-4 w-4" /> {save.coins} Coins
          </span>
          <span className="font-semibold text-slate-400">
            {owned
              ? 'Owned · Ready in Garage'
              : isTrialActive
                ? 'Session Trial Active'
                : `Earn ${car.unlockCost} Coins in Races`}
          </span>
        </div>

        <div className="mt-4 space-y-2">
          {unlocked ? (
            <button
              type="button"
              onClick={() => {
                onSelectCar(inspectedIndex);
                onClose();
              }}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-extrabold tracking-wider text-white uppercase transition-colors hover:bg-red-500 cursor-pointer"
            >
              {save.selectedCarIndex === inspectedIndex
                ? 'Currently Active'
                : isTrialActive && !owned
                  ? 'Drive Trial Car'
                  : 'Select This Car'}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onPurchaseCar(car.id, car.unlockCost, inspectedIndex)}
                className={`w-full rounded-xl py-3 text-xs font-extrabold tracking-wider uppercase transition ${
                  canAfford
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {canAfford ? `Unlock for ${car.unlockCost} Coins` : `Need ${car.unlockCost} Coins`}
              </button>
              {adsAvailable && (
                <button
                  type="button"
                  onClick={() => onRewardTrialCar(car.id, inspectedIndex)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-extrabold tracking-wider text-amber-300 uppercase hover:bg-amber-500/25 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Watch Ad · Try This Car Free
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface ProfileModalProps {
  save: SaveData;
  sdk: PlatformSnapshot;
  onPromptCrazyLogin: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  save,
  sdk,
  onPromptCrazyLogin,
  onClose,
}) => {
  const lvl = levelFromXp(save.xp);
  const progress = levelProgress01(save.xp);
  const winRate = getWinPercentage(save.stats);
  const distKm = (save.stats.totalDistanceMeters / 1000).toFixed(2);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050608]/88 p-2 sm:p-3">
      <div className="racing-scroll w-full max-w-lg rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {sdk.user?.profilePictureUrl ? (
              <img
                src={sdk.user.profilePictureUrl}
                alt={sdk.user.username}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-lg border border-red-600/40 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/30 bg-red-600/15 text-red-500">
                <User className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">{save.playerName}</h2>
              <p className="text-[10px] font-semibold text-slate-400">
                Lv.{lvl} · {save.xp} XP
                {sdk.user ? ` · ${sdk.user.username}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {sdk.userAccountAvailable && !sdk.user && (
              <button
                type="button"
                onClick={onPromptCrazyLogin}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
              >
                Sign in (CrazyGames)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#151821] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
            >
              Back to Garage
            </button>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-xl border border-white/10 bg-[#12151C] px-3.5 py-2 text-[11px] text-slate-300">
          <span>
            Save Sync:{' '}
            <strong className="text-white">
              {sdk.dataModuleAvailable
                ? 'Cloud + Local'
                : sdk.platform === 'android'
                  ? 'Android Device Storage'
                  : sdk.platform === 'gamedistribution'
                    ? 'GameDistribution Local Slot'
                    : sdk.platform === 'gamemonetize'
                      ? 'GameMonetize Local Slot'
                      : 'Local Browser Storage'}
            </strong>
          </span>
          <span className="text-slate-400">
            {sdk.user
              ? 'Synced Account'
              : sdk.platform === 'crazygames'
                ? 'Guest Mode (Optional Sign-In)'
                : sdk.platformLabel}
          </span>
        </div>

        <div className="mb-4">
          <div className="mb-1 flex justify-between text-xs font-semibold text-slate-400">
            <span>Level {lvl} Progress</span>
            <span className="tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-red-600 to-red-400"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-3">
          {[
            { label: 'Total Races', val: String(save.stats.totalRaces) },
            { label: 'Wins / Losses', val: `${save.stats.wins} / ${save.stats.losses}` },
            { label: 'Win Rate', val: `${winRate.toFixed(0)}%` },
            {
              label: 'Best Race Time',
              val: save.stats.bestRaceTime > 0 ? formatRaceTime(save.stats.bestRaceTime) : '--:--',
            },
            {
              label: 'Best Lap Time',
              val: save.stats.bestLapTime > 0 ? formatRaceTime(save.stats.bestLapTime) : '--:--',
            },
            {
              label: 'Top Speed',
              val: `${Math.round(save.stats.topSpeedKmh)} km/h`,
            },
            { label: 'Distance', val: `${distKm} km` },
            { label: 'Coins', val: String(save.coins) },
            { label: 'Stunt Score', val: String(save.stats.totalStuntScore) },
            { label: 'Longest Jump', val: `${save.stats.longestJumpMeters} m` },
            { label: '360° Loops', val: String(save.stats.loopsCompleted) },
            { label: 'Flips / Rolls', val: String(save.stats.totalFlips) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-white/10 bg-[#12151C] p-2"
            >
              <p className="text-[10px] font-semibold text-slate-400">{stat.label}</p>
              <p className="mt-0.5 text-xs font-extrabold text-white tabular-nums">
                {stat.val}
              </p>
            </div>
          ))}
        </div>

        <p className="mb-2 text-xs font-semibold text-slate-400">Recent Races</p>
        {save.recentRaces.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#12151C] p-4 text-center text-xs text-slate-400">
            No races recorded yet. Complete races and collect track coins to earn Coins &amp; XP.
          </div>
        ) : (
          <div className="racing-scroll max-h-44 space-y-2 pr-1">
            {save.recentRaces.slice(0, 6).map((r) => (
              <div
                key={r.raceId}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#12151C] px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <span
                    className={`font-extrabold tabular-nums ${
                      r.position === 1 ? 'text-red-500' : 'text-slate-300'
                    }`}
                  >
                    #{r.position}/{r.totalRacers || 4}
                  </span>
                  <span className="font-bold text-white truncate">{r.carName}</span>
                  <span className="hidden sm:inline text-slate-400 truncate">· {r.mapName}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums shrink-0">
                  <span className="text-slate-300">{formatRaceTime(r.raceTime)}</span>
                  <span className="font-bold text-emerald-400">+{r.coinsAwarded}c</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface AchievementsModalProps {
  save: SaveData;
  onClaim: (id: string) => void;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  save,
  onClaim,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050608]/88 p-2 sm:p-3">
      <div className="racing-scroll w-full max-w-lg rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-red-500" />
            <div>
              <h2 className="font-display text-base font-bold text-white">Achievements</h2>
              <p className="text-[10px] text-slate-400">
                {save.achievements.filter((a) => a.unlocked).length} / {ACHIEVEMENT_DEFS.length} Unlocked
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
          >
            Back
          </button>
        </div>

        <div className="space-y-2">
          {ACHIEVEMENT_DEFS.map((def) => {
            const prog = save.achievements.find((a) => a.id === def.id);
            const val = prog?.progress ?? 0;
            const unlocked = Boolean(prog?.unlocked);
            const claimed = Boolean(prog?.rewardClaimed);
            const pct = Math.min(100, Math.round((val / def.target) * 100));

            return (
              <div
                key={def.id}
                className="rounded-lg border border-white/10 bg-[#12151C] p-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Trophy
                        className={`h-4 w-4 ${
                          unlocked ? 'text-red-500' : 'text-slate-600'
                        }`}
                      />
                      <h3 className="text-sm font-bold text-white">{def.title}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{def.description}</p>
                  </div>
                  {unlocked && !claimed ? (
                    <button
                      type="button"
                      onClick={() => onClaim(def.id)}
                      className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Claim +{def.rewardCoins}c
                    </button>
                  ) : claimed ? (
                    <span className="shrink-0 text-xs font-bold text-emerald-400">
                      Claimed
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs font-bold text-slate-400 tabular-nums">
                      {Math.min(val, def.target)} / {def.target}
                    </span>
                  )}
                </div>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${unlocked ? 'bg-red-500' : 'bg-white/40'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  save: SaveData;
  onUpdateSettings: (patch: Partial<SaveData['settings']>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onUpdateSettings,
  onClose,
}) => {
  const s = save.settings;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#050608]/88 p-2 sm:p-3">
      <div className="racing-scroll w-full max-w-sm rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-red-500" />
            <h2 className="font-display text-base font-bold text-white">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
          >
            Save
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300">
              <Gamepad2 className="h-3.5 w-3.5 text-red-500" /> Driving Controls (Mobile + PC)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', label: 'Auto Detect' },
                  { id: 'touch', label: 'Mobile Touch' },
                  { id: 'keyboard', label: 'PC Keyboard' },
                ] as Array<{ id: ControlScheme; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ controlScheme: opt.id })}
                  className={`rounded-lg border py-2 text-[11px] font-bold cursor-pointer ${
                    s.controlScheme === opt.id
                      ? 'border-red-500 bg-red-600/20 text-white'
                      : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-red-500" /> Music Volume
              </span>
              <span className="tabular-nums">{Math.round(s.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.musicVolume}
              onChange={(e) => onUpdateSettings({ musicVolume: parseFloat(e.target.value) })}
              className="w-full accent-red-600"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-red-500" /> Sound Effects
              </span>
              <span className="tabular-nums">{Math.round(s.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.sfxVolume}
              onChange={(e) => onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })}
              className="w-full accent-red-600"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
              <span>Camera Sensitivity</span>
              <span className="tabular-nums">{s.cameraSensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={s.cameraSensitivity}
              onChange={(e) =>
                onUpdateSettings({ cameraSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-red-600"
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold text-slate-300">Graphics Quality</p>
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_NAMES.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onUpdateSettings({ qualityLevel: idx })}
                  className={`rounded-lg border py-2 text-xs font-bold cursor-pointer ${
                    s.qualityLevel === idx
                      ? 'border-red-500 bg-red-600/20 text-white'
                      : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#12151C] px-3.5 py-2.5 text-xs font-semibold text-slate-200 cursor-pointer">
            <span>Controller Vibration / Haptics</span>
            <input
              type="checkbox"
              checked={s.vibrationEnabled}
              onChange={(e) => onUpdateSettings({ vibrationEnabled: e.target.checked })}
              className="h-4 w-4 accent-red-600"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050608]/88 p-2 sm:p-3">
    <div className="racing-scroll w-full max-w-sm rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-red-500" />
          <h2 className="font-display text-base font-bold text-white">Controls</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
        >
          Back
        </button>
      </div>
      <div className="space-y-1.5 text-[11px] text-slate-300">
        <div className="flex justify-between rounded-lg border border-white/5 bg-[#12151C] px-3 py-2">
          <span className="font-bold text-white">Accelerate</span>
          <span className="font-mono text-red-400">W / Up · Mobile Gas Pad</span>
        </div>
        <div className="flex justify-between rounded-lg border border-white/5 bg-[#12151C] px-3 py-2">
          <span className="font-bold text-white">Brake / Reverse</span>
          <span className="font-mono text-red-400">S / Down · Mobile Brake</span>
        </div>
        <div className="flex justify-between rounded-lg border border-white/5 bg-[#12151C] px-3 py-2">
          <span className="font-bold text-white">Steer Left / Right</span>
          <span className="font-mono text-red-400">A / D · Mobile Left/Right</span>
        </div>
        <div className="flex justify-between rounded-lg border border-white/5 bg-[#12151C] px-3 py-2">
          <span className="font-bold text-white">Nitrous Boost</span>
          <span className="font-mono text-sky-300">Shift / N · Mobile Nitro</span>
        </div>
        <div className="flex justify-between rounded-lg border border-white/5 bg-[#12151C] px-3 py-2">
          <span className="font-bold text-white">Handbrake / Drift</span>
          <span className="font-mono text-red-400">Space · Mobile Drift</span>
        </div>
        <p className="pt-2 text-slate-400">
          Start with 0 Coins and collect spinning gold Coins directly on the circuit (+25c each) plus race win bonuses. You can import extra 3D cars (.glb/.fbx) and external maps (.json/.geojson/.gpx) from the Garage or Peer Room!
        </p>
      </div>
    </div>
  </div>
);
