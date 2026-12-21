import React from 'react';
import { Car, ShieldCheck } from 'lucide-react';
import { PlatformRuntimeEnvironment, PlatformType } from '../platform/types';

interface LoadingScreenProps {
  progressPct: number;
  statusLabel: string;
  platform: PlatformType;
  environment: PlatformRuntimeEnvironment;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progressPct,
  statusLabel,
  platform,
  environment,
}) => {
  const runtimeLabel =
    platform === 'android'
      ? 'Android Native · AdMob'
      : platform === 'gamemonetize'
        ? environment === 'disabled'
          ? 'GameMonetize (Game ID Needed)'
          : 'GameMonetize HTML5'
        : platform === 'gamedistribution'
          ? environment === 'disabled'
            ? 'GameDistribution (Setup Needed)'
            : 'GameDistribution HTML5'
          : environment === 'crazygames'
            ? 'CrazyGames Platform'
            : environment === 'local'
              ? 'CrazyGames QA Local'
              : 'Browser HTML5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b10] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0A0C10] p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white shadow-lg">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-widest text-red-500 uppercase">
              City Car Racing Studio
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
              Ultimate Drive
            </h1>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-300 truncate">{statusLabel}</span>
            <span className="font-mono text-red-400 tabular-nums shrink-0">{Math.round(progressPct)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-red-500 to-amber-400 transition-all duration-200"
              style={{ width: `${Math.max(8, Math.min(100, progressPct))}%` }}
            />
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            {runtimeLabel}
          </span>
          <span className="font-semibold text-slate-500">3D WebGL</span>
        </div>
      </div>
    </div>
  );
};
