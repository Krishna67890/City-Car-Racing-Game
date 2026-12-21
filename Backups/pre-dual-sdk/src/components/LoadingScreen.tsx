import React from 'react';
import { Car, ShieldCheck } from 'lucide-react';
import { CrazyEnvironment } from '../sdk/crazyGames';

interface LoadingScreenProps {
  progressPct: number;
  statusLabel: string;
  environment: CrazyEnvironment;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progressPct,
  statusLabel,
  environment,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b10] p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0C10] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white shadow-lg">
            <Car className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-widest text-red-500 uppercase">
              Matoshri Racing Studio
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              City Car Racing
            </h1>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-300">{statusLabel}</span>
            <span className="font-mono text-red-400 tabular-nums">{Math.round(progressPct)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-red-500 to-amber-400 transition-all duration-200"
              style={{ width: `${Math.max(8, Math.min(100, progressPct))}%` }}
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Runtime: {environment === 'crazygames' ? 'CrazyGames Platform' : environment === 'local' ? 'CrazyGames QA Local' : 'Browser HTML5'}
          </span>
          <span className="font-semibold text-slate-500">WebGL 3D</span>
        </div>
      </div>
    </div>
  );
};
