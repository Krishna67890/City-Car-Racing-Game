import React, { useState } from 'react';
import { Check, Coins, KeyRound, Lock, Palette, ShoppingBag, Sparkles, X } from 'lucide-react';
import { SaveData } from '../data/saveManager';
import { platformSDKManager } from '../platform/PlatformSDKManager';

export interface CosmeticItem {
  id: string;
  name: string;
  paintHex: string;
  description: string;
  coinCost: number;
  xsollaSku: string;
}

export const COSMETIC_SHOP_ITEMS: CosmeticItem[] = [
  {
    id: 'livery_stealth_carbon',
    name: 'Stealth Carbon Edition',
    paintHex: '#12151c',
    description: 'Deep satin carbon black finish usable on every showroom car.',
    coinCost: 350,
    xsollaSku: 'ccr_stealth_carbon',
  },
  {
    id: 'livery_cyber_pulse',
    name: 'Cyber Neon Cyan',
    paintHex: '#06b6d4',
    description: 'Electric megacity teal tuned for night & Cyberpunk City grids.',
    coinCost: 450,
    xsollaSku: 'ccr_cyber_pulse',
  },
  {
    id: 'livery_championship_gold',
    name: 'Championship Gold Leaf',
    paintHex: '#eab308',
    description: 'Limited-edition podium metallic gold livery finish.',
    coinCost: 650,
    xsollaSku: 'ccr_champ_gold',
  },
];

interface ShopModalProps {
  save: SaveData;
  selectedCarId: string;
  onUnlockCosmeticWithCoins: (item: CosmeticItem) => void;
  onApplyCosmeticPaint: (carId: string, hex: string) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  save,
  selectedCarId,
  onUnlockCosmeticWithCoins,
  onApplyCosmeticPaint,
  onClose,
}) => {
  const [xsollaStatus, setXsollaStatus] = useState<string | null>(null);
  const [checkingToken, setCheckingToken] = useState(false);
  const sdkSnap = platformSDKManager.getSnapshot();

  const handleCheckXsolla = async (sku: string) => {
    setCheckingToken(true);
    setXsollaStatus(null);
    const res = await platformSDKManager.getXsollaUserToken();
    setCheckingToken(false);
    if (res.token) {
      setXsollaStatus(
        `Verified CrazyGames Xsolla token received for SKU "${sku}". Connect your Xsolla Pay Station project widget URL to launch live checkout without hardcoding secrets.`,
      );
    } else {
      setXsollaStatus(
        res.reason ||
          `Xsolla checkout for "${sku}" requires CrazyGames In-Game Purchases activation in the Developer Portal.`,
      );
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050608]/90 p-2 sm:p-3">
      <div className="racing-scroll w-full max-w-xl rounded-xl border border-white/10 bg-[#0A0C10] p-3 sm:p-4 shadow-2xl max-h-[86dvh]">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="h-4 w-4 text-red-500 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                Paddock Shop &amp; Liveries
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                {sdkSnap.platform === 'crazygames'
                  ? 'Unlock paints with Coins or inspect CrazyGames store bundles'
                  : 'Unlock signature paint liveries with earned race Coins'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-[#12151C] px-2 py-1 text-[11px] font-extrabold text-amber-400 tabular-nums">
              <Coins className="h-3 w-3" /> {save.coins}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-red-500 hover:text-white cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>

        {/* Cosmetic Liveries (100% functional via earned race Coins) */}
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-300 uppercase tracking-wider">
          <Palette className="h-3.5 w-3.5 text-red-500" /> Signature Paint Liveries (Earnable With Race Coins)
        </p>
        <div className="grid gap-3 sm:grid-cols-3 mb-5">
          {COSMETIC_SHOP_ITEMS.map((item) => {
            const owned = save.unlockedCosmetics.includes(item.id);
            const activeOnCar = save.carColors[selectedCarId] === item.paintHex;
            const canAfford = save.coins >= item.coinCost;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#12151C] p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-5 w-10 rounded-md border border-white/25"
                      style={{ backgroundColor: item.paintHex }}
                    />
                    {owned ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                        <Check className="h-3.5 w-3.5" /> Owned
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 tabular-nums">
                        <Coins className="h-3 w-3" /> {item.coinCost}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-white">{item.name}</h3>
                  <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">{item.description}</p>
                </div>

                <div className="mt-3">
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => onApplyCosmeticPaint(selectedCarId, item.paintHex)}
                      className={`w-full rounded-lg py-2 text-xs font-extrabold uppercase cursor-pointer ${
                        activeOnCar
                          ? 'border border-emerald-500/40 bg-emerald-600/20 text-emerald-300'
                          : 'bg-red-600 text-white hover:bg-red-500'
                      }`}
                    >
                      {activeOnCar ? 'Applied to Car' : 'Equip on Car'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUnlockCosmeticWithCoins(item)}
                      className={`w-full rounded-lg py-2 text-xs font-extrabold uppercase ${
                        canAfford
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? `Unlock (${item.coinCost}c)` : `Need ${item.coinCost}c`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* CrazyGames In-Game Purchases (Xsolla Integration - CrazyGames Only) */}
        {sdkSnap.platform === 'crazygames' && (
        <div className="rounded-xl border border-white/10 bg-[#12151C] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-white uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                CrazyGames Store Bundles (Xsolla)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Real-money bundles authenticate via <span className="font-mono text-slate-300">SDK.user.getXsollaUserToken()</span>. No fake purchases are simulated offline.
              </p>
            </div>
            <span className="rounded-lg border border-white/10 bg-[#0A0C10] px-2.5 py-1 text-[10px] font-bold text-slate-300">
              {sdkSnap.userAccountAvailable ? 'CrazyGames Account Ready' : 'Portal Required'}
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {[
              {
                sku: 'ccr_pro_coins_2500',
                title: '2,500 Coins + Carbon Starter',
                note: 'Requires Xsolla Pay Station merchant setup',
              },
              {
                sku: 'ccr_vip_showroom_pack',
                title: 'All-Track Telemetry Pack',
                note: 'Authenticates via CrazyGames Xsolla token',
              },
            ].map((bundle) => (
              <div
                key={bundle.sku}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0C10] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{bundle.title}</p>
                  <p className="truncate text-[10px] text-slate-400">{bundle.note}</p>
                </div>
                <button
                  type="button"
                  disabled={checkingToken}
                  onClick={() => void handleCheckXsolla(bundle.sku)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#151821] px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-red-500 cursor-pointer"
                >
                  {sdkSnap.userAccountAvailable ? (
                    <KeyRound className="h-3 w-3 text-amber-400" />
                  ) : (
                    <Lock className="h-3 w-3 text-slate-400" />
                  )}
                  Verify Xsolla
                </button>
              </div>
            ))}
          </div>

          {xsollaStatus && (
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
              {xsollaStatus}
            </div>
          )}
        </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#151821] px-4 py-2 text-xs font-bold text-slate-200 hover:border-red-500 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Close Shop
          </button>
        </div>
      </div>
    </div>
  );
};
