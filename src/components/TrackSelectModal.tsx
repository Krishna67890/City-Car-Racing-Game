import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Coins,
  Flag,
  ListChecks,
  Lock,
  Map as MapIcon,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Shuffle,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  BUILT_IN_MAPS,
  CustomMapSpec,
  ENVIRONMENT_LIST,
  getBuiltInMap,
  MapSpec,
  TrackEnvironment,
} from '../data/carCatalog';
import { formatRaceTime, getTrackUnlockStatus, SaveData } from '../data/saveManager';

interface TrackSelectModalProps {
  save: SaveData;
  onSelectTrack: (map: MapSpec | CustomMapSpec) => void;
  onStartTrack?: (map: MapSpec | CustomMapSpec) => void;
  onPurchaseTrack?: (trackId: string, coinCost: number, trackName: string) => void;
  onOpenImportMap: () => void;
  onClose: () => void;
}

type QuickFilter = 'all' | 'classic' | 'new' | 'stunts' | 'loops' | 'playlist';

const PLAYLIST_STORAGE_KEY = 'ccr_track_playlist_v1';
const MAX_PLAYLIST_TRACKS = 30;

function loadSavedPlaylist(): string[] {
  try {
    const raw = window.localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (!raw) return BUILT_IN_MAPS.slice(0, MAX_PLAYLIST_TRACKS).map((m) => m.id);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(BUILT_IN_MAPS.map((m) => m.id));
    return parsed
      .filter((id): id is string => typeof id === 'string' && validIds.has(id))
      .slice(0, MAX_PLAYLIST_TRACKS);
  } catch {
    return BUILT_IN_MAPS.slice(0, MAX_PLAYLIST_TRACKS).map((m) => m.id);
  }
}

function savePlaylist(ids: string[]): void {
  try {
    window.localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_PLAYLIST_TRACKS)));
  } catch {
    // Ignore storage quota errors
  }
}

function computeTrackLengthKm(points: Array<[number, number]>): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return (total * 1.06) / 1000;
}

function buildTrackSvgPath(points: Array<[number, number]>): string {
  if (points.length < 2) return '';
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const span = Math.max(maxX - minX, maxZ - minZ, 1);
  const cx = (minX + maxX) * 0.5;
  const cy = (minZ + maxZ) * 0.5;
  return (
    points
      .map(([x, z], idx) => {
        const nx = 50 + ((x - cx) / span) * 76;
        const ny = 28 + ((z - cy) / span) * 44;
        return `${idx === 0 ? 'M' : 'L'} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

const DIFFICULTY_BADGE_CLASS: Record<string, string> = {
  Easy: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Medium: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  Hard: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  Extreme: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  Pro: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  Championship: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/30',
  Custom: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
};

export const TrackSelectModal: React.FC<TrackSelectModalProps> = ({
  save,
  onSelectTrack,
  onStartTrack,
  onPurchaseTrack,
  onOpenImportMap,
  onClose,
}) => {
  // Default to 'all' so players can immediately browse & pick from all 30/60 tracks
  const [activeEnv, setActiveEnv] = useState<TrackEnvironment | 'custom' | 'all'>('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [playlistIds, setPlaylistIds] = useState<string[]>(() => loadSavedPlaylist());
  const [playlistNotice, setPlaylistNotice] = useState<string | null>(null);
  const [focusedTrackId, setFocusedTrackId] = useState<string | null>(null);

  useEffect(() => {
    if (!playlistNotice) return;
    const t = window.setTimeout(() => setPlaylistNotice(null), 2200);
    return () => window.clearTimeout(t);
  }, [playlistNotice]);

  const trackIndexById = useMemo(() => {
    const map = new Map<string, number>();
    BUILT_IN_MAPS.forEach((m, idx) => map.set(m.id, idx + 1));
    return map;
  }, []);

  const expansionEnvIds = useMemo(
    () => new Set(ENVIRONMENT_LIST.filter((e) => e.isExpansion).map((e) => e.id)),
    [],
  );

  const classicCount = useMemo(
    () => BUILT_IN_MAPS.filter((m) => !expansionEnvIds.has(m.environment)).length,
    [expansionEnvIds],
  );
  const newCount = useMemo(
    () => BUILT_IN_MAPS.filter((m) => expansionEnvIds.has(m.environment)).length,
    [expansionEnvIds],
  );

  const playlistSet = useMemo(() => new Set(playlistIds), [playlistIds]);

  const visibleEnvs = useMemo(() => {
    if (quickFilter === 'new') return ENVIRONMENT_LIST.filter((e) => e.isExpansion);
    if (quickFilter === 'classic') return ENVIRONMENT_LIST.filter((e) => !e.isExpansion);
    if (quickFilter === 'playlist') {
      const envSet = new Set<TrackEnvironment>();
      for (const m of BUILT_IN_MAPS) {
        if (playlistSet.has(m.id)) envSet.add(m.environment);
      }
      return ENVIRONMENT_LIST.filter((e) => envSet.has(e.id));
    }
    if (quickFilter === 'stunts' || quickFilter === 'loops') {
      const envSet = new Set<TrackEnvironment>();
      for (const m of BUILT_IN_MAPS) {
        const f = m.features;
        if (quickFilter === 'loops' && (f?.loops ?? 0) > 0) envSet.add(m.environment);
        if (
          quickFilter === 'stunts' &&
          ((f?.ramps ?? 0) > 0 || (f?.doubleRamps ?? 0) > 0 || (f?.loops ?? 0) > 0)
        ) {
          envSet.add(m.environment);
        }
      }
      return ENVIRONMENT_LIST.filter((e) => envSet.has(e.id));
    }
    return ENVIRONMENT_LIST;
  }, [quickFilter, playlistSet]);

  const visibleTracks = useMemo<Array<MapSpec | CustomMapSpec>>(() => {
    const q = searchQuery.trim().toLowerCase();

    if (activeEnv === 'custom') {
      if (!q) return save.customMaps;
      return save.customMaps.filter(
        (m) => m.name.toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q),
      );
    }

    let pool: MapSpec[] =
      activeEnv === 'all'
        ? BUILT_IN_MAPS
        : BUILT_IN_MAPS.filter((m) => m.environment === activeEnv);

    if (quickFilter === 'new') {
      pool = pool.filter((m) => expansionEnvIds.has(m.environment));
    } else if (quickFilter === 'classic') {
      pool = pool.filter((m) => !expansionEnvIds.has(m.environment));
    } else if (quickFilter === 'playlist') {
      pool = pool.filter((m) => playlistSet.has(m.id));
    } else if (quickFilter === 'loops') {
      pool = pool.filter((m) => (m.features?.loops ?? 0) > 0);
    } else if (quickFilter === 'stunts') {
      pool = pool.filter(
        (m) =>
          (m.features?.ramps ?? 0) > 0 ||
          (m.features?.doubleRamps ?? 0) > 0 ||
          (m.features?.loops ?? 0) > 0,
      );
    }

    if (q) {
      pool = pool.filter((m) => {
        const num = String(trackIndexById.get(m.id) ?? '').padStart(2, '0');
        const envName = ENVIRONMENT_LIST.find((e) => e.id === m.environment)?.name ?? '';
        return (
          m.name.toLowerCase().includes(q) ||
          m.subtitle.toLowerCase().includes(q) ||
          m.difficulty.toLowerCase().includes(q) ||
          envName.toLowerCase().includes(q) ||
          `#${num}`.includes(q) ||
          num === q
        );
      });
    }

    return pool;
  }, [activeEnv, quickFilter, searchQuery, save.customMaps, expansionEnvIds, playlistSet, trackIndexById]);

  const selectedTrackObj = useMemo<MapSpec | CustomMapSpec>(() => {
    const focusId = focusedTrackId ?? save.settings.preferredMapId;
    const custom = save.customMaps.find((m) => m.id === focusId);
    if (custom) return custom;
    return getBuiltInMap(focusId);
  }, [focusedTrackId, save.customMaps, save.settings.preferredMapId]);

  const selectedUnlock = useMemo(() => {
    if (!('unlockRule' in selectedTrackObj)) {
      return { unlocked: true, reason: '', coinCost: 0, canBuy: false, purchased: false };
    }
    return getTrackUnlockStatus(
      selectedTrackObj.unlockRule,
      save,
      selectedTrackObj.id,
      selectedTrackObj.coinCost ?? 0,
    );
  }, [selectedTrackObj, save]);

  const activeEnvMeta = ENVIRONMENT_LIST.find((e) => e.id === activeEnv);

  const handleQuickFilter = (filter: QuickFilter) => {
    setQuickFilter(filter);
    setActiveEnv('all');
  };

  const toggleTrackInPlaylist = (trackId: string) => {
    setPlaylistIds((prev) => {
      if (prev.includes(trackId)) {
        const next = prev.filter((id) => id !== trackId);
        savePlaylist(next);
        return next;
      }
      if (prev.length >= MAX_PLAYLIST_TRACKS) {
        setPlaylistNotice(`List is full (${MAX_PLAYLIST_TRACKS}/${MAX_PLAYLIST_TRACKS}). Remove one first.`);
        return prev;
      }
      const next = [...prev, trackId];
      savePlaylist(next);
      return next;
    });
  };

  const fillPlaylistPreset = (mode: 'classic' | 'new' | 'clear') => {
    if (mode === 'clear') {
      setPlaylistIds([]);
      savePlaylist([]);
      setPlaylistNotice('Cleared 30-track selection');
      return;
    }
    const next = BUILT_IN_MAPS.filter((m) =>
      mode === 'classic' ? !expansionEnvIds.has(m.environment) : expansionEnvIds.has(m.environment),
    )
      .slice(0, MAX_PLAYLIST_TRACKS)
      .map((m) => m.id);
    setPlaylistIds(next);
    savePlaylist(next);
    setQuickFilter('playlist');
    setActiveEnv('all');
    setPlaylistNotice(
      mode === 'classic' ? 'Selected Classic 30 Tracks' : 'Selected New Stunt 30 Tracks',
    );
  };

  const handlePlayRandomFromSelection = () => {
    const candidates = (
      quickFilter === 'playlist' && playlistIds.length > 0
        ? BUILT_IN_MAPS.filter((m) => playlistSet.has(m.id))
        : visibleTracks.filter((t): t is MapSpec => 'environment' in t && 'difficulty' in t)
    ).filter((m) => getTrackUnlockStatus(m.unlockRule, save, m.id, m.coinCost ?? 0).unlocked);

    if (candidates.length === 0) {
      setPlaylistNotice('No unlocked tracks in this selection');
      return;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setFocusedTrackId(null);
    onSelectTrack(pick);
    if (onStartTrack) {
      onStartTrack(pick);
    }
  };

  const handleQuickJumpChange = (trackId: string) => {
    const found = BUILT_IN_MAPS.find((m) => m.id === trackId);
    if (!found) return;
    const unlock = getTrackUnlockStatus(found.unlockRule, save, found.id, found.coinCost ?? 0);
    if (!unlock.unlocked) {
      setFocusedTrackId(found.id);
      setPlaylistNotice(
        unlock.coinCost > 0
          ? `Locked: ${unlock.reason} or Buy for ${unlock.coinCost.toLocaleString()}c`
          : `Locked: ${unlock.reason}`,
      );
      return;
    }
    setFocusedTrackId(null);
    onSelectTrack(found);
    setActiveEnv('all');
    setQuickFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/90 p-2 sm:p-3">
      <div className="flex w-full max-w-5xl max-h-[92dvh] flex-col rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <MapIcon className="h-4 w-4 text-red-500 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                Select Track · {BUILT_IN_MAPS.length} Circuits ({classicCount} Classic + {newCount} New)
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                All 60 tracks feature Zig-Zag Lines, Ramps, 360° Loops, Boost Pads &amp; Obstacles
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center gap-1 rounded-lg border border-yellow-500/35 bg-yellow-500/10 px-2 py-1 text-[10px] font-bold text-yellow-300 tabular-nums"
              title="Available Coins to unlock or buy tracks"
            >
              <Coins className="h-3 w-3" />
              {save.coins.toLocaleString()}c
            </div>
            <div className="hidden md:flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-300 tabular-nums">
              <Sparkles className="h-3 w-3" />
              {save.stats.totalStuntScore.toLocaleString()} Stunt Pts
            </div>
            <button
              type="button"
              onClick={onOpenImportMap}
              className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-600/15 px-2 py-1 text-[10px] font-bold text-red-300 hover:bg-red-600/25 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Import
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Track Selector"
              className="rounded-lg border border-white/15 bg-[#151821] p-1 text-slate-200 hover:border-red-500 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Primary Pack Tabs (All 60 / Classic 30 / New 30 / Stunts / Loops / My 30 List) */}
        <div className="mt-2 flex shrink-0 items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 max-w-full">
            {(
              [
                { id: 'all', label: `All (${BUILT_IN_MAPS.length})` },
                { id: 'classic', label: `Classic ${classicCount}` },
                { id: 'new', label: `New ${newCount}` },
                { id: 'stunts', label: 'Stunts' },
                { id: 'loops', label: '360° Loops' },
                { id: 'playlist', label: `My List (${playlistIds.length}/${MAX_PLAYLIST_TRACKS})` },
              ] as Array<{ id: QuickFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleQuickFilter(f.id)}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  quickFilter === f.id
                    ? f.id === 'playlist'
                      ? 'border-emerald-400/70 bg-emerald-600/30 text-emerald-100'
                      : 'border-cyan-400/70 bg-cyan-600/25 text-cyan-100'
                    : 'border-white/10 bg-[#12151C] text-slate-300 hover:text-white'
                }`}
              >
                {f.id === 'playlist' && <ListChecks className="h-3 w-3" />}
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePlayRandomFromSelection}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
          >
            <Shuffle className="h-3 w-3" />
            Random Race
          </button>
        </div>

        {/* Search + Quick Jump Track Dropdown + 30-Track Selection Controls */}
        <div className="mt-2 grid shrink-0 gap-1.5 grid-cols-1 sm:grid-cols-[1fr_210px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search track name, environment, difficulty or #01–#60..."
              className="w-full rounded-lg border border-white/10 bg-[#12151C] pl-8 pr-7 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Quick jump to track"
            value={save.settings.preferredMapId}
            onChange={(e) => handleQuickJumpChange(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#12151C] px-2.5 py-1.5 text-[11px] font-semibold text-white focus:border-red-500 focus:outline-none cursor-pointer"
          >
            {BUILT_IN_MAPS.map((m, idx) => {
              const unlock = getTrackUnlockStatus(m.unlockRule, save, m.id, m.coinCost ?? 0);
              return (
                <option key={m.id} value={m.id} className="bg-[#0A0C10] text-white">
                  #{String(idx + 1).padStart(2, '0')} {m.name}{' '}
                  {unlock.unlocked
                    ? ''
                    : unlock.coinCost > 0
                      ? `(${unlock.coinCost.toLocaleString()}c)`
                      : '(Locked)'}
                </option>
              );
            })}
          </select>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fillPlaylistPreset('classic')}
              className="rounded-lg border border-white/10 bg-[#12151C] px-2 py-1.5 text-[10px] font-bold text-slate-200 hover:border-emerald-500/50 cursor-pointer whitespace-nowrap"
              title="Select all 30 Classic tracks into My List"
            >
              Pick Classic 30
            </button>
            <button
              type="button"
              onClick={() => fillPlaylistPreset('new')}
              className="rounded-lg border border-white/10 bg-[#12151C] px-2 py-1.5 text-[10px] font-bold text-slate-200 hover:border-cyan-500/50 cursor-pointer whitespace-nowrap"
              title="Select all 30 New Stunt tracks into My List"
            >
              Pick New 30
            </button>
            {quickFilter === 'playlist' && playlistIds.length > 0 && (
              <button
                type="button"
                onClick={() => fillPlaylistPreset('clear')}
                className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-900/40 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Environment Filter Chips */}
        <div className="mt-1.5 flex shrink-0 gap-1 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveEnv('all')}
            className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
              activeEnv === 'all'
                ? 'border-red-500 bg-red-600 text-white'
                : 'border-white/10 bg-[#12151C] text-slate-300 hover:border-white/25'
            }`}
          >
            All Envs ({visibleEnvs.length})
          </button>
          {visibleEnvs.map((env) => {
            const active = activeEnv === env.id;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => setActiveEnv(env.id)}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap cursor-pointer transition ${
                  active
                    ? 'border-red-500 bg-red-600 text-white'
                    : 'border-white/10 bg-[#12151C] text-slate-300 hover:border-white/25'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: env.accentHex }}
                />
                {env.shortName}
              </button>
            );
          })}
          {save.customMaps.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveEnv('custom')}
              className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                activeEnv === 'custom'
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-white/10 bg-[#12151C] text-emerald-300 hover:border-emerald-500/40'
              }`}
            >
              Custom ({save.customMaps.length})
            </button>
          )}
        </div>

        {/* Status Line */}
        <div className="mt-0.5 flex shrink-0 items-center justify-between gap-2 text-[10px] text-slate-400">
          <span className="font-semibold text-slate-200 truncate">
            {playlistNotice ? (
              <span className="text-emerald-300">{playlistNotice}</span>
            ) : activeEnv === 'all' ? (
              `Showing ${visibleTracks.length} track${visibleTracks.length === 1 ? '' : 's'} — click any card to select or + to add to My 30 List`
            ) : activeEnv === 'custom' ? (
              'Imported Custom Circuits'
            ) : (
              activeEnvMeta?.name
            )}
          </span>
          {activeEnvMeta && (
            <span className="uppercase tracking-wide shrink-0">
              Weather: {activeEnvMeta.defaultWeather}
            </span>
          )}
        </div>

        {/* Track Cards Grid */}
        <div className="racing-scroll mt-2 grid flex-1 gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 content-start pr-0.5">
          {visibleTracks.length === 0 ? (
            <div className="col-span-full rounded-xl border border-white/10 bg-[#12151C] p-6 text-center text-xs text-slate-400">
              {quickFilter === 'playlist'
                ? 'Your 30-track list is empty. Click "Pick Classic 30", "Pick New 30", or tap + on any track card.'
                : 'No tracks match your filter. Try clearing the search box or switching to All.'}
            </div>
          ) : (
            visibleTracks.map((track) => {
              const selected = save.settings.preferredMapId === track.id;
              const bestLap = save.bestLapTimesByMap[track.id] ?? 0;
              const isBuiltIn = 'difficulty' in track;
              const trackNum = isBuiltIn ? trackIndexById.get(track.id) ?? 0 : 0;
              const difficulty = isBuiltIn ? track.difficulty : 'Custom';
              const laps = track.defaultLaps ?? 3;
              const subtitle = isBuiltIn ? track.subtitle : track.description || 'Imported circuit';
              const envMeta = isBuiltIn
                ? ENVIRONMENT_LIST.find((e) => e.id === track.environment)
                : undefined;
              const accent = envMeta?.accentHex ?? '#ef4444';
              const lengthKm = computeTrackLengthKm(track.points);
              const pathD = buildTrackSvgPath(track.points);
              const features = track.features;
              const unlock = isBuiltIn
                ? getTrackUnlockStatus(track.unlockRule, save, track.id, track.coinCost ?? 0)
                : { unlocked: true, reason: '', coinCost: 0, canBuy: false, purchased: false };
              const isFocused = focusedTrackId === track.id;
              const inPlaylist = isBuiltIn && playlistSet.has(track.id);
              const totalRamps = (features?.ramps ?? 0) + (features?.doubleRamps ?? 0);
              const loopCount = features?.loops ?? 0;
              const obstacleCount =
                (features?.movingBarriers ?? 0) +
                (features?.rotatingArms ?? 0) +
                (features?.swingingHammers ?? 0) +
                (features?.trafficObstacles ?? 0);

              return (
                <div
                  key={track.id}
                  onClick={() => {
                    if (!unlock.unlocked) {
                      setFocusedTrackId(track.id);
                      setPlaylistNotice(
                        unlock.coinCost > 0
                          ? `Locked: ${unlock.reason} or Buy for ${unlock.coinCost.toLocaleString()}c`
                          : `Locked: ${unlock.reason}`,
                      );
                      return;
                    }
                    setFocusedTrackId(null);
                    onSelectTrack(track);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (unlock.unlocked) {
                        setFocusedTrackId(null);
                        onSelectTrack(track);
                      } else {
                        setFocusedTrackId(track.id);
                      }
                    }
                  }}
                  className={`relative flex flex-col justify-between rounded-xl border p-2 text-left transition ${
                    !unlock.unlocked
                      ? isFocused
                        ? 'border-amber-400/70 bg-[#14130f] opacity-95 cursor-pointer'
                        : 'border-white/10 bg-[#0e1015] opacity-85 hover:border-amber-500/40 cursor-pointer'
                      : selected
                        ? 'border-red-500 bg-red-600/15 cursor-pointer shadow-lg shadow-red-950/30'
                        : 'border-white/10 bg-[#12151C] hover:border-white/30 cursor-pointer'
                  }`}
                >
                  {/* SVG Minimap Thumbnail */}
                  <div
                    className="relative mb-1.5 flex h-13 w-full items-center justify-center overflow-hidden rounded-lg border border-white/10"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${accent}24 0%, #090c12 80%)`,
                    }}
                  >
                    <svg viewBox="0 0 100 56" className="h-full w-full">
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth="5.2"
                        strokeLinejoin="round"
                      />
                      <path
                        d={pathD}
                        fill="none"
                        stroke={unlock.unlocked ? accent : '#475569'}
                        strokeWidth="2.1"
                        strokeLinejoin="round"
                      />
                    </svg>

                    {/* Top-Left Track Number + Env Tag */}
                    <div className="absolute left-1 top-1 flex items-center gap-1">
                      {trackNum > 0 && (
                        <span className="rounded bg-[#070a0f]/90 px-1 py-0.5 font-mono text-[8px] font-black text-white border border-white/15">
                          #{String(trackNum).padStart(2, '0')}
                        </span>
                      )}
                      {envMeta && (
                        <span className="rounded bg-[#070a0f]/85 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-slate-200 border border-white/10">
                          {envMeta.shortName}
                        </span>
                      )}
                    </div>

                    {/* Top-Right Status + Playlist Toggle */}
                    <div className="absolute right-1 top-1 flex items-center gap-1">
                      {isBuiltIn && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTrackInPlaylist(track.id);
                          }}
                          title={
                            inPlaylist
                              ? 'Remove from My 30-Track List'
                              : 'Add to My 30-Track List'
                          }
                          aria-label={
                            inPlaylist
                              ? `Remove ${track.name} from My 30-Track List`
                              : `Add ${track.name} to My 30-Track List`
                          }
                          className={`flex h-4 w-4 items-center justify-center rounded border text-[9px] font-bold cursor-pointer ${
                            inPlaylist
                              ? 'border-emerald-400 bg-emerald-600 text-white'
                              : 'border-white/20 bg-[#070a0f]/85 text-slate-300 hover:border-emerald-400 hover:text-emerald-200'
                          }`}
                        >
                          {inPlaylist ? <Check className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
                        </button>
                      )}
                      {!unlock.unlocked ? (
                        <span className="flex items-center gap-0.5 rounded bg-slate-900/95 border border-amber-500/40 px-1 py-0.5 text-[8px] font-bold text-amber-300 tabular-nums">
                          <Lock className="h-2.5 w-2.5" />
                          {unlock.coinCost > 0 ? `${unlock.coinCost.toLocaleString()}c` : 'Lock'}
                        </span>
                      ) : selected ? (
                        <span className="flex items-center gap-0.5 rounded bg-red-600 px-1 py-0.5 text-[8px] font-bold text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      ) : unlock.purchased ? (
                        <span className="flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 px-1 py-0.5 text-[8px] font-bold text-emerald-300">
                          <Check className="h-2 w-2" /> Owned
                        </span>
                      ) : (
                        <span
                          className={`rounded border px-1 py-0.5 text-[8px] font-bold uppercase ${
                            DIFFICULTY_BADGE_CLASS[difficulty] ?? DIFFICULTY_BADGE_CLASS.Medium
                          }`}
                        >
                          {difficulty}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-[11px] font-extrabold text-white leading-tight truncate">
                      {track.name}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-[9px] leading-snug text-slate-400">
                      {unlock.unlocked ? subtitle : unlock.reason}
                    </p>
                  </div>

                  {/* Stunt Feature Micro-Badges */}
                  {(totalRamps > 0 || loopCount > 0 || (features?.turboPads ?? 0) > 0 || obstacleCount > 0 || (features?.zigZagZones ?? 0) > 0) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(features?.zigZagZones ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 rounded bg-yellow-500/20 px-1 py-0.5 text-[8px] font-bold text-yellow-200 tabular-nums">
                          <Activity className="h-2 w-2" /> {features?.zigZagZones}ZZ
                        </span>
                      )}
                      {totalRamps > 0 && (
                        <span className="flex items-center gap-0.5 rounded bg-amber-500/15 px-1 py-0.5 text-[8px] font-bold text-amber-300">
                          <TrendingUp className="h-2 w-2" /> {totalRamps}R
                        </span>
                      )}
                      {loopCount > 0 && (
                        <span className="flex items-center gap-0.5 rounded bg-fuchsia-500/20 px-1 py-0.5 text-[8px] font-bold text-fuchsia-300">
                          <RotateCcw className="h-2 w-2" /> {loopCount}L
                        </span>
                      )}
                      {(features?.turboPads ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 rounded bg-cyan-500/15 px-1 py-0.5 text-[8px] font-bold text-cyan-300">
                          <Zap className="h-2 w-2" /> {features?.turboPads}
                        </span>
                      )}
                      {obstacleCount > 0 && (
                        <span className="flex items-center gap-0.5 rounded bg-rose-500/15 px-1 py-0.5 text-[8px] font-bold text-rose-300">
                          <ShieldAlert className="h-2 w-2" /> {obstacleCount}
                        </span>
                      )}
                    </div>
                  )}

                  {!unlock.unlocked && unlock.coinCost > 0 && onPurchaseTrack ? (
                    <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-white/10 pt-1">
                      <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-400 tabular-nums">
                        <Flag className="h-2.5 w-2.5 text-slate-500" />
                        {laps}L · {lengthKm.toFixed(1)}km
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!unlock.canBuy) {
                            setPlaylistNotice(
                              `Need ${(unlock.coinCost - save.coins).toLocaleString()} more coins`,
                            );
                            return;
                          }
                          setFocusedTrackId(null);
                          onPurchaseTrack(track.id, unlock.coinCost, track.name);
                        }}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 text-[9px] font-extrabold tabular-nums transition cursor-pointer ${
                          unlock.canBuy
                            ? 'bg-amber-500 text-black hover:bg-amber-400'
                            : 'border border-amber-500/30 bg-amber-500/10 text-amber-300/75 hover:bg-amber-500/15'
                        }`}
                      >
                        <Coins className="h-2.5 w-2.5" />
                        Buy · {unlock.coinCost.toLocaleString()}c
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1 text-[9px] font-semibold">
                      <span className="flex items-center gap-1 text-slate-300 tabular-nums">
                        <Flag className="h-2.5 w-2.5 text-red-400" />
                        {laps}L · {lengthKm.toFixed(1)}km
                      </span>
                      <span className="flex items-center gap-0.5 font-mono text-amber-400 tabular-nums">
                        <Clock className="h-2.5 w-2.5" />
                        {bestLap > 0 ? formatRaceTime(bestLap) : '--:--'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Footer Bar with Selected Track Summary, Buy Action & Direct Start Race */}
        <div className="mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
              {selectedUnlock.unlocked ? 'Selected Circuit' : 'Locked Circuit'} · My List{' '}
              {playlistIds.length}/{MAX_PLAYLIST_TRACKS}
            </p>
            <p className="text-xs font-extrabold text-white truncate">
              {selectedTrackObj.name} · {selectedTrackObj.defaultLaps ?? 3} Laps
              {!selectedUnlock.unlocked
                ? ` · ${selectedUnlock.reason}`
                : selectedUnlock.purchased
                  ? ' · Owned'
                  : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#151821] px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-white/35 cursor-pointer"
            >
              Done
            </button>
            {!selectedUnlock.unlocked && selectedUnlock.coinCost > 0 && onPurchaseTrack && (
              <button
                type="button"
                onClick={() => {
                  if (!selectedUnlock.canBuy) {
                    setPlaylistNotice(
                      `Need ${(selectedUnlock.coinCost - save.coins).toLocaleString()} more coins to buy ${selectedTrackObj.name}`,
                    );
                    return;
                  }
                  setFocusedTrackId(null);
                  onPurchaseTrack(
                    selectedTrackObj.id,
                    selectedUnlock.coinCost,
                    selectedTrackObj.name,
                  );
                }}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[11px] font-black uppercase tracking-wide shadow cursor-pointer tabular-nums ${
                  selectedUnlock.canBuy
                    ? 'bg-amber-500 text-black hover:bg-amber-400'
                    : 'border border-amber-500/35 bg-amber-500/10 text-amber-300'
                }`}
              >
                <Coins className="h-3 w-3" />
                Buy &amp; Unlock · {selectedUnlock.coinCost.toLocaleString()}c
              </button>
            )}
            {selectedUnlock.unlocked &&
              !selectedUnlock.purchased &&
              selectedUnlock.coinCost > 0 &&
              onPurchaseTrack &&
              save.coins >= selectedUnlock.coinCost && (
                <button
                  type="button"
                  onClick={() =>
                    onPurchaseTrack(
                      selectedTrackObj.id,
                      selectedUnlock.coinCost,
                      selectedTrackObj.name,
                    )
                  }
                  title="Permanently buy and own this track even if your coin balance drops later"
                  className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer tabular-nums"
                >
                  <Coins className="h-3 w-3" />
                  Own · {selectedUnlock.coinCost.toLocaleString()}c
                </button>
              )}
            {onStartTrack && selectedUnlock.unlocked && (
              <button
                type="button"
                onClick={() => onStartTrack(selectedTrackObj)}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-[11px] font-black uppercase tracking-wide text-white shadow hover:bg-red-500 cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                Start Race
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
