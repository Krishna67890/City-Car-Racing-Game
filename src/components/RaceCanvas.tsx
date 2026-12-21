import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAR_CATALOG,
  CarSpec,
  CircuitWeather,
  CustomMapSpec,
  DRIVER_NAMES,
  MapSpec,
  RaceMode,
} from '../data/carCatalog';
import { soundEngine } from '../audio/soundEngine';
import {
  AiPeerSnapshot,
  EmitRaceStatePayload,
  FinishOrderEntry,
  RemotePeerSnapshot,
  RoomState,
} from '../net/multiplayerClient';
import { CarRig } from '../three/carBuilder';
import { buildCityTrack } from '../three/cityTrack';
import { VerticalLoop } from '../three/stuntElements';
import { createUnityCarRig } from '../three/unityAssetLoader';
import {
  createRadialShadowTexture,
  createRenderer,
  createSmokeTexture,
  detectSoftwareWebGL,
  scheduleSoftwareFrame,
} from '../three/webglUtils';

export interface NameplateProjection {
  id: string;
  name: string;
  sublabel?: string;
  x: number;
  y: number;
  visible: boolean;
  isPlayer: boolean;
}

export interface MinimapDot {
  id: string;
  nx: number;
  ny: number;
  isPlayer: boolean;
  isRemote: boolean;
}

export interface LandingBannerInfo {
  text: string;
  points: number;
  quality: 'perfect' | 'clean' | 'rough';
}

export interface RaceTelemetry {
  countdownText: string | null;
  raceStarted: boolean;
  speedKmh: number;
  gear: number;
  rpm01: number;
  nitro01: number;
  boosting: boolean;
  currentLap: number;
  totalLaps: number;
  trackCoinsCollected: number;
  position: number;
  totalRacers: number;
  elapsedSeconds: number;
  currentLapTime: number;
  bestLapTime: number;
  lastLapTime: number;
  distanceMeters: number;
  raceMode: RaceMode;
  courseProgress01: number;
  stuntScore: number;
  airTime: number;
  jumpDistance: number;
  activeStuntText: string | null;
  comboCount: number;
  landingBanner: LandingBannerInfo | null;
  inLoop: boolean;
  nitroPickupToast: string | null;
  nameplates: NameplateProjection[];
  minimapTrack: Array<{ nx: number; ny: number }>;
  minimapDots: MinimapDot[];
}

export interface RaceFinishPayload {
  position: number;
  totalRacers: number;
  finishTime: number;
  bestLapTime: number;
  distanceMeters: number;
  cleanLaps: number;
  lapsCompleted: number;
  trackCoinsCollected: number;
  mapName: string;
  mapId: string;
  winnerName: string;
  topSpeedKmh: number;
  raceMode: RaceMode;
  opponentList: string[];
  standings: Array<{ name: string; position: number; isPlayer: boolean }>;
  stuntScore: number;
  longestJumpMeters: number;
  totalFlips: number;
  loopsCompleted: number;
  cratesBroken: number;
  boostsUsed: number;
}

export interface MobileControlInput {
  steer: number;
  throttle: number;
  brake: boolean;
  boost: boolean;
}

export interface MultiplayerRaceConfig {
  room: RoomState;
  localPeerId: string;
  remotePeersRef: React.MutableRefObject<Map<string, RemotePeerSnapshot>>;
  aiPeersRef: React.MutableRefObject<Map<string, AiPeerSnapshot>>;
  finishOrderRef: React.MutableRefObject<FinishOrderEntry[]>;
  onEmitRaceState: (payload: EmitRaceStatePayload) => void;
}

interface RaceCanvasProps {
  playerCar: CarSpec;
  upgradeLevel: number;
  customPaintHex?: string;
  playerName: string;
  selectedDriverIndex: number;
  mapSpec: MapSpec | CustomMapSpec;
  totalLaps: number;
  weather: CircuitWeather;
  raceMode: RaceMode;
  qualityLevel: number;
  cameraSensitivity: number;
  paused: boolean;
  raceRunId: number;
  mobileInputRef: React.MutableRefObject<MobileControlInput>;
  multiplayer?: MultiplayerRaceConfig | null;
  onRaceStart?: () => void;
  onTrackCoin?: (coinsPicked: number) => void;
  onTelemetry: (t: RaceTelemetry) => void;
  onFinish: (result: RaceFinishPayload) => void;
}

interface OpponentState {
  id: string;
  driverName: string;
  rig: CarRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
  pitch: number;
  yaw: number;
  speed: number;
  baseSpeed: number;
  steerAngle: number;
  waypointIndex: number;
  passedWaypoints: number;
  waypointAtLastLine: number;
  lapStarted: boolean;
  lapsCompleted: number;
  finished: boolean;
  finishTime: number;
  laneOffset: number;
  dodgeOffset: number;
  lastCrossingTime: number;
  lastSampleIdx: number;
}

interface RemoteCarState {
  peerId: string;
  driverName: string;
  rig: CarRig;
  x: number;
  z: number;
  yaw: number;
  speedMs: number;
  steerAngle: number;
  boosting: boolean;
  lap: number;
  progress: number;
  finished: boolean;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  active: boolean;
}

const GRID_SLOTS = [
  { back: -6, lat: 3.2, aiSpeed: 42.0 },
  { back: -10, lat: -3.2, aiSpeed: 40.6 },
  { back: -14, lat: 3.2, aiSpeed: 39.2 },
  { back: -18, lat: -3.2, aiSpeed: 38.0 },
];

const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const RaceCanvas: React.FC<RaceCanvasProps> = ({
  playerCar,
  upgradeLevel,
  customPaintHex,
  playerName,
  selectedDriverIndex,
  mapSpec,
  totalLaps,
  weather,
  raceMode,
  qualityLevel,
  cameraSensitivity,
  paused,
  raceRunId,
  mobileInputRef,
  multiplayer = null,
  onRaceStart,
  onTrackCoin,
  onTelemetry,
  onFinish,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  const camSensRef = useRef(cameraSensitivity);
  const telemetryCbRef = useRef(onTelemetry);
  const finishCbRef = useRef(onFinish);
  const coinCbRef = useRef(onTrackCoin);
  const raceStartCbRef = useRef(onRaceStart);
  const mpConfigRef = useRef(multiplayer);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    camSensRef.current = cameraSensitivity;
  }, [cameraSensitivity]);

  useEffect(() => {
    telemetryCbRef.current = onTelemetry;
    finishCbRef.current = onFinish;
    coinCbRef.current = onTrackCoin;
    raceStartCbRef.current = onRaceStart;
  }, [onTelemetry, onFinish, onTrackCoin, onRaceStart]);

  useEffect(() => {
    mpConfigRef.current = multiplayer;
  }, [multiplayer]);

  const mpRoomId = multiplayer?.room.roomId ?? '';
  const mpStartAt = multiplayer?.room.countdownStartAt ?? 0;
  const lapGoal = Math.max(1, Math.min(6, Math.round(totalLaps || 3)));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createRenderer(container, isSoftwareGl, qualityLevel);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      1100,
    );

    const mp = mpConfigRef.current;
    const effectiveWeather = mp ? mp.room.weather : weather;
    const isCyberpunkEnv =
      effectiveWeather === 'cyberpunk' ||
      Boolean(mapSpec.isCyberpunk) ||
      mapSpec.id === 'cyberpunk_city';
    const isDarkLighting = effectiveWeather === 'night' || isCyberpunkEnv;

    const track = buildCityTrack(
      scene,
      renderer,
      mapSpec,
      effectiveWeather,
      maxAniso,
      isSoftwareGl,
    );
    const shadowTex = createRadialShadowTexture();
    const smokeTex = createSmokeTexture();

    // Compute normalized minimap track coordinates once
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of track.samples) {
      if (s.position.x < minX) minX = s.position.x;
      if (s.position.x > maxX) maxX = s.position.x;
      if (s.position.z < minZ) minZ = s.position.z;
      if (s.position.z > maxZ) maxZ = s.position.z;
    }
    const mapPad = 24;
    const mapSpan = Math.max(maxX - minX, maxZ - minZ) + mapPad * 2;
    const mapCenterX = (minX + maxX) * 0.5;
    const mapCenterZ = (minZ + maxZ) * 0.5;
    const toMinimap = (wx: number, wz: number) => ({
      nx: 50 + ((wx - mapCenterX) / mapSpan) * 86,
      ny: 50 + ((wz - mapCenterZ) / mapSpan) * 86,
    });
    const minimapTrack = track.samples
      .filter((_, idx) => idx % 4 === 0)
      .map((s) => toMinimap(s.position.x, s.position.z));

    const startSample = track.samples[0];
    const startYaw = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);

    // Player stats + upgrade scaling
    const maxSpeedKmh = THREE.MathUtils.lerp(154, 228, playerCar.speed / 100) + upgradeLevel * 4.5;
    const maxSpeedMs = maxSpeedKmh / 3.6;
    const accelMs2 = THREE.MathUtils.lerp(15, 25, playerCar.acceleration / 100) + upgradeLevel * 1.5;
    const brakeDecel = THREE.MathUtils.lerp(25, 39, playerCar.braking / 100) + upgradeLevel * 1.5;
    const maxSteerRate = THREE.MathUtils.lerp(1.48, 2.3, playerCar.handling / 100);
    const gripFactor = THREE.MathUtils.lerp(0.86, 1.2, playerCar.handling / 100);

    const localRoomPlayer = mp?.room.players.find((p) => p.peerId === mp.localPeerId);
    const localSlot = localRoomPlayer ? localRoomPlayer.slot % GRID_SLOTS.length : 0;
    const localGrid = GRID_SLOTS[localSlot];
    const isMpHost = !mp || mp.room.hostPeerId === mp.localPeerId;

    const playerRig = createUnityCarRig(
      playerCar,
      shadowTex,
      isSoftwareGl,
      maxAniso,
      upgradeLevel,
      customPaintHex,
    );
    scene.add(playerRig.root);

    // Dual Realistic Headlight SpotLight + Beam Cones in Night & Cyberpunk modes
    const extraDisposables: Array<{ dispose: () => void }> = [];
    if (isDarkLighting) {
      playerRig.headLightsMat.emissiveIntensity = 3.2;
      if (!isSoftwareGl) {
        [-0.65, 0.65].forEach((lx) => {
          const spot = new THREE.SpotLight(
            isCyberpunkEnv ? 0xe0f7ff : 0xfefce8,
            isCyberpunkEnv ? 58 : 52,
            95,
            Math.PI / 5.2,
            0.48,
            1.25,
          );
          spot.position.set(lx, 0.82, -1.95);
          const target = new THREE.Object3D();
          target.position.set(lx * 1.1, 0.1, -28);
          playerRig.root.add(spot, target);
          spot.target = target;
        });
      }
      const beamGeo = new THREE.ConeGeometry(2.3, 13, 14, 1, true);
      beamGeo.rotateX(Math.PI / 2);
      beamGeo.translate(0, 0, -8.5);
      const beamMat = new THREE.MeshBasicMaterial({
        color: isCyberpunkEnv ? 0xa5f3fc : 0xfef9c3,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      extraDisposables.push(beamGeo, beamMat);
      [-0.65, 0.65].forEach((lx) => {
        const cone = new THREE.Mesh(beamGeo, beamMat);
        cone.position.set(lx, 0.65, -0.3);
        playerRig.root.add(cone);
      });
    }

    const playerStart = startSample.position
      .clone()
      .addScaledVector(startSample.tangent, localGrid.back)
      .addScaledVector(startSample.right, localGrid.lat);

    const playerState = {
      x: playerStart.x,
      y: 0,
      z: playerStart.z,
      vy: 0,
      grounded: true,
      yaw: startYaw,
      vx: 0,
      vz: 0,
      speedMs: 0,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      nitro01: 1.0,
      boosting: false,
      turboTimer: 0,
      airTime: 0,
      airStartX: playerStart.x,
      airStartZ: playerStart.z,
      jumpDistance: 0,
      flipAngle: 0,
      barrelAngle: 0,
      flipsThisJump: 0,
      barrelsThisJump: 0,
      inLoop: false,
      loopRef: null as VerticalLoop | null,
      loopProgress: 0,
      loopDuration: 1.85,
      loopTheta: 0,
      loopCooldown: 0,
      bumpyOffset: 0,
      stuntScore: 0,
      comboCount: 1,
      comboTimer: 0,
      longestJumpMeters: 0,
      totalFlips: 0,
      loopsCompleted: 0,
      cratesBroken: 0,
      boostsUsed: 0,
      activeStuntText: null as string | null,
      landingBanner: null as LandingBannerInfo | null,
      landingBannerTimer: 0,
      nitroPickupToast: null as string | null,
      nitroPickupToastTimer: 0,
      lapStarted: false,
      lapsCompleted: 0,
      checkpointIdx: 0,
      lastCrossingTime: -10,
      lapStartElapsed: 0,
      bestLapTime: 0,
      lastLapTime: 0,
      distanceMeters: 0,
      lapHadImpact: false,
      cleanLaps: 0,
      highestSpeedKmh: 0,
      trackCoinsCollected: 0,
      lastSampleIdx: 0,
      finished: false,
    };

    const checkpoints: THREE.Vector3[] = [];
    for (let i = 1; i <= track.checkpointCount; i++) {
      const idx = Math.floor((i * track.samples.length) / (track.checkpointCount + 1));
      checkpoints.push(track.samples[idx].position.clone());
    }

    // Remote Peer Cars
    const remoteCars: RemoteCarState[] = [];
    const occupiedSlots = new Set<number>([localSlot]);

    if (mp) {
      for (const rp of mp.room.players) {
        if (rp.peerId === mp.localPeerId) continue;
        const slotIdx = rp.slot % GRID_SLOTS.length;
        occupiedSlots.add(slotIdx);
        const grid = GRID_SLOTS[slotIdx];
        const carSpec =
          CAR_CATALOG.find((c) => c.id === rp.carId) || CAR_CATALOG[slotIdx % CAR_CATALOG.length];
        const rig = createUnityCarRig(
          carSpec,
          shadowTex,
          isSoftwareGl,
          maxAniso,
          rp.upgradeLevel || 0,
        );
        if (isDarkLighting) rig.headLightsMat.emissiveIntensity = 2.8;
        scene.add(rig.root);

        const pos = startSample.position
          .clone()
          .addScaledVector(startSample.tangent, grid.back)
          .addScaledVector(startSample.right, grid.lat);

        remoteCars.push({
          peerId: rp.peerId,
          driverName: rp.driverName,
          rig,
          x: pos.x,
          z: pos.z,
          yaw: startYaw,
          speedMs: 0,
          steerAngle: 0,
          boosting: false,
          lap: 1,
          progress: 0,
          finished: false,
        });
      }
    }

    // Fill remaining grid slots with CPU drivers (Time Trial & Practice run solo when not in MP)
    const isSoloMode = !mp && (raceMode === 'trial' || raceMode === 'practice');
    const opponents: OpponentState[] = [];
    if (mp && mp.room.aiOpponents && mp.room.aiOpponents.length > 0) {
      mp.room.aiOpponents.forEach((aiCfg) => {
        const slotIdx = aiCfg.slot % GRID_SLOTS.length;
        const g = GRID_SLOTS[slotIdx];
        const spec =
          CAR_CATALOG.find((c) => c.id === aiCfg.carId) ||
          CAR_CATALOG[(slotIdx + 1) % CAR_CATALOG.length];
        const rig = createUnityCarRig(spec, shadowTex, isSoftwareGl, maxAniso, 1);
        if (isDarkLighting) rig.headLightsMat.emissiveIntensity = 2.6;
        scene.add(rig.root);
        const pos = startSample.position
          .clone()
          .addScaledVector(startSample.tangent, g.back)
          .addScaledVector(startSample.right, g.lat);
        opponents.push({
          id: aiCfg.id,
          driverName: aiCfg.driverName,
          rig,
          x: pos.x,
          y: 0,
          z: pos.z,
          vy: 0,
          grounded: true,
          pitch: 0,
          yaw: startYaw,
          speed: 0,
          baseSpeed: aiCfg.baseSpeed || g.aiSpeed,
          steerAngle: 0,
          waypointIndex: 2,
          passedWaypoints: 0,
          waypointAtLastLine: 0,
          lapStarted: false,
          lapsCompleted: 0,
          finished: false,
          finishTime: 0,
          laneOffset: g.lat * 0.72,
          dodgeOffset: 0,
          lastCrossingTime: -10,
          lastSampleIdx: 0,
        });
      });
    } else if (!isSoloMode) {
      const playerCarIdx = Math.max(
        0,
        CAR_CATALOG.findIndex((c) => c.id === playerCar.id),
      );
      const usedDriverNames = new Set<string>([
        playerName.toLowerCase(),
        ...remoteCars.map((r) => r.driverName.toLowerCase()),
      ]);
      const availableDrivers = DRIVER_NAMES.filter((d) => !usedDriverNames.has(d.toLowerCase()));
      const champPaceBoost = raceMode === 'championship' ? 1.6 : 0;
      let aiIdx = 0;
      for (let slotIdx = 0; slotIdx < GRID_SLOTS.length; slotIdx++) {
        if (occupiedSlots.has(slotIdx)) continue;
        const spec = CAR_CATALOG[(playerCarIdx + aiIdx + 1) % CAR_CATALOG.length];
        const rig = createUnityCarRig(spec, shadowTex, isSoftwareGl, maxAniso, 1);
        if (isDarkLighting) rig.headLightsMat.emissiveIntensity = 2.6;
        scene.add(rig.root);
        const g = GRID_SLOTS[slotIdx];
        const pos = startSample.position
          .clone()
          .addScaledVector(startSample.tangent, g.back)
          .addScaledVector(startSample.right, g.lat);
        const fallbackDriver = DRIVER_NAMES[(selectedDriverIndex + aiIdx + 1) % DRIVER_NAMES.length];
        const aiName = availableDrivers[aiIdx] ?? `${fallbackDriver} (AI)`;
        opponents.push({
          id: `ai_${slotIdx}`,
          driverName: aiName,
          rig,
          x: pos.x,
          y: 0,
          z: pos.z,
          vy: 0,
          grounded: true,
          pitch: 0,
          yaw: startYaw,
          speed: 0,
          baseSpeed: g.aiSpeed + champPaceBoost,
          steerAngle: 0,
          waypointIndex: 2,
          passedWaypoints: 0,
          waypointAtLastLine: 0,
          lapStarted: false,
          lapsCompleted: 0,
          finished: false,
          finishTime: 0,
          laneOffset: g.lat * 0.72,
          dodgeOffset: 0,
          lastCrossingTime: -10,
          lastSampleIdx: 0,
        });
        aiIdx++;
      }
    }

    const totalRacers = 1 + remoteCars.length + opponents.length;

    // Pooled Tire Drift Smoke Sprites
    const smokeParticles: SmokeParticle[] = [];
    const smokeMats: THREE.SpriteMaterial[] = [];
    const smokePoolSize = isSoftwareGl ? 10 : 28;
    for (let i = 0; i < smokePoolSize; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      smokeMats.push(mat);
      smokeParticles.push({
        sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.65,
        active: false,
      });
    }
    let smokeCursor = 0;
    const emitDriftSmoke = (wx: number, wz: number, yaw: number) => {
      const side = smokeCursor % 2 === 0 ? -0.82 : 0.82;
      const rx = Math.cos(yaw) * side + Math.sin(yaw) * 1.45;
      const rz = -Math.sin(yaw) * side + Math.cos(yaw) * 1.45;
      const p = smokeParticles[smokeCursor % smokeParticles.length];
      smokeCursor++;
      p.active = true;
      p.age = 0;
      p.life = 0.55;
      p.sprite.visible = true;
      p.sprite.position.set(wx + rx, 0.25, wz + rz);
      p.sprite.scale.set(0.7, 0.7, 0.7);
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = 1.2 + Math.random() * 0.7;
      p.vz = (Math.random() - 0.5) * 1.4;
      (p.sprite.material as THREE.SpriteMaterial).opacity = 0.45;
    };

    // Position all cars & camera cleanly on the starting grid before the first paint
    playerRig.root.position.set(playerState.x, 0, playerState.z);
    playerRig.root.rotation.y = playerState.yaw;
    remoteCars.forEach((rc) => {
      rc.rig.root.position.set(rc.x, 0, rc.z);
      rc.rig.root.rotation.y = rc.yaw;
    });
    opponents.forEach((opp) => {
      opp.rig.root.position.set(opp.x, 0, opp.z);
      opp.rig.root.rotation.y = opp.yaw;
    });

    camera.position.set(
      playerState.x + Math.sin(playerState.yaw) * 8.5,
      3.4,
      playerState.z + Math.cos(playerState.yaw) * 8.5,
    );
    camera.lookAt(playerState.x, 1.1, playerState.z);

    // Paint initial frame immediately so canvas is visible under the 4-3-2-1 countdown from Frame 0
    renderer.render(scene, camera);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const keys: Record<string, boolean> = {};
    const clearInputs = () => {
      for (const k of Object.keys(keys)) {
        keys[k] = false;
      }
      mobileInputRef.current.steer = 0;
      mobileInputRef.current.throttle = 0;
      mobileInputRef.current.brake = false;
      mobileInputRef.current.boost = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onVisibilityClear = () => {
      if (document.hidden) clearInputs();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibilityClear);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    soundEngine.startEngine();

    let countdownRemaining = 4.0;
    if (mp && mp.room.countdownStartAt > 0) {
      const elapsedSinceStart = THREE.MathUtils.clamp(
        (Date.now() - mp.room.countdownStartAt) / 1000,
        0,
        3.2,
      );
      countdownRemaining = Math.max(1.0, 4.0 - elapsedSinceStart);
    }

    let presentedFrames = 0;
    let lastBeepCeil = 5;
    let raceStarted = false;
    let raceElapsed = 0;
    let wallClockElapsed = 0;
    let goBannerTimer = 0;
    let lastHudEmit = -1;
    let lastCountdownSent: string | null = '';
    let lastNetEmit = -1;
    let lastSmokeEmit = -1;
    let lastImpactSound = -10;
    let cameraShake = 0;
    const earlierFinishers: string[] = [];
    const aiStatesBuffer: AiPeerSnapshot[] = [];

    const clock = new THREE.Clock();
    let frameId = 0;
    let timerId = 0;
    let disposed = false;

    const getSampleProgress = (x: number, z: number, laps: number, hintIdx?: number) => {
      const nearest = track.getNearestSample(x, z, hintIdx);
      return { progress: laps + nearest.t, index: nearest.index, t: nearest.t };
    };

    let lastTurboSound = -10;

    const tick = () => {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.045);
      wallClockElapsed += dt;
      const mpLive = mpConfigRef.current;

      const simulationActive = mpLive
        ? !playerState.finished
        : !pausedRef.current && !playerState.finished;

      if (!simulationActive) {
        clearInputs();
      }

      if (simulationActive) {
        // Animate track Coins & update moving streetlamp pools
        const pickedCoins = track.updateFrame(dt, playerState.x, playerState.z);
        if (pickedCoins > 0) {
          playerState.trackCoinsCollected += pickedCoins;
          soundEngine.playCoinPickup();
          coinCbRef.current?.(pickedCoins);
        }

        // Always tick stunt props (animated chevrons, nitro canisters, barriers, hammers, traffic)
        const stuntFx = track.stunts.updateFrame(
          dt,
          wallClockElapsed,
          playerState.x,
          playerState.y,
          playerState.z,
          playerState.lastSampleIdx,
        );

        if (!raceStarted) {
          // Wait until at least 2 painted WebGL frames before counting down 4-3-2-1
          if (presentedFrames >= 2) {
            countdownRemaining -= Math.min(dt, 0.034);
          }
          const ceilVal = Math.ceil(countdownRemaining);
          if (ceilVal < lastBeepCeil && ceilVal >= 1) {
            lastBeepCeil = ceilVal;
            soundEngine.playCountdownBeep(false);
          }
          if (countdownRemaining <= 0) {
            raceStarted = true;
            goBannerTimer = 1.0;
            soundEngine.playCountdownBeep(true);
            raceStartCbRef.current?.();
          }
        } else {
          raceElapsed += dt;
          if (goBannerTimer > 0) goBannerTimer = Math.max(0, goBannerTimer - dt);
          if (playerState.loopCooldown > 0) {
            playerState.loopCooldown = Math.max(0, playerState.loopCooldown - dt);
          }
          if (playerState.turboTimer > 0) {
            playerState.turboTimer = Math.max(0, playerState.turboTimer - dt);
          }
          if (playerState.comboTimer > 0) {
            playerState.comboTimer = Math.max(0, playerState.comboTimer - dt);
            if (playerState.comboTimer === 0 && playerState.grounded && !playerState.inLoop) {
              playerState.comboCount = 1;
            }
          }
          if (playerState.landingBannerTimer > 0) {
            playerState.landingBannerTimer = Math.max(0, playerState.landingBannerTimer - dt);
            if (playerState.landingBannerTimer === 0) {
              playerState.landingBanner = null;
            }
          }
          if (playerState.nitroPickupToastTimer > 0) {
            playerState.nitroPickupToastTimer = Math.max(0, playerState.nitroPickupToastTimer - dt);
            if (playerState.nitroPickupToastTimer === 0) {
              playerState.nitroPickupToast = null;
            }
          }
          playerState.bumpyOffset = stuntFx.bumpyFactor;
          cameraShake = THREE.MathUtils.damp(cameraShake, 0, 10, dt);

          const allowControl = !pausedRef.current;
          const mob = mobileInputRef.current;
          const kbThrottle = allowControl
            ? (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
              (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0)
            : 0;
          const kbSteer = allowControl
            ? (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) -
              (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0)
            : 0;
          const throttle = allowControl && Math.abs(mob.throttle) > 0.05 ? mob.throttle : kbThrottle;
          const rawSteer = allowControl && Math.abs(mob.steer) > 0.05 ? mob.steer : kbSteer;
          const handbrake = allowControl && (Boolean(keys['Space']) || mob.brake);
          const wantBoost =
            allowControl &&
            (Boolean(keys['ShiftLeft']) ||
              Boolean(keys['ShiftRight']) ||
              Boolean(keys['KeyN']) ||
              mob.boost);

          const isTurboActive = playerState.turboTimer > 0;
          const canBoost =
            (wantBoost && playerState.nitro01 > 0.04 && throttle >= 0) || isTurboActive;
          playerState.boosting = canBoost;
          if (wantBoost && playerState.nitro01 > 0.04 && throttle >= 0 && !isTurboActive) {
            playerState.nitro01 = Math.max(0, playerState.nitro01 - dt * 0.28);
          } else if (!canBoost) {
            playerState.nitro01 = Math.min(1, playerState.nitro01 + dt * 0.085);
          }
          playerRig.nitroFlames.forEach((fl) => {
            fl.visible = canBoost;
            if (canBoost) {
              const s = 0.85 + Math.random() * 0.45;
              fl.scale.set(1, 1, s);
            }
          });

          // Apply stunt element interactions (turbo pads, nitro canisters, crates, obstacles)
          if (stuntFx.hitTurbo) {
            playerState.turboTimer = 0.88;
            playerState.nitro01 = Math.min(1, playerState.nitro01 + 0.16);
            cameraShake = Math.max(cameraShake, 0.16);
            if (raceElapsed - lastTurboSound > 0.55) {
              lastTurboSound = raceElapsed;
              playerState.boostsUsed++;
              soundEngine.playUi('confirm');
              playerState.nitroPickupToast = 'TURBO BOOST!';
              playerState.nitroPickupToastTimer = 0.9;
            }
          }
          if (stuntFx.nitroPicked > 0) {
            playerState.nitro01 = Math.min(1, playerState.nitro01 + 0.38 * stuntFx.nitroPicked);
            playerState.boostsUsed += stuntFx.nitroPicked;
            soundEngine.playCoinPickup();
            playerState.nitroPickupToast = '+NITRO REFILLED!';
            playerState.nitroPickupToastTimer = 1.0;
          }
          if (stuntFx.cratesBroken > 0) {
            const pts = 100 * stuntFx.cratesBroken * playerState.comboCount;
            playerState.cratesBroken += stuntFx.cratesBroken;
            playerState.stuntScore += pts;
            playerState.comboTimer = 4.2;
            playerState.landingBanner = {
              text: 'SMASH!',
              points: pts,
              quality: 'clean',
            };
            playerState.landingBannerTimer = 1.15;
            cameraShake = Math.max(cameraShake, 0.24);
            soundEngine.playImpact(0.55);
          }
          if (stuntFx.zigZagBonus > 0 && !playerState.inLoop) {
            const pts = 125 * stuntFx.zigZagBonus * playerState.comboCount;
            playerState.stuntScore += pts;
            playerState.comboCount = Math.min(8, playerState.comboCount + 1);
            playerState.comboTimer = 4.5;
            playerState.nitro01 = Math.min(1, playerState.nitro01 + 0.08 * stuntFx.zigZagBonus);
            playerState.landingBanner = {
              text: 'ZIG-ZAG SLALOM!',
              points: pts,
              quality: 'perfect',
            };
            playerState.landingBannerTimer = 1.2;
            soundEngine.playCoinPickup();
          }
          if (stuntFx.obstacleImpact && !playerState.inLoop) {
            playerState.x += stuntFx.impactPushX;
            playerState.z += stuntFx.impactPushZ;
            playerState.vx *= 0.62;
            playerState.vz *= 0.62;
            playerState.comboCount = 1;
            playerState.comboTimer = 0;
            playerState.lapHadImpact = true;
            cameraShake = Math.max(cameraShake, 0.35);
            if (raceElapsed - lastImpactSound > 0.42) {
              lastImpactSound = raceElapsed;
              soundEngine.playImpact(Math.max(0.65, playerState.speedMs / 32));
            }
          }

          let nextForward = 0;
          let brakingNow = false;
          let speedRatio = 0;

          if (playerState.inLoop && playerState.loopRef) {
            // ===== FULL 360° VERTICAL LOOP RIDE =====
            const lp = playerState.loopRef;
            playerState.loopProgress += dt / playerState.loopDuration;
            playerState.activeStuntText = '360° VERTICAL LOOP';

            const u = Math.min(1, playerState.loopProgress);
            const theta = u * Math.PI * 2;
            playerState.loopTheta = theta;

            const cx = THREE.MathUtils.lerp(-lp.lateralDrift * 0.5, lp.lateralDrift * 0.5, u);
            const cy = lp.radius * (1 - Math.cos(theta));
            const cz = -lp.radius * Math.sin(theta);

            const cosY = Math.cos(lp.yaw);
            const sinY = Math.sin(lp.yaw);
            playerState.x = lp.entryX + cx * cosY + cz * sinY;
            playerState.y = cy;
            playerState.z = lp.entryZ - cx * sinY + cz * cosY;
            playerState.yaw = lp.yaw;
            playerState.grounded = false;
            playerState.roll = 0;
            playerState.speedMs = Math.max(playerState.speedMs, 38);
            nextForward = playerState.speedMs;
            speedRatio = Math.min(1.1, playerState.speedMs / maxSpeedMs);
            playerState.distanceMeters += playerState.speedMs * dt;

            playerRig.wheels.forEach((w) => {
              w.rotation.x -= (nextForward * dt) / 0.35;
            });

            if (playerState.loopProgress >= 1) {
              // Exit the 360° loop with momentum and award stunt points!
              playerState.inLoop = false;
              playerState.loopRef = null;
              playerState.loopTheta = 0;
              playerState.loopCooldown = 2.5;
              playerState.y = 0;
              playerState.vy = 0;
              playerState.grounded = true;
              playerState.turboTimer = Math.max(playerState.turboTimer, 0.7);
              playerState.vx = -Math.sin(playerState.yaw) * Math.max(playerState.speedMs, 36);
              playerState.vz = -Math.cos(playerState.yaw) * Math.max(playerState.speedMs, 36);

              const loopPts = 1000 * playerState.comboCount;
              playerState.stuntScore += loopPts;
              playerState.loopsCompleted++;
              playerState.comboCount = Math.min(8, playerState.comboCount + 1);
              playerState.comboTimer = 5.0;
              playerState.activeStuntText = null;
              playerState.landingBanner = {
                text: '360° LOOP COMPLETE!',
                points: loopPts,
                quality: 'perfect',
              };
              playerState.landingBannerTimer = 2.0;
              soundEngine.playUi('confirm');
              cameraShake = Math.max(cameraShake, 0.22);
            }
          } else {
            const fwdX = -Math.sin(playerState.yaw);
            const fwdZ = -Math.cos(playerState.yaw);
            const rightX = Math.cos(playerState.yaw);
            const rightZ = -Math.sin(playerState.yaw);

            const forwardVel = playerState.vx * fwdX + playerState.vz * fwdZ;
            const lateralVel = playerState.vx * rightX + playerState.vz * rightZ;

            const activeMaxSpeedMs = maxSpeedMs + (isTurboActive ? 12.5 : canBoost ? 7.5 : 0);
            const activeAccel = accelMs2 * (isTurboActive ? 1.55 : canBoost ? 1.32 : 1.0);

            nextForward = forwardVel;
            brakingNow =
              playerState.grounded && (handbrake || (throttle < -0.05 && forwardVel > 1.0));

            if (playerState.grounded) {
              if (handbrake) {
                nextForward = THREE.MathUtils.damp(nextForward, 0, 4.2, dt);
              } else if (throttle > 0.05 || canBoost) {
                const driveInput = canBoost ? 1 : throttle;
                const topScale = THREE.MathUtils.clamp((activeMaxSpeedMs - nextForward) / 14, 0, 1);
                nextForward += driveInput * activeAccel * topScale * dt;
              } else if (throttle < -0.05) {
                if (nextForward > 0.8) {
                  nextForward = Math.max(0, nextForward - brakeDecel * dt);
                } else {
                  nextForward = Math.max(
                    -maxSpeedMs * 0.35,
                    nextForward + throttle * accelMs2 * 0.65 * dt,
                  );
                }
              } else {
                nextForward = THREE.MathUtils.damp(nextForward, 0, 0.75, dt);
              }

              // Water splash adds light realistic drag
              if (stuntFx.inWaterSplash) {
                nextForward *= 1 - Math.min(0.28, dt * 0.85);
              }
            } else {
              // Mild aerodynamic drag while airborne
              nextForward *= 1 - dt * 0.08;
            }

            const nextLateral = playerState.grounded
              ? THREE.MathUtils.damp(lateralVel, 0, 5.8 * gripFactor, dt)
              : THREE.MathUtils.damp(lateralVel, 0, 0.6, dt);

            if (
              playerState.grounded &&
              (Math.abs(lateralVel) > 4.2 || (handbrake && playerState.speedMs > 9)) &&
              raceElapsed - lastSmokeEmit > 0.045
            ) {
              lastSmokeEmit = raceElapsed;
              emitDriftSmoke(playerState.x, playerState.z, playerState.yaw);
              playerState.nitro01 = Math.min(1, playerState.nitro01 + 0.015);
            }

            playerState.steerAngle = THREE.MathUtils.damp(playerState.steerAngle, rawSteer, 9.5, dt);
            speedRatio = Math.min(1, Math.abs(nextForward) / maxSpeedMs);
            if (playerState.grounded) {
              const steerAuthority = THREE.MathUtils.clamp(Math.abs(nextForward) / 4.5, 0, 1);
              const dirSign = nextForward >= -0.2 ? 1 : -1;
              const speedSteerScale = THREE.MathUtils.lerp(1.0, 0.64, speedRatio);
              playerState.yaw +=
                playerState.steerAngle *
                maxSteerRate *
                speedSteerScale *
                steerAuthority *
                dirSign *
                dt;
            } else {
              // Subtle yaw control in midair + dramatic stunt flips/barrel rolls!
              playerState.yaw += playerState.steerAngle * 0.35 * dt;
              const flipInput = throttle; // W/Up = front flip, S/Down = back flip
              if (Math.abs(flipInput) > 0.15) {
                const prevCount = Math.floor(Math.abs(playerState.flipAngle) / (Math.PI * 2));
                playerState.flipAngle += flipInput * -4.6 * dt;
                const nextCount = Math.floor(Math.abs(playerState.flipAngle) / (Math.PI * 2));
                if (nextCount > prevCount) {
                  playerState.flipsThisJump++;
                }
              }
              if (Math.abs(rawSteer) > 0.15) {
                const prevB = Math.floor(Math.abs(playerState.barrelAngle) / (Math.PI * 2));
                playerState.barrelAngle += rawSteer * 5.2 * dt;
                const nextB = Math.floor(Math.abs(playerState.barrelAngle) / (Math.PI * 2));
                if (nextB > prevB) {
                  playerState.barrelsThisJump++;
                }
              }
            }

            const newFwdX = -Math.sin(playerState.yaw);
            const newFwdZ = -Math.cos(playerState.yaw);
            const newRightX = Math.cos(playerState.yaw);
            const newRightZ = -Math.sin(playerState.yaw);

            playerState.vx = newFwdX * nextForward + newRightX * nextLateral;
            playerState.vz = newFwdZ * nextForward + newRightZ * nextLateral;
            playerState.x += playerState.vx * dt;
            playerState.z += playerState.vz * dt;
            playerState.speedMs = Math.hypot(playerState.vx, playerState.vz);
            playerState.distanceMeters += playerState.speedMs * dt;

            // Check 360° Vertical Loop entry
            if (playerState.grounded && playerState.y < 1.2) {
              const loopEntry = track.stunts.findLoopEntry(
                playerState.x,
                playerState.z,
                playerState.speedMs,
                playerState.loopCooldown > 0,
              );
              if (loopEntry) {
                playerState.inLoop = true;
                playerState.loopRef = loopEntry;
                playerState.loopProgress = 0;
                playerState.loopDuration = THREE.MathUtils.clamp(
                  (2 * Math.PI * loopEntry.radius) / Math.max(36, playerState.speedMs * 1.15),
                  1.55,
                  2.45,
                );
                playerState.flipAngle = 0;
                playerState.barrelAngle = 0;
                soundEngine.playUi('confirm');
              }
            }

            // Evaluate Mega Ramps, Launches, Airborne Gravity & Landings
            if (!playerState.inLoop) {
              const rampInfo = track.stunts.evaluateRampSurface(
                playerState.x,
                playerState.z,
                playerState.y,
              );

              if (playerState.grounded) {
                if (rampInfo.onRamp) {
                  playerState.y = rampInfo.surfaceY;
                  playerState.pitch = THREE.MathUtils.damp(
                    playerState.pitch,
                    rampInfo.slopeAngle * 0.95,
                    14,
                    dt,
                  );
                  if (rampInfo.atLip && playerState.speedMs > 10) {
                    // LAUNCH AIRBORNE!
                    playerState.grounded = false;
                    playerState.vy = Math.max(
                      11.2,
                      playerState.speedMs * Math.sin(rampInfo.slopeAngle) * 1.48,
                    );
                    playerState.airTime = 0;
                    playerState.airStartX = playerState.x;
                    playerState.airStartZ = playerState.z;
                    playerState.jumpDistance = 0;
                    playerState.flipAngle = playerState.pitch;
                    playerState.barrelAngle = 0;
                    playerState.flipsThisJump = 0;
                    playerState.barrelsThisJump = 0;
                    playerState.activeStuntText = rampInfo.ramp?.isDouble ? 'DOUBLE JUMP' : 'BIG AIR';
                    cameraShake = Math.max(cameraShake, 0.14);
                  }
                } else {
                  playerState.y = THREE.MathUtils.damp(playerState.y, 0, 18, dt);
                  if (playerState.y < 0.04) playerState.y = 0;
                  playerState.pitch = THREE.MathUtils.damp(
                    playerState.pitch,
                    brakingNow ? 0.036 : canBoost ? -0.038 : throttle > 0.1 ? -0.022 : 0,
                    8,
                    dt,
                  );
                }
                playerState.roll = THREE.MathUtils.damp(
                  playerState.roll,
                  -playerState.steerAngle * speedRatio * 0.065,
                  10,
                  dt,
                );
              } else {
                // Airborne physics
                playerState.airTime += dt;
                playerState.vy -= 26 * dt;
                playerState.y += playerState.vy * dt;
                playerState.jumpDistance = Math.hypot(
                  playerState.x - playerState.airStartX,
                  playerState.z - playerState.airStartZ,
                );

                // Live stunt banner label while flying
                if (playerState.barrelsThisJump > 0 && playerState.flipsThisJump > 0) {
                  playerState.activeStuntText = `FLIP + ROLL x${playerState.flipsThisJump + playerState.barrelsThisJump}`;
                } else if (playerState.flipsThisJump > 0) {
                  playerState.activeStuntText =
                    playerState.flipsThisJump > 1 ? `DOUBLE FLIP!` : 'FRONT/BACK FLIP!';
                } else if (playerState.barrelsThisJump > 0) {
                  playerState.activeStuntText =
                    playerState.barrelsThisJump > 1 ? 'DOUBLE BARREL ROLL!' : 'BARREL ROLL!';
                } else if (playerState.airTime > 0.65) {
                  playerState.activeStuntText = `BIG AIR ${Math.round(playerState.jumpDistance)}m`;
                }

                // Landing detection (land cleanly on ground or ramp deck)
                const groundY = rampInfo.onRamp ? rampInfo.surfaceY : 0;
                if (playerState.y <= groundY && playerState.vy <= 0) {
                  playerState.y = groundY;
                  playerState.vy = 0;
                  playerState.grounded = true;

                  const jumpM = Math.round(playerState.jumpDistance);
                  if (playerState.airTime >= 0.35 && jumpM >= 8) {
                    const normFlip = Math.abs(Math.sin(playerState.flipAngle * 0.5));
                    const normBarrel = Math.abs(Math.sin(playerState.barrelAngle * 0.5));
                    const uprightErr = Math.max(normFlip, normBarrel);

                    let quality: 'perfect' | 'clean' | 'rough' = 'clean';
                    let qualityBonus = 0;
                    if (uprightErr < 0.25) {
                      quality = 'perfect';
                      qualityBonus = 150;
                    } else if (uprightErr > 0.65) {
                      quality = 'rough';
                      qualityBonus = 0;
                    }

                    const rawPts =
                      jumpM * 5 +
                      playerState.flipsThisJump * 250 +
                      playerState.barrelsThisJump * 250 +
                      qualityBonus;
                    const awarded = Math.round(
                      (quality === 'rough' ? rawPts * 0.6 : rawPts) * playerState.comboCount,
                    );
                    if (awarded > 0) {
                      playerState.stuntScore += awarded;
                    }
                    if (jumpM > playerState.longestJumpMeters) {
                      playerState.longestJumpMeters = jumpM;
                    }
                    playerState.totalFlips +=
                      playerState.flipsThisJump + playerState.barrelsThisJump;

                    if (quality === 'rough') {
                      playerState.comboCount = 1;
                      playerState.comboTimer = 0;
                      playerState.vx *= 0.85;
                      playerState.vz *= 0.85;
                      cameraShake = Math.max(cameraShake, 0.28);
                      soundEngine.playImpact(0.75);
                    } else {
                      playerState.comboCount = Math.min(8, playerState.comboCount + 1);
                      playerState.comboTimer = 4.6;
                      playerState.nitro01 = Math.min(
                        1,
                        playerState.nitro01 + (quality === 'perfect' ? 0.22 : 0.12),
                      );
                      cameraShake = Math.max(cameraShake, 0.14);
                      soundEngine.playUi('confirm');
                    }

                    const label =
                      quality === 'perfect'
                        ? `PERFECT LANDING (${jumpM}m)`
                        : quality === 'rough'
                          ? `ROUGH LANDING (${jumpM}m)`
                          : `CLEAN JUMP (${jumpM}m)`;
                    playerState.landingBanner = {
                      text: label,
                      points: awarded,
                      quality,
                    };
                    playerState.landingBannerTimer = 1.9;
                  }

                  playerState.airTime = 0;
                  playerState.jumpDistance = 0;
                  playerState.flipAngle = 0;
                  playerState.barrelAngle = 0;
                  playerState.flipsThisJump = 0;
                  playerState.barrelsThisJump = 0;
                  playerState.activeStuntText = null;
                }
              }
            }

            const kmh = playerState.speedMs * 3.6;
            if (kmh > playerState.highestSpeedKmh) playerState.highestSpeedKmh = kmh;

            playerRig.tailLightsMat.emissiveIntensity = brakingNow
              ? 4.0
              : isDarkLighting
                ? 1.9
                : 1.3;
            playerRig.frontLeftSteer.rotation.y = playerState.steerAngle * 0.42;
            playerRig.frontRightSteer.rotation.y = playerState.steerAngle * 0.42;
            playerRig.wheels.forEach((w) => {
              w.rotation.x -= (nextForward * dt) / 0.35;
            });

            // Road barrier clamping
            const pTrack = track.getNearestSample(
              playerState.x,
              playerState.z,
              playerState.lastSampleIdx,
            );
            playerState.lastSampleIdx = pTrack.index;
            const maxLat = track.roadHalfWidth - 0.9;
            if (Math.abs(pTrack.lateralOffset) > maxLat) {
              const clampedLat = Math.sign(pTrack.lateralOffset) * maxLat;
              playerState.x = pTrack.point.x + pTrack.right.x * clampedLat;
              playerState.z = pTrack.point.z + pTrack.right.z * clampedLat;
              playerState.vx *= 0.84;
              playerState.vz *= 0.84;
              playerState.lapHadImpact = true;
              cameraShake = Math.max(cameraShake, Math.min(0.28, playerState.speedMs * 0.008));
              if (raceElapsed - lastImpactSound > 0.45 && playerState.speedMs > 8) {
                lastImpactSound = raceElapsed;
                soundEngine.playImpact(playerState.speedMs / 35);
              }
            }
          }

          // Checkpoints & Configurable Lap Finish Logic
          if (!playerState.lapStarted) {
            const dx0 = playerState.x - startSample.position.x;
            const dz0 = playerState.z - startSample.position.z;
            if (dx0 * dx0 + dz0 * dz0 < 180 && raceElapsed - playerState.lastCrossingTime > 2.5) {
              playerState.lapStarted = true;
              playerState.checkpointIdx = 0;
              playerState.lastCrossingTime = raceElapsed;
              playerState.lapStartElapsed = raceElapsed;
              playerState.lapHadImpact = false;
            }
          } else if (playerState.checkpointIdx < checkpoints.length) {
            const cp = checkpoints[playerState.checkpointIdx];
            const dSq = (playerState.x - cp.x) ** 2 + (playerState.z - cp.z) ** 2;
            if (dSq <= 210) {
              playerState.checkpointIdx++;
            }
          } else {
            const dx0 = playerState.x - startSample.position.x;
            const dz0 = playerState.z - startSample.position.z;
            if (dx0 * dx0 + dz0 * dz0 < 180 && raceElapsed - playerState.lastCrossingTime > 3.0) {
              const lapDuration = Math.max(1, raceElapsed - playerState.lapStartElapsed);
              playerState.lastLapTime = lapDuration;
              if (playerState.bestLapTime <= 0 || lapDuration < playerState.bestLapTime) {
                playerState.bestLapTime = lapDuration;
              }
              if (!playerState.lapHadImpact) {
                playerState.cleanLaps++;
              }
              playerState.lapHadImpact = false;
              playerState.lapStartElapsed = raceElapsed;

              playerState.lapsCompleted++;
              playerState.checkpointIdx = 0;
              playerState.lastCrossingTime = raceElapsed;
              if (playerState.lapsCompleted < lapGoal) {
                track.respawnCoins();
              } else {
                playerState.finished = true;
                soundEngine.stopEngine();

                const currentProgress = getSampleProgress(
                  playerState.x,
                  playerState.z,
                  playerState.lapsCompleted,
                  playerState.lastSampleIdx,
                ).progress;

                const remoteFinishedAhead = remoteCars.filter((r) => r.finished).length;
                const aiFinishedAhead = opponents.filter((o) => o.finished).length;
                const serverOrder = mpLive?.finishOrderRef.current ?? [];
                const finishedCount = Math.max(
                  earlierFinishers.length,
                  remoteFinishedAhead + aiFinishedAhead,
                  serverOrder.length,
                );
                const position = Math.min(totalRacers, finishedCount + 1);
                const winnerName =
                  serverOrder[0]?.driverName ||
                  (earlierFinishers.length > 0 ? earlierFinishers[0] : playerName);

                if (mpLive) {
                  mpLive.onEmitRaceState({
                    x: playerState.x,
                    z: playerState.z,
                    yaw: playerState.yaw,
                    speedMs: playerState.speedMs,
                    steerAngle: playerState.steerAngle,
                    boosting: false,
                    lap: lapGoal,
                    progress: currentProgress,
                    finished: true,
                    finishTime: raceElapsed,
                    topSpeedKmh: playerState.highestSpeedKmh,
                  });
                }

                const oppNames = [
                  ...remoteCars.map((r) => r.driverName),
                  ...opponents.map((o) => o.driverName),
                ];

                // Compute full standings sorted by race progress for championship points
                const racerProgressList: Array<{ name: string; score: number; isPlayer: boolean }> = [
                  { name: playerName, score: lapGoal + 100 - position, isPlayer: true },
                  ...opponents.map((o) => ({
                    name: o.driverName,
                    score: o.finished
                      ? lapGoal + 100 - (earlierFinishers.indexOf(o.driverName) + 1)
                      : getSampleProgress(o.x, o.z, o.lapsCompleted, o.lastSampleIdx).progress,
                    isPlayer: false,
                  })),
                  ...remoteCars.map((rc) => ({
                    name: rc.driverName,
                    score: rc.finished ? lapGoal + 90 : rc.progress,
                    isPlayer: false,
                  })),
                ];
                racerProgressList.sort((a, b) => b.score - a.score);
                const standings = racerProgressList.map((entry, idx) => ({
                  name: entry.name,
                  position: idx + 1,
                  isPlayer: entry.isPlayer,
                }));

                finishCbRef.current({
                  position,
                  totalRacers,
                  finishTime: raceElapsed,
                  bestLapTime: playerState.bestLapTime || raceElapsed,
                  distanceMeters: Math.round(playerState.distanceMeters),
                  cleanLaps: playerState.cleanLaps,
                  lapsCompleted: lapGoal,
                  trackCoinsCollected: playerState.trackCoinsCollected,
                  mapName: mapSpec.name,
                  mapId: mapSpec.id,
                  winnerName,
                  topSpeedKmh: playerState.highestSpeedKmh,
                  raceMode,
                  opponentList: oppNames,
                  standings,
                  stuntScore: Math.round(playerState.stuntScore),
                  longestJumpMeters: Math.round(playerState.longestJumpMeters),
                  totalFlips: playerState.totalFlips,
                  loopsCompleted: playerState.loopsCompleted,
                  cratesBroken: playerState.cratesBroken,
                  boostsUsed: playerState.boostsUsed,
                });
              }
            }
          }

          soundEngine.updateEngine(
            Math.min(1.15, speedRatio + (canBoost ? 0.15 : 0)),
            canBoost ? 1 : Math.max(0, throttle),
            brakingNow,
          );

          // Remote Peer Cars
          for (const rc of remoteCars) {
            const snap = mpLive?.remotePeersRef.current.get(rc.peerId);
            if (snap) {
              rc.x = THREE.MathUtils.damp(rc.x, snap.x, 12, dt);
              rc.z = THREE.MathUtils.damp(rc.z, snap.z, 12, dt);
              const yawDiff = shortestAngleDiff(rc.yaw, snap.yaw);
              rc.yaw += yawDiff * Math.min(1, 12 * dt);
              rc.speedMs = snap.speedMs;
              rc.steerAngle = snap.steerAngle;
              rc.boosting = snap.boosting;
              rc.lap = snap.lap;
              rc.progress = snap.progress;
              if (snap.finished && !rc.finished) {
                rc.finished = true;
                earlierFinishers.push(rc.driverName);
              }
            }

            rc.rig.nitroFlames.forEach((fl) => {
              fl.visible = rc.boosting;
            });
            rc.rig.frontLeftSteer.rotation.y = rc.steerAngle * 0.42;
            rc.rig.frontRightSteer.rotation.y = rc.steerAngle * 0.42;
            rc.rig.wheels.forEach((w) => {
              w.rotation.x -= (rc.speedMs * dt) / 0.35;
            });

            const cdx = playerState.x - rc.x;
            const cdz = playerState.z - rc.z;
            const cDistSq = cdx * cdx + cdz * cdz;
            if (cDistSq > 0.0001 && cDistSq < 7.84) {
              const cDist = Math.sqrt(cDistSq);
              const push = (2.8 - cDist) * 0.5;
              playerState.x += (cdx / cDist) * push;
              playerState.z += (cdz / cDist) * push;
              playerState.vx *= 0.9;
              playerState.vz *= 0.9;
              playerState.lapHadImpact = true;
              cameraShake = Math.max(cameraShake, 0.22);
              if (raceElapsed - lastImpactSound > 0.45) {
                lastImpactSound = raceElapsed;
                soundEngine.playImpact(0.75);
              }
            }
          }

          // CPU drivers: simulated by host (or solo), smoothed on clients
          const shouldEmitNet = Boolean(mpLive && !playerState.finished && raceElapsed - lastNetEmit >= 0.05);
          aiStatesBuffer.length = 0;

          for (let i = 0; i < opponents.length; i++) {
            const opp = opponents[i];
            if (isMpHost) {
              const wp = track.samples[opp.waypointIndex];

              // Smart obstacle dodge: nudge lane offset away from nearby moving barriers or rotating arms
              let targetDodge = 0;
              for (let bIdx = 0; bIdx < track.stunts.movingBarriers.length; bIdx++) {
                const b = track.stunts.movingBarriers[bIdx];
                const dSq = (opp.x - b.currentX) ** 2 + (opp.z - b.currentZ) ** 2;
                if (dSq < 196) {
                  const sideDot = (opp.x - b.currentX) * b.rx + (opp.z - b.currentZ) * b.rz;
                  targetDodge = sideDot >= 0 ? 3.2 : -3.2;
                  break;
                }
              }
              opp.dodgeOffset = THREE.MathUtils.damp(opp.dodgeOffset, targetDodge, 4.5, dt);

              const maxLane = Math.max(2, track.roadHalfWidth - 2.6);
              const effLane = THREE.MathUtils.clamp(opp.laneOffset + opp.dodgeOffset, -maxLane, maxLane);
              const targetX = wp.position.x + wp.right.x * effLane;
              const targetZ = wp.position.z + wp.right.z * effLane;
              const toX = targetX - opp.x;
              const toZ = targetZ - opp.z;
              const distSq = toX * toX + toZ * toZ;

              if (distSq < 56.25) {
                opp.waypointIndex = (opp.waypointIndex + 2) % track.samples.length;
                opp.passedWaypoints++;
              }

              const desiredYaw = Math.atan2(-toX, -toZ);
              const diff = shortestAngleDiff(opp.yaw, desiredYaw);

              const cornerSlow = THREE.MathUtils.lerp(1, 0.65, Math.min(1, Math.abs(diff) / 1.05));
              const rubberBand = opp.lapsCompleted < playerState.lapsCompleted ? 1.07 : 1.0;
              const targetSpd = opp.baseSpeed * cornerSlow * rubberBand;
              opp.speed = THREE.MathUtils.damp(opp.speed, targetSpd, 2.2, dt);

              const turnStep = THREE.MathUtils.clamp(diff, -2.35 * dt, 2.35 * dt);
              opp.yaw += turnStep;
              opp.x += -Math.sin(opp.yaw) * opp.speed * dt;
              opp.z += -Math.cos(opp.yaw) * opp.speed * dt;
              opp.steerAngle = THREE.MathUtils.clamp(diff * 0.5, -0.4, 0.4);

              // AI vertical ramp climbing & jumping physics
              const oppRamp = track.stunts.evaluateRampSurface(opp.x, opp.z, opp.y);
              if (opp.grounded) {
                if (oppRamp.onRamp) {
                  opp.y = oppRamp.surfaceY;
                  opp.pitch = THREE.MathUtils.damp(opp.pitch, oppRamp.slopeAngle * 0.9, 12, dt);
                  if (oppRamp.atLip && opp.speed > 12) {
                    opp.grounded = false;
                    opp.vy = Math.max(9.5, opp.speed * Math.sin(oppRamp.slopeAngle) * 1.25);
                  }
                } else {
                  opp.y = THREE.MathUtils.damp(opp.y, 0, 14, dt);
                  if (opp.y < 0.04) opp.y = 0;
                  opp.pitch = THREE.MathUtils.damp(opp.pitch, 0, 10, dt);
                }
              } else {
                opp.vy -= 26 * dt;
                opp.y += opp.vy * dt;
                opp.pitch = THREE.MathUtils.damp(opp.pitch, THREE.MathUtils.clamp(opp.vy * 0.03, -0.3, 0.35), 8, dt);
                const gY = oppRamp.onRamp ? oppRamp.surfaceY : 0;
                if (opp.y <= gY && opp.vy <= 0) {
                  opp.y = gY;
                  opp.vy = 0;
                  opp.grounded = true;
                  opp.pitch = 0;
                }
              }

              const dx0 = opp.x - startSample.position.x;
              const dz0 = opp.z - startSample.position.z;
              if (dx0 * dx0 + dz0 * dz0 < 150 && raceElapsed - opp.lastCrossingTime > 4.0) {
                opp.lastCrossingTime = raceElapsed;
                if (!opp.lapStarted) {
                  opp.lapStarted = true;
                  opp.waypointAtLastLine = opp.passedWaypoints;
                } else if (
                  opp.passedWaypoints - opp.waypointAtLastLine >=
                  track.samples.length / 2 - 8
                ) {
                  opp.waypointAtLastLine = opp.passedWaypoints;
                  opp.lapsCompleted++;
                  if (opp.lapsCompleted >= lapGoal && !opp.finished) {
                    opp.finished = true;
                    opp.finishTime = raceElapsed;
                    earlierFinishers.push(opp.driverName);
                  }
                }
              }

              if (shouldEmitNet && mpLive) {
                const oppProg = getSampleProgress(opp.x, opp.z, opp.lapsCompleted, opp.lastSampleIdx);
                opp.lastSampleIdx = oppProg.index;
                aiStatesBuffer.push({
                  id: opp.id,
                  x: opp.x,
                  z: opp.z,
                  yaw: opp.yaw,
                  speedMs: opp.speed,
                  steerAngle: opp.steerAngle,
                  lap: Math.min(lapGoal, opp.lapsCompleted + 1),
                  progress: oppProg.progress,
                  finished: opp.finished,
                  finishTime: opp.finishTime,
                });
              }
            } else {
              const snap = mpLive?.aiPeersRef.current.get(opp.id);
              if (snap) {
                opp.x = THREE.MathUtils.damp(opp.x, snap.x, 12, dt);
                opp.z = THREE.MathUtils.damp(opp.z, snap.z, 12, dt);
                const yDiff = shortestAngleDiff(opp.yaw, snap.yaw);
                opp.yaw += yDiff * Math.min(1, 12 * dt);
                opp.speed = snap.speedMs;
                opp.steerAngle = snap.steerAngle;
                opp.lapsCompleted = snap.finished ? lapGoal : Math.max(0, snap.lap - 1);
                if (snap.finished && !opp.finished) {
                  opp.finished = true;
                  opp.finishTime = snap.finishTime;
                  earlierFinishers.push(opp.driverName);
                }
              }
            }

            const cdx = playerState.x - opp.x;
            const cdz = playerState.z - opp.z;
            const cDistSq = cdx * cdx + cdz * cdz;
            if (Math.abs(playerState.y - opp.y) < 2.1 && cDistSq > 0.0001 && cDistSq < 7.84) {
              const cDist = Math.sqrt(cDistSq);
              const push = (2.8 - cDist) * 0.5;
              const nx = cdx / cDist;
              const nz = cdz / cDist;
              playerState.x += nx * push;
              playerState.z += nz * push;
              if (isMpHost) {
                opp.x -= nx * push * 0.4;
                opp.z -= nz * push * 0.4;
              }
              playerState.vx *= 0.9;
              playerState.vz *= 0.9;
              playerState.lapHadImpact = true;
              cameraShake = Math.max(cameraShake, 0.2);
              if (raceElapsed - lastImpactSound > 0.45) {
                lastImpactSound = raceElapsed;
                soundEngine.playImpact(0.75);
              }
            }

            opp.rig.frontLeftSteer.rotation.y = opp.steerAngle;
            opp.rig.frontRightSteer.rotation.y = opp.steerAngle;
            opp.rig.wheels.forEach((w) => {
              w.rotation.x -= (opp.speed * dt) / 0.35;
            });
          }

          if (shouldEmitNet && mpLive) {
            lastNetEmit = raceElapsed;
            const pProg = getSampleProgress(
              playerState.x,
              playerState.z,
              playerState.lapsCompleted,
              playerState.lastSampleIdx,
            );
            playerState.lastSampleIdx = pProg.index;
            mpLive.onEmitRaceState({
              x: playerState.x,
              z: playerState.z,
              yaw: playerState.yaw,
              speedMs: playerState.speedMs,
              steerAngle: playerState.steerAngle,
              boosting: playerState.boosting,
              lap: Math.min(lapGoal, playerState.lapsCompleted + 1),
              progress: pProg.progress,
              finished: false,
              finishTime: 0,
              topSpeedKmh: playerState.highestSpeedKmh,
              aiStates: isMpHost ? aiStatesBuffer.slice() : undefined,
            });
          }
        }
      } else {
        soundEngine.updateEngine(0, 0, false);
      }

      // Update Smoke Particles
      for (const p of smokeParticles) {
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        const t = p.age / p.life;
        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += p.vz * dt;
        const sc = 0.7 + t * 1.9;
        p.sprite.scale.set(sc, sc, sc);
        (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.42;
      }

      playerRig.root.position.set(playerState.x, playerState.y + playerState.bumpyOffset, playerState.z);
      playerRig.root.rotation.y = playerState.yaw;
      playerRig.bodyTiltGroup.rotation.z = playerState.inLoop
        ? 0
        : playerState.grounded
          ? playerState.roll
          : playerState.barrelAngle;
      playerRig.bodyTiltGroup.rotation.x = playerState.inLoop
        ? playerState.loopTheta
        : playerState.grounded
          ? playerState.pitch
          : playerState.flipAngle;

      remoteCars.forEach((rc) => {
        rc.rig.root.position.set(rc.x, 0, rc.z);
        rc.rig.root.rotation.y = rc.yaw;
      });

      opponents.forEach((opp) => {
        opp.rig.root.position.set(opp.x, opp.y, opp.z);
        opp.rig.root.rotation.y = opp.yaw;
        opp.rig.bodyTiltGroup.rotation.x = opp.pitch;
      });

      const speedFrac = Math.min(1.15, playerState.speedMs / maxSpeedMs);
      const targetFov =
        61 + speedFrac * 10 + (playerState.boosting ? 5.5 : 0) + (playerState.inLoop ? 6.5 : 0);
      if (Math.abs(camera.fov - targetFov) > 0.18) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }

      const camBack = playerState.inLoop ? 11.5 : 7.1 + speedFrac * 1.35 + (playerState.grounded ? 0 : 1.4);
      const camHeight = playerState.inLoop ? Math.max(3.6, playerState.y * 0.72 + 4.2) : playerState.y + 3.05;
      const shakeX = cameraShake > 0.01 ? (Math.random() - 0.5) * cameraShake : 0;
      const shakeY = cameraShake > 0.01 ? (Math.random() - 0.5) * cameraShake * 0.6 : 0;

      _camDesired.set(
        playerState.x + Math.sin(playerState.yaw) * camBack + shakeX,
        camHeight + shakeY,
        playerState.z + Math.cos(playerState.yaw) * camBack,
      );
      const camLambda = 7.8 * camSensRef.current;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, camLambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, camLambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, camLambda, dt);

      _camLookAt.set(
        playerState.x - Math.sin(playerState.yaw) * 4.8,
        playerState.y + 1.15,
        playerState.z - Math.cos(playerState.yaw) * 4.8,
      );
      camera.lookAt(_camLookAt);

      renderer.render(scene, camera);
      presentedFrames++;

      let countdownText: string | null = null;
      if (!raceStarted) {
        countdownText = String(Math.max(1, Math.ceil(countdownRemaining)));
      } else if (goBannerTimer > 0) {
        countdownText = 'GO!';
      }

      const countdownChanged = countdownText !== lastCountdownSent;
      if (countdownChanged || wallClockElapsed - lastHudEmit >= 0.075) {
        lastHudEmit = wallClockElapsed;
        lastCountdownSent = countdownText;
        const pSample = getSampleProgress(
          playerState.x,
          playerState.z,
          playerState.lapsCompleted,
          playerState.lastSampleIdx,
        );
        playerState.lastSampleIdx = pSample.index;
        const playerProgress = pSample.progress;
        let position = 1;
        for (let i = 0; i < opponents.length; i++) {
          const opp = opponents[i];
          const oppSample = getSampleProgress(opp.x, opp.z, opp.lapsCompleted, opp.lastSampleIdx);
          opp.lastSampleIdx = oppSample.index;
          if (oppSample.progress > playerProgress + 0.004) position++;
        }
        for (let i = 0; i < remoteCars.length; i++) {
          const rc = remoteCars[i];
          if (rc.finished || rc.progress > playerProgress + 0.004) position++;
        }

        const w = Math.max(1, container.clientWidth || window.innerWidth);
        const h = Math.max(1, container.clientHeight || window.innerHeight);
        const projectNameplate = (
          id: string,
          name: string,
          x: number,
          y: number,
          z: number,
          isPlayer: boolean,
          sublabel?: string,
        ): NameplateProjection => {
          _projVec.set(x, y + 2.35, z);
          _projVec.project(camera);
          const visible = _projVec.z > -1 && _projVec.z < 1;
          return {
            id,
            name,
            sublabel,
            x: ((_projVec.x + 1) * 0.5) * w,
            y: ((-_projVec.y + 1) * 0.5) * h,
            visible,
            isPlayer,
          };
        };

        const nameplates: NameplateProjection[] = [
          projectNameplate('player', playerName, playerState.x, playerState.y, playerState.z, true),
          ...remoteCars.map((rc) =>
            projectNameplate(rc.peerId, rc.driverName, rc.x, 0, rc.z, false, rc.peerId),
          ),
          ...opponents.map((o) =>
            projectNameplate(o.id, o.driverName, o.x, o.y, o.z, false, 'CPU'),
          ),
        ];

        const minimapDots: MinimapDot[] = [
          { id: 'player', ...toMinimap(playerState.x, playerState.z), isPlayer: true, isRemote: false },
          ...remoteCars.map((rc) => ({
            id: rc.peerId,
            ...toMinimap(rc.x, rc.z),
            isPlayer: false,
            isRemote: true,
          })),
          ...opponents.map((o) => ({
            id: o.id,
            ...toMinimap(o.x, o.z),
            isPlayer: false,
            isRemote: false,
          })),
        ];

        const kmh = Math.round(playerState.speedMs * 3.6);
        const gear = Math.max(1, Math.min(6, 1 + Math.floor(kmh / 38)));
        const gearSpan = 38;
        const rpm01 =
          kmh < 5
            ? 0.18
            : THREE.MathUtils.clamp(((kmh % gearSpan) / gearSpan) * 0.72 + 0.28, 0.25, 0.98);

        const currentLapTime = playerState.lapStarted
          ? Math.max(0, raceElapsed - playerState.lapStartElapsed)
          : raceElapsed;

        telemetryCbRef.current({
          countdownText,
          raceStarted,
          speedKmh: kmh,
          gear,
          rpm01,
          nitro01: playerState.nitro01,
          boosting: playerState.boosting,
          currentLap: Math.min(lapGoal, playerState.lapsCompleted + 1),
          totalLaps: lapGoal,
          trackCoinsCollected: playerState.trackCoinsCollected,
          position: Math.max(1, Math.min(totalRacers, position)),
          totalRacers,
          elapsedSeconds: raceElapsed,
          currentLapTime,
          bestLapTime: playerState.bestLapTime,
          lastLapTime: playerState.lastLapTime,
          distanceMeters: Math.round(playerState.distanceMeters),
          raceMode,
          courseProgress01: pSample.t,
          stuntScore: Math.round(playerState.stuntScore),
          airTime: playerState.grounded ? 0 : playerState.airTime,
          jumpDistance: playerState.grounded ? 0 : playerState.jumpDistance,
          activeStuntText: playerState.activeStuntText,
          comboCount: playerState.comboCount,
          landingBanner: playerState.landingBanner,
          inLoop: playerState.inLoop,
          nitroPickupToast: playerState.nitroPickupToast,
          nameplates,
          minimapTrack,
          minimapDots,
        });
      }

      if (isSoftwareGl) {
        scheduleSoftwareFrame(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      soundEngine.stopEngine();
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibilityClear);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      playerRig.dispose();
      remoteCars.forEach((r) => r.rig.dispose());
      opponents.forEach((o) => o.rig.dispose());
      smokeMats.forEach((m) => m.dispose());
      smokeTex.dispose();
      extraDisposables.forEach((d) => d.dispose());
      track.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    playerCar,
    upgradeLevel,
    customPaintHex,
    playerName,
    selectedDriverIndex,
    mapSpec,
    lapGoal,
    weather,
    raceMode,
    qualityLevel,
    raceRunId,
    mobileInputRef,
    mpRoomId,
    mpStartAt,
  ]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" />;
};
