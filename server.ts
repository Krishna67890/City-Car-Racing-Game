import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = 3000;
const HOST = '0.0.0.0';
const MAX_ROOM_PLAYERS = 4;

type WeatherMode = 'day' | 'night' | 'overcast' | 'cyberpunk';

interface SharedCustomMap {
  id: string;
  name: string;
  description?: string;
  roadHalfWidth: number;
  points: Array<[number, number]>;
  defaultLaps?: number;
  hasWater?: boolean;
  sourceType: 'json' | 'geojson' | 'gpx' | 'model3d' | 'url';
}

const AI_DRIVER_POOL = [
  'Krishna Patil',
  'Krutika Sonawne',
  'Girish Sonar',
  'Arti Shinde',
];

const AI_CAR_POOL = [
  'ApexGTR',
  'ValkyrieRS',
  'Lagoon',
  'Zegato',
  'Diesel',
  'Thunder',
  'PhantomV12',
  'SolarisEvo',
];

interface RoomPlayer {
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

interface AiOpponentConfig {
  id: string;
  slot: number;
  driverName: string;
  carId: string;
  baseSpeed: number;
  finished: boolean;
}

interface Room {
  roomId: string;
  hostPeerId: string;
  weather: WeatherMode;
  mapId: string;
  laps: number;
  customMap: SharedCustomMap | null;
  fillWithAi: boolean;
  raceStarted: boolean;
  countdownStartAt: number;
  players: Map<string, RoomPlayer>;
  aiOpponents: AiOpponentConfig[];
  finishOrder: Array<{
    peerId: string;
    driverName: string;
    carId: string;
    finishTime: number;
    position: number;
    isAi?: boolean;
  }>;
}

interface ClientConn {
  peerId: string;
  ws: WebSocket;
  roomId: string | null;
}

function generatePeerId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PEER-${suffix}`;
}

function sanitizeCustomMap(raw: unknown): SharedCustomMap | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.points) || obj.points.length < 4) return null;
  const points: Array<[number, number]> = [];
  for (const pt of obj.points.slice(0, 64)) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const x = Number(pt[0]);
      const z = Number(pt[1]);
      if (Number.isFinite(x) && Number.isFinite(z)) {
        points.push([Math.max(-2000, Math.min(2000, x)), Math.max(-2000, Math.min(2000, z))]);
      }
    }
  }
  if (points.length < 4) return null;
  return {
    id: String(obj.id || 'custom_shared').slice(0, 40),
    name: String(obj.name || 'Imported Circuit').slice(0, 32),
    description: typeof obj.description === 'string' ? obj.description.slice(0, 80) : undefined,
    roadHalfWidth: Math.max(7.5, Math.min(14, Number(obj.roadHalfWidth) || 9.6)),
    points,
    defaultLaps: Math.max(1, Math.min(6, Math.round(Number(obj.defaultLaps) || 3))),
    hasWater: Boolean(obj.hasWater),
    sourceType: 'json',
  };
}

function buildAiOpponentsForRoom(room: Room): AiOpponentConfig[] {
  const occupiedSlots = new Set(Array.from(room.players.values()).map((p) => p.slot));
  const usedNames = new Set(
    Array.from(room.players.values()).map((p) => p.driverName.trim().toLowerCase()),
  );
  const availableNames = AI_DRIVER_POOL.filter((n) => !usedNames.has(n.toLowerCase()));
  const usedCars = new Set(Array.from(room.players.values()).map((p) => p.carId));
  const availableCars = AI_CAR_POOL.filter((c) => !usedCars.has(c));

  const aiList: AiOpponentConfig[] = [];
  let aiIdx = 0;
  for (let slot = 0; slot < MAX_ROOM_PLAYERS; slot++) {
    if (occupiedSlots.has(slot)) continue;
    const driverName =
      availableNames[aiIdx] ?? `${AI_DRIVER_POOL[slot % AI_DRIVER_POOL.length]} (AI)`;
    const carId = availableCars[aiIdx % availableCars.length] ?? AI_CAR_POOL[slot % AI_CAR_POOL.length];
    aiList.push({
      id: `ai_${slot}`,
      slot,
      driverName,
      carId,
      baseSpeed: 42.5 - slot * 1.15,
      finished: false,
    });
    aiIdx++;
  }
  return aiList;
}

function serializeRoom(room: Room) {
  return {
    roomId: room.roomId,
    hostPeerId: room.hostPeerId,
    weather: room.weather,
    mapId: room.mapId,
    laps: room.laps,
    customMap: room.customMap,
    fillWithAi: room.fillWithAi,
    raceStarted: room.raceStarted,
    countdownStartAt: room.countdownStartAt,
    maxPlayers: MAX_ROOM_PLAYERS,
    aiOpponents: room.aiOpponents,
    finishOrder: room.finishOrder,
    players: Array.from(room.players.values()).sort((a, b) => a.slot - b.slot),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const clients = new Map<string, ClientConn>();
  const rooms = new Map<string, Room>();

  const sendTo = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastRoom = (room: Room, payload: unknown, exceptPeerId?: string) => {
    for (const player of room.players.values()) {
      if (exceptPeerId && player.peerId === exceptPeerId) continue;
      const client = clients.get(player.peerId);
      if (client) sendTo(client.ws, payload);
    }
  };

  const removePlayerFromRoom = (peerId: string) => {
    const client = clients.get(peerId);
    if (!client || !client.roomId) return;
    const room = rooms.get(client.roomId);
    client.roomId = null;
    if (!room) return;

    room.players.delete(peerId);
    if (room.players.size === 0) {
      rooms.delete(room.roomId);
      return;
    }

    if (room.hostPeerId === peerId) {
      const nextHost = Array.from(room.players.values()).sort((a, b) => a.slot - b.slot)[0];
      if (nextHost) {
        nextHost.isHost = true;
        room.hostPeerId = nextHost.peerId;
      }
    }

    broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
  };

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => !r.raceStarted && r.players.size < MAX_ROOM_PLAYERS)
      .map((r) => {
        const host = r.players.get(r.hostPeerId);
        return {
          roomId: r.roomId,
          hostName: host?.driverName ?? r.hostPeerId,
          playerCount: r.players.size,
          maxPlayers: MAX_ROOM_PLAYERS,
          weather: r.weather,
          mapId: r.mapId,
          mapName: r.customMap?.name || r.mapId,
          laps: r.laps,
        };
      });
    res.json({ rooms: list });
  });

  const ALLOWED_LEADERBOARD_CATEGORIES = new Set([
    'fastest_lap',
    'best_race',
    'total_wins',
    'total_distance',
  ]);

  const formatScoreLabel = (category: string, score: number): string => {
    if (category === 'fastest_lap' || category === 'best_race') {
      const sec = Math.max(0, score / 1000);
      const mins = Math.floor(sec / 60);
      const rem = (sec - mins * 60).toFixed(2).padStart(5, '0');
      return `${String(mins).padStart(2, '0')}:${rem}`;
    }
    if (category === 'total_wins') {
      return `${Math.round(score)} Wins`;
    }
    return `${(score / 1000).toFixed(2)} km`;
  };

  app.get('/api/leaderboards', async (req, res) => {
    const rawCat = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const category = ALLOWED_LEADERBOARD_CATEGORIES.has(rawCat) ? rawCat : 'fastest_lap';
    const apiKey = process.env.CRAZYGAMES_LEADERBOARD_API_KEY?.trim();
    const gameId = process.env.CRAZYGAMES_GAME_ID?.trim();

    if (!apiKey || !gameId) {
      res.json({
        configured: false,
        source: 'unconfigured',
        message:
          'Global Leaderboards require CRAZYGAMES_GAME_ID and CRAZYGAMES_LEADERBOARD_API_KEY configured on the backend server or enabled in the CrazyGames Developer Portal.',
        entries: [],
      });
      return;
    }

    try {
      const endpoint = new URL('https://leaderboard.crazygames.com/leaderboard/scores');
      endpoint.searchParams.set('gameId', gameId);
      endpoint.searchParams.set('category', category);
      endpoint.searchParams.set('limit', '20');

      const upstream = await fetch(endpoint.toString(), {
        headers: {
          'X-API-Key': apiKey,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4000),
      });

      if (!upstream.ok) {
        res.json({
          configured: true,
          source: 'crazygames-api',
          message: `CrazyGames Leaderboard service responded with status ${upstream.status}.`,
          entries: [],
        });
        return;
      }

      const payload = (await upstream.json()) as {
        scores?: Array<{ rank?: number; username?: string; score?: number }>;
      };
      const entries = Array.isArray(payload.scores)
        ? payload.scores.slice(0, 20).map((row, idx) => ({
            rank: typeof row.rank === 'number' ? row.rank : idx + 1,
            playerName: String(row.username || 'Driver').slice(0, 24),
            scoreLabel: formatScoreLabel(category, Number(row.score) || 0),
          }))
        : [];

      res.json({
        configured: true,
        source: 'crazygames-api',
        message: 'Live CrazyGames seasonal rankings.',
        entries,
      });
    } catch {
      res.json({
        configured: true,
        source: 'crazygames-api',
        message: 'CrazyGames Leaderboard API temporarily unreachable.',
        entries: [],
      });
    }
  });

  app.post('/api/leaderboards/submit', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawCat = typeof body.category === 'string' ? body.category.trim() : '';
    const rawName = typeof body.playerName === 'string' ? body.playerName.trim() : '';
    const score = Number(body.score);

    if (
      !ALLOWED_LEADERBOARD_CATEGORIES.has(rawCat) ||
      !rawName ||
      rawName.length > 32 ||
      !Number.isFinite(score) ||
      score <= 0 ||
      score > 100_000_000
    ) {
      res.status(400).json({ ok: false, error: 'Invalid leaderboard score payload.' });
      return;
    }

    const apiKey = process.env.CRAZYGAMES_LEADERBOARD_API_KEY?.trim();
    const gameId = process.env.CRAZYGAMES_GAME_ID?.trim();
    if (!apiKey || !gameId) {
      res.json({ ok: false, configured: false });
      return;
    }

    try {
      const upstream = await fetch('https://leaderboard.crazygames.com/leaderboard/scores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify({
          gameId,
          category: rawCat,
          username: rawName.slice(0, 24),
          score: Math.round(score),
        }),
        signal: AbortSignal.timeout(4000),
      });
      res.json({ ok: upstream.ok, configured: true });
    } catch {
      res.status(502).json({ ok: false, configured: true });
    }
  });

  wss.on('connection', (ws) => {
    let peerId = generatePeerId();
    while (clients.has(peerId)) {
      peerId = generatePeerId();
    }

    const conn: ClientConn = { peerId, ws, roomId: null };
    clients.set(peerId, conn);
    sendTo(ws, { type: 'welcome', peerId });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        removePlayerFromRoom(peerId);
        const weather: WeatherMode =
          msg.weather === 'night' || msg.weather === 'overcast' || msg.weather === 'cyberpunk'
            ? msg.weather
            : 'day';
        const mapId = String(msg.mapId || 'downtown_gp').slice(0, 48);
        const laps = Math.max(1, Math.min(6, Math.round(Number(msg.laps) || 3)));
        const customMap = sanitizeCustomMap(msg.customMap);
        const roomId = peerId;
        const player: RoomPlayer = {
          peerId,
          slot: 0,
          driverName: String(msg.driverName || 'Krishna Patil').slice(0, 24),
          carId: String(msg.carId || 'Fury'),
          upgradeLevel: Math.max(0, Math.min(5, Number(msg.upgradeLevel) || 0)),
          ready: true,
          isHost: true,
          x: 0,
          z: 0,
          yaw: 0,
          speedMs: 0,
          steerAngle: 0,
          boosting: false,
          lap: 1,
          progress: 0,
          finished: false,
          finishTime: 0,
          topSpeedKmh: 0,
        };
        const room: Room = {
          roomId,
          hostPeerId: peerId,
          weather,
          mapId: customMap ? customMap.id : mapId,
          laps,
          customMap,
          fillWithAi: true,
          raceStarted: false,
          countdownStartAt: 0,
          players: new Map([[peerId, player]]),
          aiOpponents: [],
          finishOrder: [],
        };
        rooms.set(roomId, room);
        conn.roomId = roomId;
        sendTo(ws, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:join') {
        const targetId = String(msg.roomId || '').trim().toUpperCase();
        const room = rooms.get(targetId);
        if (!room) {
          sendTo(ws, {
            type: 'room:error',
            message: `No 4-player room found for Peer ID "${targetId}".`,
          });
          return;
        }
        if (room.raceStarted) {
          sendTo(ws, {
            type: 'room:error',
            message: 'This room has already started its race.',
          });
          return;
        }
        if (room.players.size >= MAX_ROOM_PLAYERS && !room.players.has(peerId)) {
          sendTo(ws, {
            type: 'room:error',
            message: 'Room is full (4/4 players).',
          });
          return;
        }

        if (conn.roomId && conn.roomId !== targetId) {
          removePlayerFromRoom(peerId);
        }

        const usedSlots = new Set(Array.from(room.players.values()).map((p) => p.slot));
        let slot = 0;
        while (usedSlots.has(slot) && slot < MAX_ROOM_PLAYERS) slot++;

        const player: RoomPlayer = {
          peerId,
          slot,
          driverName: String(msg.driverName || 'Krutika Sonawne').slice(0, 24),
          carId: String(msg.carId || 'Diesel'),
          upgradeLevel: Math.max(0, Math.min(5, Number(msg.upgradeLevel) || 0)),
          ready: true,
          isHost: room.hostPeerId === peerId,
          x: 0,
          z: 0,
          yaw: 0,
          speedMs: 0,
          steerAngle: 0,
          boosting: false,
          lap: 1,
          progress: 0,
          finished: false,
          finishTime: 0,
          topSpeedKmh: 0,
        };
        room.players.set(peerId, player);
        conn.roomId = targetId;
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:update') {
        if (!conn.roomId) return;
        const room = rooms.get(conn.roomId);
        if (!room) return;
        const player = room.players.get(peerId);
        if (!player) return;

        if (typeof msg.driverName === 'string') {
          player.driverName = msg.driverName.trim().slice(0, 24) || player.driverName;
        }
        if (typeof msg.carId === 'string') {
          player.carId = msg.carId;
        }
        if (typeof msg.upgradeLevel === 'number') {
          player.upgradeLevel = Math.max(0, Math.min(5, msg.upgradeLevel));
        }
        if (typeof msg.ready === 'boolean') {
          player.ready = msg.ready;
        }
        if (player.isHost) {
          if (
            msg.weather === 'day' ||
            msg.weather === 'night' ||
            msg.weather === 'overcast' ||
            msg.weather === 'cyberpunk'
          ) {
            room.weather = msg.weather;
          }
          if (typeof msg.laps === 'number' && Number.isFinite(msg.laps)) {
            room.laps = Math.max(1, Math.min(6, Math.round(msg.laps)));
          }
          if ('customMap' in msg) {
            room.customMap = sanitizeCustomMap(msg.customMap);
          }
          if (typeof msg.mapId === 'string' && msg.mapId.trim()) {
            room.mapId = msg.mapId.trim().slice(0, 48);
            if (!room.customMap || room.customMap.id !== room.mapId) {
              if (!('customMap' in msg)) {
                room.customMap = null;
              }
            }
          }
          room.fillWithAi = true;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:leave') {
        removePlayerFromRoom(peerId);
        sendTo(ws, { type: 'room:left' });
        return;
      }

      if (type === 'race:start') {
        if (!conn.roomId) return;
        const room = rooms.get(conn.roomId);
        if (!room || room.hostPeerId !== peerId) return;

        room.fillWithAi = true;
        room.raceStarted = true;
        room.countdownStartAt = Date.now();
        room.finishOrder = [];
        for (const p of room.players.values()) {
          p.finished = false;
          p.finishTime = 0;
          p.lap = 1;
          p.progress = 0;
          p.speedMs = 0;
          p.boosting = false;
        }
        room.aiOpponents = buildAiOpponentsForRoom(room);
        broadcastRoom(room, { type: 'race:start', room: serializeRoom(room) });
        return;
      }

      if (type === 'race:state') {
        if (!conn.roomId) return;
        const room = rooms.get(conn.roomId);
        if (!room || !room.raceStarted) return;
        const p = room.players.get(peerId);
        if (!p) return;

        p.x = Number(msg.x) || 0;
        p.z = Number(msg.z) || 0;
        p.yaw = Number(msg.yaw) || 0;
        p.speedMs = Number(msg.speedMs) || 0;
        p.steerAngle = Number(msg.steerAngle) || 0;
        p.boosting = Boolean(msg.boosting);
        p.lap = Math.max(1, Math.min(room.laps, Number(msg.lap) || 1));
        p.progress = Number(msg.progress) || 0;
        p.topSpeedKmh = Math.max(p.topSpeedKmh, Number(msg.topSpeedKmh) || 0);

        let finishOrderUpdated = false;

        if (msg.finished === true && !p.finished) {
          p.finished = true;
          p.finishTime = Number(msg.finishTime) || 0;
          if (!room.finishOrder.some((f) => f.peerId === peerId)) {
            room.finishOrder.push({
              peerId,
              driverName: p.driverName,
              carId: p.carId,
              finishTime: p.finishTime,
              position: room.finishOrder.length + 1,
            });
            finishOrderUpdated = true;
          }
        }

        let aiSnapshot: unknown[] | undefined;
        if (peerId === room.hostPeerId && Array.isArray(msg.aiStates)) {
          aiSnapshot = msg.aiStates;
          for (const rawAi of msg.aiStates as Array<Record<string, unknown>>) {
            const aiId = String(rawAi.id || '');
            const aiMeta = room.aiOpponents.find((a) => a.id === aiId);
            if (aiMeta && rawAi.finished === true && !aiMeta.finished) {
              aiMeta.finished = true;
              if (!room.finishOrder.some((f) => f.peerId === aiId)) {
                room.finishOrder.push({
                  peerId: aiId,
                  driverName: aiMeta.driverName,
                  carId: aiMeta.carId,
                  finishTime: Number(rawAi.finishTime) || 0,
                  position: room.finishOrder.length + 1,
                  isAi: true,
                });
                finishOrderUpdated = true;
              }
            }
          }
        }

        if (finishOrderUpdated) {
          broadcastRoom(room, {
            type: 'race:finishOrder',
            finishOrder: room.finishOrder,
          });
        }

        const snapshot = Array.from(room.players.values()).map((pl) => ({
          peerId: pl.peerId,
          slot: pl.slot,
          driverName: pl.driverName,
          carId: pl.carId,
          upgradeLevel: pl.upgradeLevel,
          x: pl.x,
          z: pl.z,
          yaw: pl.yaw,
          speedMs: pl.speedMs,
          steerAngle: pl.steerAngle,
          boosting: pl.boosting,
          lap: pl.lap,
          progress: pl.progress,
          finished: pl.finished,
          finishTime: pl.finishTime,
        }));

        broadcastRoom(
          room,
          { type: 'race:peers', peers: snapshot, aiPeers: aiSnapshot },
          peerId,
        );
        return;
      }

      if (type === 'race:resetLobby') {
        if (!conn.roomId) return;
        const room = rooms.get(conn.roomId);
        if (!room) return;
        if (room.hostPeerId === peerId) {
          room.raceStarted = false;
          room.finishOrder = [];
          room.aiOpponents = [];
          for (const pl of room.players.values()) {
            pl.finished = false;
            pl.finishTime = 0;
          }
          broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        }
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(peerId);
      clients.delete(peerId);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`[CityCarRacing] Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
