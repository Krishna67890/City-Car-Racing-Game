import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  Map as MapIcon,
  Play,
  Plus,
  RefreshCw,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  BUILT_IN_MAPS,
  CircuitWeather,
  CustomMapSpec,
  ENVIRONMENT_LIST,
  getAllCars,
  getCarSpec,
} from '../data/carCatalog';
import { getPerformanceLevel, SaveData } from '../data/saveManager';
import { OpenRoomSummary, RoomState } from '../net/multiplayerClient';

interface MultiplayerModalProps {
  save: SaveData;
  connected: boolean;
  peerId: string;
  room: RoomState | null;
  openRooms: OpenRoomSummary[];
  error: string | null;
  onSelectCar: (idx: number) => void;
  onSelectMap: (mapId: string) => void;
  onSelectLaps: (laps: number) => void;
  onSelectWeather: (weather: CircuitWeather) => void;
  onOpenImportMap: () => void;
  onCreateRoom: (opts: {
    driverName: string;
    carId: string;
    upgradeLevel: number;
    weather: CircuitWeather;
    mapId: string;
    laps: number;
    customMap?: CustomMapSpec | null;
    fillWithAi: boolean;
  }) => void;
  onJoinRoom: (
    roomId: string,
    opts: { driverName: string; carId: string; upgradeLevel: number },
  ) => void;
  onUpdateRoom: (patch: {
    carId?: string;
    upgradeLevel?: number;
    weather?: CircuitWeather;
    mapId?: string;
    laps?: number;
    customMap?: CustomMapSpec | null;
  }) => void;
  onLeaveRoom: () => void;
  onStartRace: () => void;
  onRefreshRooms: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  save,
  connected,
  peerId,
  room,
  openRooms,
  error,
  onSelectCar,
  onSelectMap,
  onSelectLaps,
  onSelectWeather,
  onOpenImportMap,
  onCreateRoom,
  onJoinRoom,
  onUpdateRoom,
  onLeaveRoom,
  onStartRace,
  onRefreshRooms,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').trim().toUpperCase();
  });
  const [copiedPeer, setCopiedPeer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mapPackFilter, setMapPackFilter] = useState<'all' | 'classic' | 'new'>('all');

  const allCars = getAllCars(save.customCars);
  const selectedCar = getCarSpec(save.selectedCarIndex, save.customCars);
  const effectiveName = save.playerName;
  const upgradeLevel = getPerformanceLevel(save, selectedCar.id);
  const isHost = Boolean(room && room.hostPeerId === peerId);

  const expansionEnvIds = new Set(ENVIRONMENT_LIST.filter((e) => e.isExpansion).map((e) => e.id));
  const filteredBuiltIns = BUILT_IN_MAPS.filter((m) => {
    if (mapPackFilter === 'classic') return !expansionEnvIds.has(m.environment);
    if (mapPackFilter === 'new') return expansionEnvIds.has(m.environment);
    return true;
  });

  const allMapOptions = [
    ...filteredBuiltIns.map((m) => ({
      id: m.id,
      name: m.name,
      num: BUILT_IN_MAPS.findIndex((b) => b.id === m.id) + 1,
      isCustom: false,
      customSpec: null as CustomMapSpec | null,
    })),
    ...save.customMaps.map((cm) => ({
      id: cm.id,
      name: cm.name,
      num: 0,
      isCustom: true,
      customSpec: cm,
    })),
  ];

  const activeMapId = room ? room.mapId : save.settings.preferredMapId;
  const activeCustomObj =
    (room && room.customMap) ||
    save.customMaps.find((m) => m.id === activeMapId) ||
    null;

  useEffect(() => {
    if (!room) {
      onRefreshRooms();
      const timer = window.setInterval(onRefreshRooms, 4000);
      return () => window.clearInterval(timer);
    }
  }, [room, onRefreshRooms]);

  const handleCopyPeer = async () => {
    const idToCopy = room?.roomId || peerId;
    if (!idToCopy) return;
    try {
      await navigator.clipboard.writeText(idToCopy);
      setCopiedPeer(true);
      window.setTimeout(() => setCopiedPeer(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleCopyInviteLink = async () => {
    const idToCopy = room?.roomId || peerId;
    if (!idToCopy) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(idToCopy)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handlePickMap = (mapId: string) => {
    onSelectMap(mapId);
    const customSpec = save.customMaps.find((m) => m.id === mapId) || null;
    if (room && isHost) {
      onUpdateRoom({ mapId, customMap: customSpec });
    }
  };

  const handlePickLaps = (laps: number) => {
    onSelectLaps(laps);
    if (room && isHost) {
      onUpdateRoom({ laps });
    }
  };

  const handlePickWeather = (weather: CircuitWeather) => {
    onSelectWeather(weather);
    if (room && isHost) {
      onUpdateRoom({ weather });
    }
  };

  const joinedCount = room ? room.players.length : 0;
  const aiCount = Math.max(0, 4 - joinedCount);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06070A]/90 p-2.5 sm:p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-white/10 bg-[#0A0C10] p-3.5 sm:p-5 shadow-2xl max-h-[92dvh] racing-scroll">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/30 bg-red-600/15 text-red-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-red-400">Peer ID Multiplayer Room</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    connected ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  {connected ? 'Connected' : 'Connecting...'}
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white uppercase">
                {room
                  ? `Room ${room.roomId} (${joinedCount}/4 Peers · ${aiCount} AI Fill)`
                  : 'Host or Join a 4-Player Peer Room'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#12151C] px-3 py-1.5 text-xs">
              <span className="text-slate-400 font-semibold">Peer ID:</span>
              <span className="font-mono font-extrabold text-white">
                {peerId || '----'}
              </span>
              <button
                type="button"
                onClick={handleCopyPeer}
                disabled={!peerId}
                title="Copy Peer ID"
                className="ml-1 rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {copiedPeer ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-[#12151C] p-2 text-slate-300 hover:border-red-500/50 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs font-semibold text-red-200">
            {error}
          </div>
        )}

        {/* Garage Profile Summary (edited in Garage only) & Car Switcher */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#12151C] p-3.5">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Garage Driver Profile</p>
            <p className="text-base font-extrabold text-white">{effectiveName}</p>
            <p className="text-[11px] text-slate-400">
              Driving <span className="font-bold text-red-400">{selectedCar.displayName}</span> · Stage {upgradeLevel}/5
            </p>
          </div>

          <div className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[240px]">
            <p className="mb-1 text-[11px] font-semibold text-slate-400">Select Car for Race</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
              {allCars.map((c, idx) => {
                const unlocked = save.unlockedCarIds.includes(c.id) || Boolean(c.isCustomImport);
                const active = save.selectedCarIndex === idx;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      onSelectCar(idx);
                      if (room) {
                        onUpdateRoom({
                          carId: c.id,
                          upgradeLevel: getPerformanceLevel(save, c.id),
                        });
                      }
                    }}
                    className={`rounded border px-1.5 py-1 text-[10px] font-bold truncate ${
                      active
                        ? 'border-red-500 bg-red-600/20 text-white cursor-pointer'
                        : unlocked
                          ? 'border-white/10 bg-[#0A0C10] text-slate-300 hover:border-white/25 cursor-pointer'
                          : 'border-white/5 bg-[#0A0C10]/50 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {c.displayName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {!room ? (
          <div className="grid gap-4 md:grid-cols-2">
            {/* Create 4-Player Room with Maps, Laps, Weather & Map Import */}
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#12151C] p-4">
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-extrabold text-white">Create 4-Player Room</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Choose Circuit Map, Laps, and Day/Night. Open slots are filled automatically by CPU drivers.
                  </p>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-400">
                      Circuit Map ({allMapOptions.length})
                    </span>
                    <button
                      type="button"
                      onClick={onOpenImportMap}
                      className="flex items-center gap-1 text-[11px] font-bold text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Import Map
                    </button>
                  </div>
                  <div className="mb-1.5 flex gap-1">
                    {(
                      [
                        { id: 'all', label: `All (${BUILT_IN_MAPS.length})` },
                        { id: 'classic', label: 'Classic 30' },
                        { id: 'new', label: 'New 30' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMapPackFilter(f.id)}
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                          mapPackFilter === f.id
                            ? 'border-red-500 bg-red-600/25 text-white'
                            : 'border-white/10 bg-[#0A0C10] text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-36 racing-scroll pr-1 grid grid-cols-2 gap-1.5">
                    {allMapOptions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handlePickMap(m.id)}
                        className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-bold truncate cursor-pointer ${
                          activeMapId === m.id
                            ? 'border-red-500 bg-red-600/20 text-white'
                            : 'border-white/10 bg-[#0A0C10] text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.num > 0 ? `#${String(m.num).padStart(2, '0')} ` : ''}
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <p className="mb-1 text-[11px] font-semibold text-slate-400">Laps</p>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => handlePickLaps(l)}
                          className={`rounded-lg border py-1.5 text-[11px] font-extrabold cursor-pointer ${
                            save.settings.preferredLaps === l
                              ? 'border-red-500 bg-red-600/20 text-white'
                              : 'border-white/10 bg-[#0A0C10] text-slate-400'
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-[11px] font-semibold text-slate-400">Atmosphere</p>
                    <div className="grid grid-cols-4 gap-1">
                      {(['day', 'night', 'overcast', 'cyberpunk'] as CircuitWeather[]).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => handlePickWeather(w)}
                          className={`rounded-lg border py-1.5 px-1 text-[10px] font-bold uppercase cursor-pointer truncate ${
                            save.settings.weather === w
                              ? w === 'cyberpunk'
                                ? 'border-cyan-400 bg-gradient-to-r from-cyan-600/40 to-fuchsia-600/40 text-white'
                                : 'border-red-500 bg-red-600/20 text-white'
                              : w === 'cyberpunk'
                                ? 'border-white/10 bg-[#0A0C10] text-cyan-400'
                                : 'border-white/10 bg-[#0A0C10] text-slate-400'
                          }`}
                        >
                          {w === 'cyberpunk' ? 'Cyber' : w}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!connected || !peerId}
                onClick={() =>
                  onCreateRoom({
                    driverName: effectiveName,
                    carId: selectedCar.id,
                    upgradeLevel,
                    weather: save.settings.weather,
                    mapId: activeMapId,
                    laps: save.settings.preferredLaps,
                    customMap: activeCustomObj,
                    fillWithAi: true,
                  })
                }
                className="mt-4 w-full rounded-xl bg-red-600 py-2.5 text-xs font-black tracking-wider text-white uppercase hover:bg-red-500 disabled:opacity-50 cursor-pointer"
              >
                Create Room ({peerId || 'Waiting...'})
              </button>
            </div>

            {/* Join by Peer ID */}
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#12151C] p-4">
              <div>
                <h3 className="text-sm font-extrabold text-white">Join Room by Peer ID</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Enter the host&apos;s Peer ID (for example{' '}
                  <span className="font-mono text-slate-200">PEER-7K2M</span>) to join their map & laps.
                </p>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="PEER-XXXX"
                    maxLength={12}
                    className="flex-1 rounded-xl border border-white/15 bg-[#0A0C10] px-3 py-2 font-mono text-sm font-bold text-white uppercase placeholder-slate-600 focus:border-red-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!connected || !joinCode.trim()}
                    onClick={() =>
                      onJoinRoom(joinCode, {
                        driverName: effectiveName,
                        carId: selectedCar.id,
                        upgradeLevel,
                      })
                    }
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white uppercase hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                  >
                    Join
                  </button>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400">
                      Open Peer Rooms
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="flex items-center gap-1 text-[11px] font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> Refresh
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-lg border border-white/10 bg-[#0A0C10] p-3 text-center text-[11px] text-slate-500">
                      No open rooms listed yet. Create a room or enter a Peer ID above.
                    </div>
                  ) : (
                    <div className="max-h-32 space-y-1.5 racing-scroll pr-1">
                      {openRooms.map((r) => (
                        <button
                          key={r.roomId}
                          type="button"
                          onClick={() =>
                            onJoinRoom(r.roomId, {
                              driverName: effectiveName,
                              carId: selectedCar.id,
                              upgradeLevel,
                            })
                          }
                          className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#0A0C10] px-3 py-2 text-xs hover:border-red-500 cursor-pointer"
                        >
                          <div className="text-left truncate">
                            <span className="font-mono font-bold text-red-400">{r.roomId}</span>
                            <span className="ml-2 text-slate-300">{r.hostName}</span>
                          </div>
                          <span className="text-[11px] font-bold text-slate-300 tabular-nums shrink-0">
                            {r.playerCount}/{r.maxPlayers} · {r.laps}L · {r.weather}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Active 4-Slot Room Lobby with Live Map, Laps, Weather & Import Map */
          <div className="rounded-xl border border-white/10 bg-[#12151C] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">Room Peer ID:</span>
                <span className="rounded-lg border border-red-500/40 bg-red-600/15 px-2.5 py-1 font-mono font-extrabold text-red-300">
                  {room.roomId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0A0C10] px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-red-500/40 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Link2 className="h-3 w-3" />
                  )}
                  {copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {isHost ? (
                  <div className="flex flex-wrap rounded-lg border border-white/10 bg-[#0A0C10] p-0.5">
                    {(['day', 'night', 'overcast', 'cyberpunk'] as CircuitWeather[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => handlePickWeather(w)}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase cursor-pointer ${
                          room.weather === w
                            ? w === 'cyberpunk'
                              ? 'bg-gradient-to-r from-cyan-600 to-fuchsia-600 text-white'
                              : 'bg-red-600 text-white'
                            : w === 'cyberpunk'
                              ? 'text-cyan-400 hover:text-cyan-200'
                              : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {w === 'cyberpunk' ? 'Cyber' : w}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-slate-300 uppercase">
                    {room.weather} · {room.laps} Laps
                  </span>
                )}
              </div>
            </div>

            {/* Host Map & Lap Setup inside Active Room */}
            <div className="mb-3 rounded-xl border border-white/10 bg-[#0A0C10] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <MapIcon className="h-3.5 w-3.5 text-red-400" />
                  Track:{' '}
                  <span className="text-white">
                    {room.customMap?.name ||
                      BUILT_IN_MAPS.find((m) => m.id === room.mapId)?.name ||
                      room.mapId}
                  </span>{' '}
                  · {room.laps} Laps
                </span>
                {isHost && (
                  <button
                    type="button"
                    onClick={onOpenImportMap}
                    className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-600/15 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-600/25 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Import Map
                  </button>
                )}
              </div>

              {isHost && (
                <div className="space-y-2">
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'all', label: `All (${BUILT_IN_MAPS.length})` },
                        { id: 'classic', label: 'Classic 30' },
                        { id: 'new', label: 'New 30' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMapPackFilter(f.id)}
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                          mapPackFilter === f.id
                            ? 'border-red-500 bg-red-600/25 text-white'
                            : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[1.5fr_1fr]">
                    <div className="max-h-28 racing-scroll pr-1 flex flex-wrap gap-1.5">
                      {allMapOptions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handlePickMap(m.id)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            room.mapId === m.id
                              ? 'border-red-500 bg-red-600/20 text-white'
                              : 'border-white/10 bg-[#12151C] text-slate-400 hover:text-white'
                          }`}
                        >
                          {m.num > 0 ? `#${String(m.num).padStart(2, '0')} ` : ''}
                          {m.name}
                        </button>
                      ))}
                    </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400">Laps:</span>
                    {[1, 2, 3, 4, 5, 6].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => handlePickLaps(l)}
                        className={`flex-1 rounded-lg border py-1 text-[11px] font-extrabold cursor-pointer ${
                          room.laps === l
                            ? 'border-red-500 bg-red-600/20 text-white'
                            : 'border-white/10 bg-[#12151C] text-slate-400'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((slotIdx) => {
                const player = room.players.find((p) => p.slot === slotIdx);
                const isSelf = player?.peerId === peerId;
                return (
                  <div
                    key={slotIdx}
                    className={`rounded-xl border p-3 ${
                      player
                        ? isSelf
                          ? 'border-red-500 bg-red-600/10'
                          : 'border-white/15 bg-[#0A0C10]'
                        : 'border-dashed border-white/15 bg-[#0A0C10]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-400">Grid #{slotIdx + 1}</span>
                      {player?.isHost && (
                        <span className="inline-flex items-center gap-0.5 text-red-400">
                          <Crown className="h-3 w-3" /> Host
                        </span>
                      )}
                    </div>
                    {player ? (
                      <>
                        <p className="mt-1.5 truncate text-sm font-extrabold text-white">
                          {player.driverName}
                        </p>
                        <p className="font-mono text-[11px] text-red-400">{player.peerId}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-200 truncate">{player.carId}</span>
                          <span className="text-emerald-400 font-semibold">
                            {isSelf ? 'You' : 'Ready'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="py-3 text-center">
                        <p className="text-xs font-bold text-slate-300">CPU Driver</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Joins automatically if slot stays open
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="rounded-xl border border-white/10 bg-[#0A0C10] px-4 py-2.5 text-xs font-bold text-slate-300 uppercase hover:border-white/25 cursor-pointer"
              >
                Leave Room
              </button>

              {isHost ? (
                <button
                  type="button"
                  onClick={onStartRace}
                  className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-xs font-black tracking-wider text-white uppercase shadow-lg hover:bg-red-500 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Race ({joinedCount} Peer{joinedCount === 1 ? '' : 's'} + {aiCount} AI)
                </button>
              ) : (
                <span className="rounded-xl border border-white/10 bg-[#0A0C10] px-4 py-2.5 text-xs font-semibold text-slate-300">
                  Waiting for Host ({room.hostPeerId}) to start...
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
