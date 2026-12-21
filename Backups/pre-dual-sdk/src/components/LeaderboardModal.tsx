import React, { useEffect, useState } from 'react';
import { Award, Clock, Compass, Flag, Globe, RefreshCw, Trophy, X } from 'lucide-react';
import { BUILT_IN_MAPS } from '../data/carCatalog';
import { formatRaceTime, SaveData } from '../data/saveManager';
import { crazyGames } from '../sdk/crazyGames';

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

  const sdkSnap = crazyGames.getSnapshot();

  const fetchBoard = async (cat: LeaderboardCategory) => {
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
          'Global leaderboard endpoint unreachable offline. Your personal career records remain tracked locally and synced via CrazyGames Data.',
        entries: [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchBoard(category);
  }, [category]);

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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/90 p-3 sm:p-4">
      <div className="racing-scroll w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0A0C10] p-4 sm:p-6 shadow-2xl max-h-[90dvh]">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-red-500" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">Leaderboards</h2>
              <p className="text-xs text-slate-400">
                CrazyGames Global Integration ·{' '}
                {sdkSnap.user ? `Signed in as ${sdkSnap.user.username}` : `Driver: ${save.playerName}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#151821] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
          >
            Back to Garage
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold cursor-pointer transition ${
                  active
                    ? 'border-red-500 bg-red-600/20 text-white'
                    : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-red-400" />
                <span className="truncate">{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Verified Personal Best Card */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-600/10 p-4">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-red-400 uppercase">
              Your Verified Career Record
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-white">
              {sdkSnap.user?.username || save.playerName}
            </p>
            <p className="text-xs text-slate-400">{activeDef.description}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-black text-white tabular-nums">{personalValue}</p>
            <p className="text-[11px] text-slate-400">
              {save.stats.championshipWins > 0
                ? `${save.stats.championshipWins} Championship Title${save.stats.championshipWins > 1 ? 's' : ''}`
                : `${save.stats.totalRaces} Races Completed`}
            </p>
          </div>
        </div>

        {/* Per-Track Personal Best Times */}
        <div className="mb-4">
          <p className="mb-2 text-xs font-semibold text-slate-400">Your Track Lap Records</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BUILT_IN_MAPS.map((m) => {
              const lapSec = save.bestLapTimesByMap[m.id] ?? 0;
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/10 bg-[#12151C] p-2.5 text-xs"
                >
                  <p className="truncate font-bold text-slate-200">{m.name}</p>
                  <p className="mt-1 font-mono font-extrabold text-amber-400 tabular-nums">
                    {lapSec > 0 ? formatRaceTime(lapSec) : '--:--.--'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* CrazyGames Global Leaderboard Feed */}
        <div className="rounded-xl border border-white/10 bg-[#12151C] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Award className="h-4 w-4 text-amber-400" />
              Global CrazyGames Standings
            </span>
            <button
              type="button"
              onClick={() => void fetchBoard(category)}
              disabled={loading}
              className="flex items-center gap-1 text-[11px] font-bold text-red-400 hover:text-red-300 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {apiState?.configured && apiState.entries.length > 0 ? (
            <div className="space-y-1.5">
              {apiState.entries.map((row) => (
                <div
                  key={`${row.rank}_${row.playerName}`}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                    row.isSelf
                      ? 'border-red-500/50 bg-red-600/15 text-white'
                      : 'border-white/5 bg-[#0A0C10] text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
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
            <div className="rounded-lg border border-dashed border-white/10 bg-[#0A0C10] p-4 text-xs leading-relaxed text-slate-400">
              <p className="font-semibold text-slate-200">
                {loading ? 'Checking CrazyGames Leaderboard API...' : 'Global Rankings Not Yet Active'}
              </p>
              <p className="mt-1">
                {apiState?.message ||
                  'Configure CRAZYGAMES_LEADERBOARD_API_KEY and CRAZYGAMES_GAME_ID on your backend server or enable Leaderboards in the CrazyGames Developer Portal to synchronize global seasonal rankings.'}
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#151821] px-4 py-2 text-xs font-bold text-slate-200 hover:border-red-500 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>
      </div>
    </div>
  );
};
