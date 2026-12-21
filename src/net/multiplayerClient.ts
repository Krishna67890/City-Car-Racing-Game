import { useCallback, useEffect, useRef, useState } from 'react';
import { CircuitWeather, CustomMapSpec } from '../data/carCatalog';

export interface RoomPlayerInfo {
  peerId: string;
  slot: number;
  driverName: string;
  carId: string;
  upgradeLevel: number;
  ready: boolean;
  isHost: boolean;
  x: number;
  z: number;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  boosting: boolean;
  lap: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  topSpeedKmh: number;
}

export interface AiOpponentConfig {
  id: string;
  slot: number;
  driverName: string;
  carId: string;
  baseSpeed: number;
  finished: boolean;
}

export interface FinishOrderEntry {
  peerId: string;
  driverName: string;
  carId: string;
  finishTime: number;
  position: number;
  isAi?: boolean;
}

export interface RoomState {
  roomId: string;
  hostPeerId: string;
  weather: CircuitWeather;
  mapId: string;
  laps: number;
  customMap: CustomMapSpec | null;
  fillWithAi: boolean;
  raceStarted: boolean;
  countdownStartAt: number;
  maxPlayers: number;
  aiOpponents: AiOpponentConfig[];
  finishOrder: FinishOrderEntry[];
  players: RoomPlayerInfo[];
}

export interface RemotePeerSnapshot {
  peerId: string;
  slot: number;
  driverName: string;
  carId: string;
  upgradeLevel: number;
  x: number;
  z: number;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  boosting: boolean;
  lap: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  updatedAt: number;
}

export interface AiPeerSnapshot {
  id: string;
  x: number;
  z: number;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  lap: number;
  progress: number;
  finished: boolean;
  finishTime: number;
}

export interface OpenRoomSummary {
  roomId: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  weather: CircuitWeather;
  mapId: string;
  mapName: string;
  laps: number;
}

export interface EmitRaceStatePayload {
  x: number;
  z: number;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  boosting: boolean;
  lap: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  topSpeedKmh: number;
  aiStates?: AiPeerSnapshot[];
}

export function useMultiplayerClient(onRemoteRaceStart?: (room: RoomState) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const remotePeersRef = useRef<Map<string, RemotePeerSnapshot>>(new Map());
  const aiPeersRef = useRef<Map<string, AiPeerSnapshot>>(new Map());
  const onRaceStartRef = useRef(onRemoteRaceStart);

  useEffect(() => {
    onRaceStartRef.current = onRemoteRaceStart;
  }, [onRemoteRaceStart]);

  const [connected, setConnected] = useState(false);
  const [peerId, setPeerId] = useState<string>('');
  const [room, setRoom] = useState<RoomState | null>(null);
  const [finishOrder, setFinishOrder] = useState<FinishOrderEntry[]>([]);
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  const peerIdRef = useRef<string>('');
  useEffect(() => {
    peerIdRef.current = peerId;
  }, [peerId]);

  useEffect(() => {
    let disposed = false;
    let reconnectTimer = 0;
    let failedAttempts = 0;
    let everConnected = false;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        everConnected = true;
        failedAttempts = 0;
        setConnected(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = String(msg.type || '');

        if (type === 'welcome') {
          const id = String(msg.peerId || '');
          setPeerId(id);
          peerIdRef.current = id;
          return;
        }

        if (type === 'room:error') {
          setError(String(msg.message || 'Multiplayer room error'));
          return;
        }

        if (type === 'room:left') {
          setRoom(null);
          setFinishOrder([]);
          remotePeersRef.current.clear();
          aiPeersRef.current.clear();
          return;
        }

        if (type === 'room:state') {
          const nextRoom = msg.room as RoomState;
          setRoom(nextRoom);
          setFinishOrder(nextRoom.finishOrder || []);
          setError(null);

          const activeIds = new Set(nextRoom.players.map((p) => p.peerId));
          for (const key of remotePeersRef.current.keys()) {
            if (!activeIds.has(key)) {
              remotePeersRef.current.delete(key);
            }
          }
          return;
        }

        if (type === 'race:start') {
          const nextRoom = msg.room as RoomState;
          remotePeersRef.current.clear();
          aiPeersRef.current.clear();
          setFinishOrder([]);
          setRoom(nextRoom);
          setError(null);
          onRaceStartRef.current?.(nextRoom);
          return;
        }

        if (type === 'race:peers') {
          const peers = (msg.peers as RemotePeerSnapshot[]) || [];
          const now = performance.now();
          for (const p of peers) {
            if (p.peerId === peerIdRef.current) continue;
            remotePeersRef.current.set(p.peerId, { ...p, updatedAt: now });
          }
          if (Array.isArray(msg.aiPeers)) {
            for (const ai of msg.aiPeers as AiPeerSnapshot[]) {
              aiPeersRef.current.set(ai.id, ai);
            }
          }
          return;
        }

        if (type === 'race:finishOrder') {
          setFinishOrder((msg.finishOrder as FinishOrderEntry[]) || []);
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnected(false);
        wsRef.current = null;
        failedAttempts += 1;
        // On static CDN deployments without a WebSocket server, stop polling after 2 failed probes
        if (!everConnected && failedAttempts >= 2) {
          return;
        }
        reconnectTimer = window.setTimeout(connect, everConnected ? 2500 : 3500);
      };

      ws.onerror = () => {
        // Closed handler handles graceful retry/backoff
      };
    };

    const host = window.location.hostname.toLowerCase();
    const hasInviteRoom = Boolean(new URLSearchParams(window.location.search).get('room'));
    const isStaticCdnHost =
      host.includes('gamemonetize.') ||
      host.includes('gamedistribution.com') ||
      host.includes('crazygames.') ||
      host.endsWith('.vercel.app') ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.github.io');

    if (!isStaticCdnHost || hasInviteRoom) {
      connect();
    }

    return () => {
      disposed = true;
      window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const sendRaw = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const createRoom = useCallback(
    (opts: {
      driverName: string;
      carId: string;
      upgradeLevel: number;
      weather: CircuitWeather;
      mapId: string;
      laps: number;
      customMap?: CustomMapSpec | null;
      fillWithAi?: boolean;
    }) => {
      setError(null);
      sendRaw({ type: 'room:create', fillWithAi: true, ...opts });
    },
    [sendRaw],
  );

  const joinRoom = useCallback(
    (
      roomId: string,
      opts: { driverName: string; carId: string; upgradeLevel: number },
    ) => {
      const cleaned = roomId.trim().toUpperCase();
      if (!cleaned) {
        setError('Enter a Peer ID (e.g. PEER-ABCD) to join a 4-player room.');
        return;
      }
      setError(null);
      sendRaw({ type: 'room:join', roomId: cleaned, ...opts });
    },
    [sendRaw],
  );

  const updateRoomPlayer = useCallback(
    (patch: {
      driverName?: string;
      carId?: string;
      upgradeLevel?: number;
      weather?: CircuitWeather;
      mapId?: string;
      laps?: number;
      customMap?: CustomMapSpec | null;
      fillWithAi?: boolean;
    }) => {
      sendRaw({ type: 'room:update', ...patch });
    },
    [sendRaw],
  );

  const leaveRoom = useCallback(() => {
    sendRaw({ type: 'room:leave' });
    setRoom(null);
    setFinishOrder([]);
    remotePeersRef.current.clear();
    aiPeersRef.current.clear();
  }, [sendRaw]);

  const startMultiplayerRace = useCallback(() => {
    sendRaw({ type: 'race:start' });
  }, [sendRaw]);

  const emitRaceState = useCallback(
    (payload: EmitRaceStatePayload) => {
      sendRaw({ type: 'race:state', ...payload });
    },
    [sendRaw],
  );

  const resetLobby = useCallback(() => {
    sendRaw({ type: 'race:resetLobby' });
  }, [sendRaw]);

  const fetchOpenRooms = useCallback(async () => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase();
      const isStaticHost =
        host.includes('gamemonetize.') ||
        host.includes('gamedistribution.com') ||
        host.includes('crazygames.') ||
        host.endsWith('.vercel.app') ||
        host.endsWith('.netlify.app') ||
        host.endsWith('.github.io');
      if (isStaticHost && !wsRef.current) {
        setOpenRooms([]);
        return;
      }
    }
    try {
      const res = await fetch('./api/rooms');
      if (!res.ok) return;
      const data = (await res.json()) as { rooms?: OpenRoomSummary[] };
      setOpenRooms(data.rooms || []);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  return {
    connected,
    peerId,
    room,
    finishOrder,
    openRooms,
    remotePeersRef,
    aiPeersRef,
    error,
    clearError: () => setError(null),
    createRoom,
    joinRoom,
    updateRoomPlayer,
    leaveRoom,
    startMultiplayerRace,
    emitRaceState,
    resetLobby,
    fetchOpenRooms,
  };
}
