import React, { useEffect, useState } from 'react';
import { Award, Clock, Compass, Flag, Globe, RefreshCw, Trophy, X } from 'lucide-react';
import { BUILT_IN_MAPS } from '../data/carCatalog';
import { formatRaceTime, SaveData } from '../data/saveManager';
import { platformSDKManager } from '../platform/PlatformSDKManager';

export type LeaderboardCategory = 'fastest_lap' | 'best_race' | 'total_wins' | 'total_distance';

interface LeaderboardRow {
  rank: number;
  playerName: string;
  scoreLabel: string;
  isSelf?: boolean;
}

interface LeaderboardApiResponse {
  configured: boolean;
  source: 'crazygames-api' | 'unconfigured';
  message: string;
  entries: LeaderboardRow[];
}

interface LeaderboardModalProps {
  save: SaveData;
  onClose: () => void;
}

const CATEGORIES: Array<{
  id: LeaderboardCategory;
  label: string;
  icon: typeof Clock;
  description: string;
}> = [
  {
    id: 'fastest_lap',
    label: 'Fastest Lap',
    icon: Clock,
    description: 'Single cleanest & quickest lap time on any circuit.',
  },
  {
    id: 'best_race',
    label: 'Best Race Time',
    icon: Flag,
    description: 'Fastest full multi-lap checkered finish.',
  },
  {
    id: 'total_wins',
    label: 'Total Wins',
    icon: Trophy,
    description: 'Total 1st place victories across solo, AI & Peer rooms.',
  },
  {
    id: 'total_distance',
    label: 'Distance Driven',
    icon: Compass,
    description: 'Cumulative kilometers raced across all modes.',
  },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ save, onClose }) => {
  const [category, setCategory] = useState<LeaderboardCategory>('fastest_lap');
  const [loading, setLoading] = useState(false);
  const [apiState, setApiState] = useState<LeaderboardApiResponse | null>(null);

  const sdkSnap = platformSDKManager.getSnapshot();

  const fetchBoard = async (cat: LeaderboardCategory) => {
    if (sdkSnap.platform !== 'crazygames') {
      setApiState({
        configured: false,
        source: 'unconfigured',
        message:
          'Global server leaderboards are inactive in static HTML5 portal mode. Your personal career best times and wins remain tracked below.',
        entries: [],
      });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`./api/leaderboards?category=${encodeURIComponent(cat)}`);
      if (!res.ok) {
        setApiState({
          configured: false,
          source: 'unconfigured',
          message:
            'Server Leaderboard API is unavailable in static CDN mode. Global rankings activate inside the CrazyGames Portal once Leaderboards are enabled for this game.',
          entries: [],
        });
        return;
      }
      const data = (await res.json()) as LeaderboardApiResponse;
      setApiState(data);
    } catch {
      setApiState({
        configured: false,
        source: 'unconfigured',
        message:
          'Global leaderboard endpoint unreachable offline. Your personal career records remain tracked locally.',
        entries: [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBoard(category);
  }, [category, sdkSnap.platform]);

  const personalValue = (() => {
    if (category === 'fastest_lap') {
      return save.stats.bestLapTime > 0 ? formatRaceTime(save.stats.bestLapTime) : '--:--.--';
    }
    if (category === 'best_race') {
      return save.stats.bestRaceTime > 0 ? formatRaceTime(save.stats.bestRaceTime) : '--:--.--';
    }
    if (category === 'total_wins') {
      return `${save.stats.wins} Wins`;
    }
    return `${(save.stats.totalDistanceMeters / 1000).toFixed(2)} km`;
  })();

  const activeDef = CATEGORIES.find((c) => c.id === category)!;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/90 p-2 sm:p-3">
      <div className="racing-scroll w-full max-w-xl rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="h-4 w-4 text-red-500 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                Records &amp; Leaderboards
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                {sdkSnap.platformLabel} ·{' '}
                {sdkSnap.user ? sdkSnap.user.username : save.playerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer shrink-0"
          >
            Back
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2.5">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold cursor-pointer transition ${
                  active
                    ? 'border-red-500 bg-red-600/20 text-white'
                    : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3 text-red-400" />
                <span className="truncate">{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Verified Personal Best Card */}
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-600/10 p-2.5 sm:p-3">
          <div className="min-w-0">
            <p className="text-[9px] font-bold tracking-wider text-red-400 uppercase">
              Personal Career Record
            </p>
            <p className="text-xs font-extrabold text-white truncate">
              {sdkSnap.user?.username || save.playerName}
            </p>
            <p className="text-[10px] text-slate-400 truncate">{activeDef.description}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-lg sm:text-xl font-black text-white tabular-nums">
              {personalValue}
            </p>
            <p className="text-[9px] text-slate-400">
              {save.stats.totalRaces} Races
            </p>
          </div>
        </div>

        {/* Per-Track Personal Best Times (all 30 circuits, scrollable) */}
        <div className="mb-2.5">
          <p className="mb-1.5 text-[10px] font-semibold text-slate-400">
            Circuit Lap Records ({BUILT_IN_MAPS.length} Tracks)
          </p>
          <div className="racing-scroll grid max-h-40 grid-cols-2 sm:grid-cols-3 gap-1.5 pr-0.5">
            {BUILT_IN_MAPS.map((m) => {
              const lapSec = save.bestLapTimesByMap[m.id] ?? 0;
              return (
                <div
                  key={m.id}
                  className="rounded-lg border border-white/10 bg-[#12151C] px-2 py-1.5 text-[10px]"
                >
                  <p className="truncate font-bold text-slate-200">{m.name}</p>
                  <p className="font-mono font-extrabold text-amber-400 tabular-nums">
                    {lapSec > 0 ? formatRaceTime(lapSec) : '--:--.--'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Feed shown only on CrazyGames portal */}
        {sdkSnap.platform === 'crazygames' && (
          <div className="rounded-xl border border-white/10 bg-[#12151C] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                <Award className="h-3.5 w-3.5 text-amber-400" />
                Global Standings
              </span>
              <button
                type="button"
                onClick={() => void fetchBoard(category)}
                disabled={loading}
                className="flex items-center gap-1 text-[10px] font-bold text-red-400 hover:text-red-300 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {apiState?.configured && apiState.entries.length > 0 ? (
              <div className="space-y-1">
                {apiState.entries.map((row) => (
                  <div
                    key={`${row.rank}_${row.playerName}`}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                      row.isSelf
                        ? 'border-red-500/50 bg-red-600/15 text-white'
                        : 'border-white/5 bg-[#0A0C10] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-6 font-mono font-extrabold text-amber-400">
                        #{row.rank}
                      </span>
                      <span className="truncate font-bold">{row.playerName}</span>
                    </div>
                    <span className="font-mono font-extrabold tabular-nums">{row.scoreLabel}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/10 bg-[#0A0C10] p-2.5 text-[10px] text-slate-400">
                <p className="font-semibold text-slate-200">
                  {loading ? 'Checking Leaderboard API...' : 'Global Rankings Unavailable'}
                </p>
                <p className="mt-0.5">{apiState?.message}</p>
              </div>
            )}
          </div>
        )}

        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#151821] px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-red-500 cursor-pointer"
          >
            <X className="h-3 w-3" /> Close
          </button>
        </div>
      </div>
    </div>
  );
};
