import * as THREE from 'three';
import { TrackEnvironment, TrackFeatureConfig } from '../data/carCatalog';
import { TrackSample } from './cityTrack';

export interface StuntRamp {
  id: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  length: number;
  width: number;
  height: number;
  slopeAngle: number;
  isDouble: boolean;
  sampleIndex: number;
}

export interface VerticalLoop {
  id: number;
  entryX: number;
  entryZ: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  radius: number;
  halfWidth: number;
  lateralDrift: number;
  yaw: number;
  sampleIndex: number;
}

export interface TurboPad {
  id: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  halfLen: number;
  halfWidth: number;
  mat: THREE.MeshStandardMaterial;
}

export interface NitroPickup {
  id: number;
  x: number;
  z: number;
  yBase: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface MovingBarrier {
  id: number;
  baseX: number;
  baseZ: number;
  rx: number;
  rz: number;
  amplitude: number;
  speed: number;
  phase: number;
  halfWidth: number;
  mesh: THREE.Group;
  currentX: number;
  currentZ: number;
}

export interface RotatingArm {
  id: number;
  x: number;
  z: number;
  armLength: number;
  speed: number;
  phase: number;
  angle: number;
  pivot: THREE.Group;
}

export interface SwingingHammer {
  id: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  armLen: number;
  maxSwingRad: number;
  speed: number;
  phase: number;
  pivot: THREE.Group;
  headX: number;
  headY: number;
  headZ: number;
}

export interface BreakableCrateCluster {
  id: number;
  x: number;
  z: number;
  radius: number;
  broken: boolean;
  group: THREE.Group;
}

export interface TrafficCarObstacle {
  id: number;
  sampleFloat: number;
  laneOffset: number;
  speedSamplesPerSec: number;
  x: number;
  z: number;
  yaw: number;
  mesh: THREE.Group;
}

export interface StuntDebrisParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  age: number;
  life: number;
  active: boolean;
}

export interface ZigZagGate {
  id: number;
  zoneId: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  side: -1 | 1;
  passed: boolean;
  coneMesh: THREE.Group;
}

export interface StuntCollisionResult {
  hitTurbo: boolean;
  nitroPicked: number;
  cratesBroken: number;
  zigZagBonus: number;
  obstacleImpact: boolean;
  impactPushX: number;
  impactPushZ: number;
  bumpyFactor: number;
  inWaterSplash: boolean;
}

export interface StuntSystem {
  group: THREE.Group;
  ramps: StuntRamp[];
  loops: VerticalLoop[];
  turboPads: TurboPad[];
  nitroPickups: NitroPickup[];
  movingBarriers: MovingBarrier[];
  rotatingArms: RotatingArm[];
  swingingHammers: SwingingHammer[];
  crates: BreakableCrateCluster[];
  trafficCars: TrafficCarObstacle[];
  zigZagGates: ZigZagGate[];
  evaluateRampSurface: (x: number, z: number, prevY: number) => {
    onRamp: boolean;
    surfaceY: number;
    slopeAngle: number;
    atLip: boolean;
    ramp: StuntRamp | null;
  };
  findLoopEntry: (x: number, z: number, speedMs: number, cooldownActive: boolean) => VerticalLoop | null;
  updateFrame: (dt: number, elapsed: number, playerX: number, playerY: number, playerZ: number, playerSampleIdx: number) => StuntCollisionResult;
  respawnLapItems: () => void;
  dispose: () => void;
}

function createBoostChevronTexture(cyberpunk: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = cyberpunk ? '#081b2f' : '#101828';
  ctx.fillRect(0, 0, 128, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (cyberpunk) {
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(0.5, '#f472b6');
    grad.addColorStop(1, '#22d3ee');
  } else {
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.5, '#f97316');
    grad.addColorStop(1, '#22d3ee');
  }
  ctx.strokeStyle = grad;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 4; i++) {
    const y = 38 + i * 62;
    ctx.beginPath();
    ctx.moveTo(22, y + 26);
    ctx.lineTo(64, y - 14);
    ctx.lineTo(106, y + 26);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createZigZagLineTexture(cyberpunk: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 256);

  // Double bold high-contrast sawtooth zig-zag pattern
  ctx.strokeStyle = cyberpunk ? '#22d3ee' : '#facc15';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const x = i % 2 === 0 ? 10 : 54;
    const y = (i / 16) * 256;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = cyberpunk ? '#f472b6' : '#f97316';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Pick evenly spaced straight spline indices away from the start/finish grid. */
function findStraightSampleIndices(samples: TrackSample[], count: number, minGap: number): number[] {
  if (count <= 0) return [];
  const len = samples.length;
  // Score every sample for straightness (dot product of tangents ahead & behind)
  const candidates: Array<{ idx: number; straight: number }> = [];
  for (let i = 22; i < len - 20; i++) {
    const prev = samples[(i - 8 + len) % len].tangent;
    const next = samples[(i + 8) % len].tangent;
    const dot = prev.x * next.x + prev.z * next.z;
    candidates.push({ idx: i, straight: dot });
  }
  candidates.sort((a, b) => b.straight - a.straight);

  const chosen: number[] = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    const tooClose = chosen.some((k) => {
      const diff = Math.abs(k - c.idx);
      return Math.min(diff, len - diff) < minGap;
    });
    if (!tooClose) chosen.push(c.idx);
  }
  chosen.sort((a, b) => a - b);
  return chosen;
}

function buildRampGeometry(length: number, width: number, height: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  // Ramp goes from z = -length/2 (y=0 entry) to z = +length/2 (y=height launch lip) in local space (+Z is forward along tangent)
  const hl = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hl, 0);
  shape.lineTo(hl, 0);
  shape.lineTo(hl, height);
  shape.quadraticCurveTo(0, height * 0.24, -hl, 0.06);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 10,
  });
  // Rotate so shape X runs along local -Z (entry at +hl -> lip at -hl matches car forward -Z convention)
  geo.translate(0, 0, -hw);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildStuntElements(
  parentGroup: THREE.Group,
  samples: TrackSample[],
  roadHalfWidth: number,
  env: TrackEnvironment,
  features: TrackFeatureConfig | undefined,
  cyberpunkMode: boolean,
  isSoftwareGl: boolean,
): StuntSystem {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  const group = new THREE.Group();
  parentGroup.add(group);

  const ramps: StuntRamp[] = [];
  const loops: VerticalLoop[] = [];
  const turboPads: TurboPad[] = [];
  const nitroPickups: NitroPickup[] = [];
  const movingBarriers: MovingBarrier[] = [];
  const rotatingArms: RotatingArm[] = [];
  const swingingHammers: SwingingHammer[] = [];
  const crates: BreakableCrateCluster[] = [];
  const trafficCars: TrafficCarObstacle[] = [];
  const zigZagGates: ZigZagGate[] = [];

  const cfg = features ?? {};
  const len = samples.length;
  const usedIndices: number[] = [];
  const claimFreeIdx = (preferred: number, minGap: number): number => {
    for (let shift = 0; shift < len; shift += 3) {
      const idx = (preferred + shift) % len;
      if (idx < 18 || idx > len - 18) continue;
      const conflict = usedIndices.some((u) => {
        const d = Math.abs(u - idx);
        return Math.min(d, len - d) < minGap;
      });
      if (!conflict) {
        usedIndices.push(idx);
        return idx;
      }
    }
    usedIndices.push(preferred);
    return preferred;
  };

  // Shared materials
  const boostTex = track(createBoostChevronTexture(cyberpunkMode));
  const boostBaseMat = track(
    new THREE.MeshStandardMaterial({
      map: boostTex,
      emissive: cyberpunkMode ? 0x06b6d4 : 0xf59e0b,
      emissiveMap: boostTex,
      emissiveIntensity: cyberpunkMode ? 1.85 : 1.15,
      roughness: 0.25,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );

  const rampMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x1e293b : env === 'volcano_island' ? 0x3f2424 : 0x334155,
      roughness: 0.48,
      metalness: 0.42,
    }),
  );
  const rampAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x22d3ee : env === 'volcano_island' ? 0xf97316 : 0xfacc15,
      emissive: cyberpunkMode ? 0x06b6d4 : env === 'volcano_island' ? 0xea580c : 0xd97706,
      emissiveIntensity: cyberpunkMode ? 1.9 : 0.75,
      roughness: 0.25,
      metalness: 0.35,
    }),
  );

  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.35,
    }),
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.35,
      metalness: 0.78,
    }),
  );

  const addTurboPadAt = (sampleIdx: number, lateral = 0, padLen = 9.5, padHalfW = 2.8) => {
    const s = samples[(sampleIdx + len) % len];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const px = s.position.x + s.right.x * lateral;
    const pz = s.position.z + s.right.z * lateral;
    const padGeo = track(new THREE.PlaneGeometry(padHalfW * 2, padLen));
    const padMat = boostBaseMat;
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.order = 'YXZ';
    pad.rotation.y = yaw;
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.085, pz);
    group.add(pad);

    turboPads.push({
      id: turboPads.length,
      x: px,
      z: pz,
      tx: s.tangent.x,
      tz: s.tangent.z,
      rx: s.right.x,
      rz: s.right.z,
      halfLen: padLen * 0.55,
      halfWidth: padHalfW + 0.5,
      mat: padMat,
    });
  };

  // ========== 1. Full 360° Vertical Loops ==========
  const loopCount = cfg.loops ?? 0;
  if (loopCount > 0) {
    const loopIndices = findStraightSampleIndices(samples, loopCount, 48);
    loopIndices.forEach((sIdx, li) => {
      usedIndices.push(sIdx);
      const s = samples[sIdx];
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      const radius = 13.5;
      const halfWidth = Math.min(5.2, roadHalfWidth * 0.56);
      const lateralDrift = roadHalfWidth * 0.52;

      const loopGroup = new THREE.Group();
      loopGroup.position.set(s.position.x, 0.06, s.position.z);
      loopGroup.rotation.y = yaw;

      // Build smooth 360° spiral ribbon geometry (local -Z forward)
      const segs = 44;
      const pos: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      const railL: THREE.Vector3[] = [];
      const railR: THREE.Vector3[] = [];

      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const theta = u * Math.PI * 2;
        const cx = THREE.MathUtils.lerp(-lateralDrift * 0.5, lateralDrift * 0.5, u);
        const cy = radius * (1 - Math.cos(theta));
        const cz = -radius * Math.sin(theta);

        pos.push(cx - halfWidth, cy, cz, cx + halfWidth, cy, cz);
        uvs.push(0, u * 10, 1, u * 10);
        railL.push(new THREE.Vector3(cx - halfWidth, cy + 0.55, cz));
        railR.push(new THREE.Vector3(cx + halfWidth, cy + 0.55, cz));

        if (k < segs) {
          const b = k * 2;
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }

      const loopGeo = track(new THREE.BufferGeometry());
      loopGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      loopGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      loopGeo.setIndex(idx);
      loopGeo.computeVertexNormals();

      const loopMat = track(
        new THREE.MeshStandardMaterial({
          color: cyberpunkMode ? 0x0f172a : 0x1e293b,
          emissive: cyberpunkMode ? 0x06b6d4 : env === 'volcano_island' ? 0xea580c : 0xf59e0b,
          emissiveIntensity: cyberpunkMode ? 0.45 : 0.16,
          roughness: 0.34,
          metalness: 0.55,
          side: THREE.DoubleSide,
        }),
      );
      const loopMesh = new THREE.Mesh(loopGeo, loopMat);
      loopMesh.castShadow = !isSoftwareGl;
      loopMesh.receiveShadow = true;
      loopGroup.add(loopMesh);

      // Glowing side neon tube rails along the full 360° circle
      [railL, railR].forEach((pts) => {
        const railCurve = new THREE.CatmullRomCurve3(pts);
        const railGeo = track(new THREE.TubeGeometry(railCurve, 44, 0.24, 6, false));
        const railMesh = new THREE.Mesh(railGeo, rampAccentMat);
        loopGroup.add(railMesh);
      });

      // Structural support legs holding the loop up
      const legGeo = track(new THREE.CylinderGeometry(0.45, 0.6, radius * 1.15, 8));
      [-halfWidth - 0.8, halfWidth + 0.8].forEach((lx) => {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(lx, radius * 0.56, -radius * 0.82);
        loopGroup.add(leg);
      });

      group.add(loopGroup);

      loops.push({
        id: li,
        entryX: s.position.x,
        entryZ: s.position.z,
        tx: s.tangent.x,
        tz: s.tangent.z,
        rx: s.right.x,
        rz: s.right.z,
        radius,
        halfWidth: halfWidth + 1.4,
        lateralDrift,
        yaw,
        sampleIndex: sIdx,
      });

      // Always place a guaranteed Turbo Boost Pad just before every 360° loop!
      addTurboPadAt(sIdx - 6, 0, 10.5, 3.6);
    });
  }

  // ========== 2. Mega Ramps & Double Ramps ==========
  const totalRamps = (cfg.ramps ?? 0) + (cfg.doubleRamps ?? 0);
  if (totalRamps > 0) {
    const doubleCount = cfg.doubleRamps ?? 0;
    for (let r = 0; r < totalRamps; r++) {
      const preferred = Math.floor(((r + 0.6) * len) / (totalRamps + 1));
      const sIdx = claimFreeIdx(preferred, 24);
      const s = samples[sIdx];
      const isDouble = r < doubleCount;
      const rampLen = isDouble ? 17.5 : 15.0;
      const rampWidth = Math.min(isDouble ? 10.6 : 8.6, roadHalfWidth * 1.08);
      const rampHeight = isDouble ? 5.2 : 4.2;
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

      const rampG = new THREE.Group();
      rampG.position.set(s.position.x, 0.04, s.position.z);
      rampG.rotation.y = yaw;

      const geo = track(buildRampGeometry(rampLen, rampWidth, rampHeight));
      const mesh = new THREE.Mesh(geo, rampMat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      rampG.add(mesh);

      // Glowing launch lip strip & side guide rails
      const lipGeo = track(new THREE.BoxGeometry(rampWidth + 0.2, 0.22, 0.85));
      const lip = new THREE.Mesh(lipGeo, rampAccentMat);
      lip.position.set(0, rampHeight - 0.05, -rampLen * 0.5 + 0.45);
      rampG.add(lip);

      const sideRailGeo = track(new THREE.BoxGeometry(0.28, 0.55, rampLen));
      [-rampWidth * 0.5, rampWidth * 0.5].forEach((sx) => {
        const sr = new THREE.Mesh(sideRailGeo, rampAccentMat);
        sr.position.set(sx, rampHeight * 0.48, 0);
        sr.rotation.x = Math.atan2(rampHeight, rampLen);
        rampG.add(sr);
      });

      // Second landing/launch kicker ramp ahead for double jumps
      if (isDouble) {
        const landingMesh = new THREE.Mesh(geo, rampMat);
        landingMesh.rotation.y = Math.PI;
        landingMesh.position.set(0, 0, -rampLen - 22);
        rampG.add(landingMesh);
      }

      group.add(rampG);

      ramps.push({
        id: ramps.length,
        x: s.position.x,
        z: s.position.z,
        tx: s.tangent.x,
        tz: s.tangent.z,
        rx: s.right.x,
        rz: s.right.z,
        length: rampLen,
        width: rampWidth + 0.9,
        height: rampHeight,
        slopeAngle: Math.atan2(rampHeight, rampLen),
        isDouble,
        sampleIndex: sIdx,
      });

      // Add a launch boost pad slightly before big ramps for exhilarating air
      if (r % 2 === 0 || isDouble) {
        addTurboPadAt(sIdx - 4, 0, 7.5, 2.8);
      }
    }
  }

  // ========== 3. Standalone Turbo Boost Pads ==========
  const extraPads = Math.max(0, (cfg.turboPads ?? 0) - turboPads.length);
  for (let i = 0; i < extraPads; i++) {
    const preferred = Math.floor(((i + 0.35) * len) / (extraPads + 0.5));
    const sIdx = claimFreeIdx(preferred, 10);
    const lat = (i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0) * (roadHalfWidth * 0.36);
    addTurboPadAt(sIdx, lat);
  }

  // ========== 4. Collectible Nitro Canisters ==========
  const nitroCount = cfg.nitroPickups ?? 0;
  const bottleGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 1.35, 10));
  const capGeo = track(new THREE.CylinderGeometry(0.24, 0.32, 0.28, 10));
  const nitroMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 1.65,
      metalness: 0.72,
      roughness: 0.2,
    }),
  );
  const capMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
  for (let i = 0; i < nitroCount; i++) {
    const sIdx = Math.floor(((i + 0.45) * len) / Math.max(1, nitroCount)) % len;
    const s = samples[sIdx];
    const lat = (i % 2 === 0 ? 1 : -1) * (roadHalfWidth * 0.45);
    const nx = s.position.x + s.right.x * lat;
    const nz = s.position.z + s.right.z * lat;
    const ng = new THREE.Group();
    const b = new THREE.Mesh(bottleGeo, nitroMat);
    const c = new THREE.Mesh(capGeo, capMat);
    c.position.y = 0.78;
    ng.add(b, c);
    ng.rotation.z = 0.28;
    ng.position.set(nx, 1.25, nz);
    group.add(ng);
    nitroPickups.push({
      id: i,
      x: nx,
      z: nz,
      yBase: 1.25,
      mesh: ng,
      collected: false,
    });
  }

  // ========== 5. Moving Barriers ==========
  const barrierCount = cfg.movingBarriers ?? 0;
  const barBoxGeo = track(new THREE.BoxGeometry(4.2, 1.35, 0.75));
  const barStripeGeo = track(new THREE.BoxGeometry(4.26, 0.36, 0.8));
  for (let i = 0; i < barrierCount; i++) {
    const sIdx = claimFreeIdx(Math.floor(((i + 0.5) * len) / (barrierCount + 1)), 18);
    const s = samples[sIdx];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const g = new THREE.Group();
    const main = new THREE.Mesh(barBoxGeo, hazardMat);
    main.position.y = 0.72;
    const stripe = new THREE.Mesh(barStripeGeo, rampAccentMat);
    stripe.position.y = 0.95;
    g.add(main, stripe);
    g.position.set(s.position.x, 0.04, s.position.z);
    g.rotation.y = yaw;
    group.add(g);

    movingBarriers.push({
      id: i,
      baseX: s.position.x,
      baseZ: s.position.z,
      rx: s.right.x,
      rz: s.right.z,
      amplitude: Math.max(2.6, roadHalfWidth - 2.9),
      speed: 1.45 + (i % 3) * 0.25,
      phase: i * 1.9,
      halfWidth: 2.35,
      mesh: g,
      currentX: s.position.x,
      currentZ: s.position.z,
    });
  }

  // ========== 6. Rotating Obstacle Arms ==========
  const armCount = cfg.rotatingArms ?? 0;
  const armHubGeo = track(new THREE.CylinderGeometry(0.65, 0.85, 1.7, 10));
  for (let i = 0; i < armCount; i++) {
    const sIdx = claimFreeIdx(Math.floor(((i + 0.7) * len) / (armCount + 1)), 22);
    const s = samples[sIdx];
    const armLen = Math.min(5.8, roadHalfWidth * 0.62);
    const pivot = new THREE.Group();
    pivot.position.set(s.position.x, 0.04, s.position.z);

    const hub = new THREE.Mesh(armHubGeo, steelMat);
    hub.position.y = 0.85;
    pivot.add(hub);

    const bladeGeo = track(new THREE.BoxGeometry(armLen * 2, 0.48, 0.52));
    const blade = new THREE.Mesh(bladeGeo, hazardMat);
    blade.position.y = 1.05;
    pivot.add(blade);
    group.add(pivot);

    rotatingArms.push({
      id: i,
      x: s.position.x,
      z: s.position.z,
      armLength: armLen,
      speed: (i % 2 === 0 ? 1 : -1) * 1.55,
      phase: i * 1.1,
      angle: 0,
      pivot,
    });
  }

  // ========== 7. Swinging Stunt Hammers ==========
  const hammerCount = cfg.swingingHammers ?? 0;
  const hPillarGeo = track(new THREE.BoxGeometry(0.85, 10.5, 0.85));
  const hArmGeo = track(new THREE.BoxGeometry(0.45, 7.6, 0.45));
  const hHeadGeo = track(new THREE.BoxGeometry(2.6, 1.8, 1.9));
  for (let i = 0; i < hammerCount; i++) {
    const sIdx = claimFreeIdx(Math.floor(((i + 0.4) * len) / (hammerCount + 1)), 24);
    const s = samples[sIdx];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    const frameG = new THREE.Group();
    frameG.position.set(s.position.x, 0, s.position.z);
    frameG.rotation.y = yaw;

    [-roadHalfWidth - 1.1, roadHalfWidth + 1.1].forEach((px) => {
      const p = new THREE.Mesh(hPillarGeo, steelMat);
      p.position.set(px, 5.25, 0);
      frameG.add(p);
    });
    const beamGeo = track(new THREE.BoxGeometry((roadHalfWidth + 1.4) * 2, 0.9, 0.9));
    const beam = new THREE.Mesh(beamGeo, steelMat);
    beam.position.set(0, 10.2, 0);
    frameG.add(beam);

    const pivot = new THREE.Group();
    pivot.position.set(0, 9.8, 0);
    const rod = new THREE.Mesh(hArmGeo, steelMat);
    rod.position.y = -3.8;
    const head = new THREE.Mesh(hHeadGeo, hazardMat);
    head.position.y = -7.8;
    pivot.add(rod, head);
    frameG.add(pivot);
    group.add(frameG);

    swingingHammers.push({
      id: i,
      x: s.position.x,
      z: s.position.z,
      tx: s.tangent.x,
      tz: s.tangent.z,
      rx: s.right.x,
      rz: s.right.z,
      armLen: 7.8,
      maxSwingRad: 0.92,
      speed: 1.65 + (i % 2) * 0.28,
      phase: i * 1.4,
      pivot,
      headX: s.position.x,
      headY: 2.0,
      headZ: s.position.z,
    });
  }

  // ========== 8. Breakable Stunt Crates ==========
  const crateCount = cfg.breakableCrates ?? 0;
  const crateGeo = track(new THREE.BoxGeometry(1.15, 1.15, 1.15));
  const crateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.18,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );
  for (let i = 0; i < crateCount; i++) {
    const sIdx = Math.floor(((i + 0.3) * len) / Math.max(1, crateCount)) % len;
    const s = samples[sIdx];
    const lat = (i % 2 === 0 ? -1 : 1) * (roadHalfWidth * 0.38);
    const cx = s.position.x + s.right.x * lat;
    const cz = s.position.z + s.right.z * lat;
    const cg = new THREE.Group();
    cg.position.set(cx, 0.04, cz);
    const offsets = [
      [-0.62, 0.58, 0],
      [0.62, 0.58, 0],
      [0, 1.72, 0],
    ];
    offsets.forEach(([ox, oy, oz]) => {
      const m = new THREE.Mesh(crateGeo, crateMat);
      m.position.set(ox, oy, oz);
      cg.add(m);
    });
    group.add(cg);
    crates.push({
      id: i,
      x: cx,
      z: cz,
      radius: 2.25,
      broken: false,
      group: cg,
    });
  }

  // ========== 9. Architectural Road Tunnels ==========
  const tunnelCount = cfg.tunnels ?? 0;
  if (tunnelCount > 0) {
    const tunnelMat = track(
      new THREE.MeshStandardMaterial({
        color:
          env === 'snow_mountain'
            ? 0x475569
            : env === 'forest_adventure'
              ? 0x3b2f24
              : cyberpunkMode
                ? 0x0f172a
                : 0x334155,
        roughness: 0.72,
        metalness: cyberpunkMode ? 0.5 : 0.2,
        side: THREE.DoubleSide,
      }),
    );
    const archGeo = track(
      new THREE.CylinderGeometry(roadHalfWidth + 1.8, roadHalfWidth + 1.8, 28, 16, 1, true, 0, Math.PI),
    );
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);

    const tIndices = findStraightSampleIndices(samples, tunnelCount, 34);
    tIndices.forEach((sIdx) => {
      const s = samples[sIdx];
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      const tMesh = new THREE.Mesh(archGeo, tunnelMat);
      tMesh.position.set(s.position.x, 0.1, s.position.z);
      tMesh.rotation.y = yaw;
      group.add(tMesh);

      // Glowing interior ceiling ribs
      if (cyberpunkMode || env === 'night_highway' || env === 'mega_city') {
        const stripGeo = track(new THREE.BoxGeometry(0.45, 0.22, 26));
        const strip = new THREE.Mesh(stripGeo, rampAccentMat);
        strip.position.set(s.position.x, roadHalfWidth + 1.15, s.position.z);
        strip.rotation.y = yaw;
        group.add(strip);
      }
    });
  }

  // ========== 10. Sky Highway Elevated Support Pylons ==========
  if (cfg.skyRoad) {
    const pylonGeo = track(new THREE.CylinderGeometry(1.1, 1.8, 48, 8));
    const pylonMat = track(
      new THREE.MeshStandardMaterial({
        color: env === 'ocean_bridge' ? 0x64748b : 0x334155,
        metalness: 0.58,
        roughness: 0.42,
      }),
    );
    const pylonCount = 24;
    const inst = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < pylonCount; i++) {
      const s = samples[Math.floor((i * len) / pylonCount)];
      d.position.set(s.position.x, -24.1, s.position.z);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // ========== 11. Traffic Obstacle Cars (on highway/city tracks) ==========
  const trafficCount = cfg.trafficObstacles ?? 0;
  const trafficColors = [0x38bdf8, 0xf8fafc, 0xfacc15, 0x94a3b8];
  const tBodyGeo = track(new THREE.BoxGeometry(1.85, 0.72, 3.8));
  const tCabGeo = track(new THREE.BoxGeometry(1.6, 0.58, 1.9));
  for (let i = 0; i < trafficCount; i++) {
    const startF = ((i + 0.5) / trafficCount) * len;
    const tg = new THREE.Group();
    const bMat = track(
      new THREE.MeshStandardMaterial({
        color: trafficColors[i % trafficColors.length],
        roughness: 0.35,
        metalness: 0.55,
      }),
    );
    const body = new THREE.Mesh(tBodyGeo, bMat);
    body.position.y = 0.62;
    const cab = new THREE.Mesh(tCabGeo, steelMat);
    cab.position.set(0, 1.2, 0.2);
    const tailGeo = track(new THREE.BoxGeometry(1.5, 0.22, 0.1));
    const tailMat = track(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(0, 0.75, 1.92);
    tg.add(body, cab, tail);
    group.add(tg);

    trafficCars.push({
      id: i,
      sampleFloat: startF,
      laneOffset: (i % 2 === 0 ? -1 : 1) * (roadHalfWidth * 0.42),
      speedSamplesPerSec: 3.4 + (i % 2) * 0.8,
      x: 0,
      z: 0,
      yaw: 0,
      mesh: tg,
    });
  }

  // ========== 12. Pooled Smash Debris Cubes ==========
  const debrisPool: StuntDebrisParticle[] = [];
  const debrisGeo = track(new THREE.BoxGeometry(0.45, 0.45, 0.45));
  for (let i = 0; i < 18; i++) {
    const dm = new THREE.Mesh(debrisGeo, crateMat);
    dm.visible = false;
    group.add(dm);
    debrisPool.push({
      mesh: dm,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      age: 0,
      life: 0.9,
      active: false,
    });
  }
  let debrisCursor = 0;
  const spawnDebrisBurst = (x: number, z: number) => {
    for (let i = 0; i < 6; i++) {
      const p = debrisPool[debrisCursor % debrisPool.length];
      debrisCursor++;
      p.active = true;
      p.age = 0;
      p.life = 0.75 + Math.random() * 0.35;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 1.4, 1.0, z + (Math.random() - 0.5) * 1.4);
      p.vx = (Math.random() - 0.5) * 16;
      p.vy = 6 + Math.random() * 8;
      p.vz = (Math.random() - 0.5) * 16;
      p.rx = (Math.random() - 0.5) * 10;
      p.ry = (Math.random() - 0.5) * 10;
    }
  };

  // Water splash zone indices (if enabled)
  const waterZoneStart = Math.floor(len * 0.32);
  const waterZoneEnd = Math.floor(len * 0.39);
  if (cfg.waterCrossings) {
    const waterMat = track(
      new THREE.MeshStandardMaterial({
        color: env === 'tropical_island' ? 0x06b6d4 : 0x0284c7,
        emissive: 0x0891b2,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.62,
        roughness: 0.14,
        metalness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    const wGeo = track(new THREE.PlaneGeometry(roadHalfWidth * 1.95, 5.5));
    for (let i = waterZoneStart; i <= waterZoneEnd; i += 2) {
      const s = samples[i % len];
      const wm = new THREE.Mesh(wGeo, waterMat);
      wm.rotation.order = 'YXZ';
      wm.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      wm.rotation.x = -Math.PI / 2;
      wm.position.set(s.position.x, 0.08, s.position.z);
      group.add(wm);
    }
  }

  // ========== 13. Full-Track Painted Zig-Zag Road Edge Lines ==========
  const zigZagTex = track(createZigZagLineTexture(cyberpunkMode));
  const zigZagEdgeMat = track(
    new THREE.MeshBasicMaterial({
      map: zigZagTex,
      transparent: true,
      opacity: cyberpunkMode ? 0.92 : 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    }),
  );

  // Build crisp left & right zig-zag warning ribbons running along the whole circuit
  const buildEdgeZigZagRibbon = (latOffset: number, halfRibbon = 0.62) => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let dist = 0;

    for (let i = 0; i <= len; i++) {
      const s = samples[i % len];
      const prev = samples[(i - 1 + len) % len];
      if (i > 0) {
        dist += Math.hypot(s.position.x - prev.position.x, s.position.z - prev.position.z);
      }
      const cx = s.position.x + s.right.x * latOffset;
      const cz = s.position.z + s.right.z * latOffset;
      pos.push(
        cx - s.right.x * halfRibbon, 0.068, cz - s.right.z * halfRibbon,
        cx + s.right.x * halfRibbon, 0.068, cz + s.right.z * halfRibbon,
      );
      const v = dist / 11;
      uvs.push(0, v, 1, v);

      if (i < len) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const rGeo = track(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    const mesh = new THREE.Mesh(rGeo, zigZagEdgeMat);
    group.add(mesh);
  };
  const edgeOffset = Math.max(2.5, roadHalfWidth - 1.15);
  buildEdgeZigZagRibbon(-edgeOffset, 0.62);
  buildEdgeZigZagRibbon(edgeOffset, 0.62);

  // Continuous full-circuit center painted zig-zag guide wave line
  {
    const cPos: number[] = [];
    const cUvs: number[] = [];
    const cIdx: number[] = [];
    const cHalfW = 0.28;
    const steps = len * 2;
    const cAmp = Math.min(2.1, roadHalfWidth * 0.22);
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const sPos = (f * len) % len;
      const sA = samples[Math.floor(sPos)];
      const sB = samples[(Math.floor(sPos) + 1) % len];
      const frac = sPos - Math.floor(sPos);
      const px = THREE.MathUtils.lerp(sA.position.x, sB.position.x, frac);
      const pz = THREE.MathUtils.lerp(sA.position.z, sB.position.z, frac);
      const rx = THREE.MathUtils.lerp(sA.right.x, sB.right.x, frac);
      const rz = THREE.MathUtils.lerp(sA.right.z, sB.right.z, frac);
      const wp = (k / 4);
      const tri = Math.abs(((wp % 2) + 2) % 2 - 1) * 2 - 1;
      const cx = px + rx * (tri * cAmp);
      const cz = pz + rz * (tri * cAmp);
      cPos.push(
        cx - rx * cHalfW, 0.062, cz - rz * cHalfW,
        cx + rx * cHalfW, 0.062, cz + rz * cHalfW,
      );
      cUvs.push(0, f * 30, 1, f * 30);
      if (k < steps) {
        const b = k * 2;
        cIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const cGeo = track(new THREE.BufferGeometry());
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
    cGeo.setIndex(cIdx);
    const cMat = track(
      new THREE.MeshBasicMaterial({
        color: cyberpunkMode ? 0x22d3ee : 0xfde047,
        transparent: true,
        opacity: cyberpunkMode ? 0.65 : 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        side: THREE.DoubleSide,
      }),
    );
    group.add(new THREE.Mesh(cGeo, cMat));
  }

  // ========== 14. Interactive Zig-Zag Slalom Centerline Zones & Drift Pylons ==========
  const zigZagCount = Math.max(4, cfg.zigZagZones ?? 4);
  const coneBaseGeo = track(new THREE.CylinderGeometry(0.36, 0.44, 0.14, 10));
  const coneGeo = track(new THREE.ConeGeometry(0.28, 1.15, 10));
  const coneGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0xf472b6 : 0xf97316,
      emissive: cyberpunkMode ? 0xdb2777 : 0xea580c,
      emissiveIntensity: cyberpunkMode ? 2.1 : 0.85,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  const coneStripeMat = track(
    new THREE.MeshBasicMaterial({
      color: cyberpunkMode ? 0x22d3ee : 0xfef08a,
    }),
  );
  const stripeRingGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 10));

  for (let zIdx = 0; zIdx < zigZagCount; zIdx++) {
    const preferred = Math.floor(((zIdx + 0.35) * len) / (zigZagCount + 0.25));
    const startIdx = claimFreeIdx(preferred, 12);
    const zoneSpan = 22; // samples covered by this zig-zag slalom strip
    const zigAmp = Math.min(roadHalfWidth * 0.62, 5.8);

    // Bold painted zig-zag centerline ribbon weaving side to side across the road
    const zzPos: number[] = [];
    const zzUvs: number[] = [];
    const zzIdx: number[] = [];
    const zzHalfW = 0.72;
    const steps = zoneSpan * 3;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const samplePos = (startIdx + f * zoneSpan) % len;
      const sA = samples[Math.floor(samplePos)];
      const sB = samples[(Math.floor(samplePos) + 1) % len];
      const frac = samplePos - Math.floor(samplePos);

      const px = THREE.MathUtils.lerp(sA.position.x, sB.position.x, frac);
      const pz = THREE.MathUtils.lerp(sA.position.z, sB.position.z, frac);
      const rx = THREE.MathUtils.lerp(sA.right.x, sB.right.x, frac);
      const rz = THREE.MathUtils.lerp(sA.right.z, sB.right.z, frac);

      // Sharp tight triangle wave creates a bold authentic ZIG-ZAG line down the asphalt
      const wavePeriod = f * 6;
      const tri = Math.abs(((wavePeriod % 2) + 2) % 2 - 1) * 2 - 1;
      const lat = tri * zigAmp;

      const cx = px + rx * lat;
      const cz = pz + rz * lat;
      zzPos.push(
        cx - rx * zzHalfW, 0.08, cz - rz * zzHalfW,
        cx + rx * zzHalfW, 0.08, cz + rz * zzHalfW,
      );
      zzUvs.push(0, f * 8, 1, f * 8);
      if (k < steps) {
        const b = k * 2;
        zzIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const zzGeo = track(new THREE.BufferGeometry());
    zzGeo.setAttribute('position', new THREE.Float32BufferAttribute(zzPos, 3));
    zzGeo.setAttribute('uv', new THREE.Float32BufferAttribute(zzUvs, 2));
    zzGeo.setIndex(zzIdx);
    const zzMesh = new THREE.Mesh(zzGeo, rampAccentMat);
    group.add(zzMesh);

    // Place 5 alternating slalom drift pylons at the zig-zag peaks
    for (let g = 0; g < 5; g++) {
      const sIdx = (startIdx + Math.round((g + 0.5) * (zoneSpan / 5))) % len;
      const s = samples[sIdx];
      const side: -1 | 1 = g % 2 === 0 ? -1 : 1;
      const gx = s.position.x + s.right.x * (side * zigAmp * 0.85);
      const gz = s.position.z + s.right.z * (side * zigAmp * 0.85);

      const coneG = new THREE.Group();
      const base = new THREE.Mesh(coneBaseGeo, steelMat);
      base.position.y = 0.08;
      const cone = new THREE.Mesh(coneGeo, coneGlowMat);
      cone.position.y = 0.65;
      const ring = new THREE.Mesh(stripeRingGeo, coneStripeMat);
      ring.position.y = 0.55;
      coneG.add(base, cone, ring);
      coneG.position.set(gx, 0.04, gz);
      group.add(coneG);

      zigZagGates.push({
        id: zigZagGates.length,
        zoneId: zIdx,
        x: gx,
        z: gz,
        tx: s.tangent.x,
        tz: s.tangent.z,
        rx: s.right.x,
        rz: s.right.z,
        side,
        passed: false,
        coneMesh: coneG,
      });
    }
  }

  const evaluateRampSurface = (x: number, z: number, prevY: number) => {
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const dx = x - r.x;
      const dz = z - r.z;
      const along = dx * r.tx + dz * r.tz;
      const across = dx * r.rx + dz * r.rz;
      if (Math.abs(across) <= r.width * 0.5 && along >= -r.length * 0.5 && along <= r.length * 0.52) {
        const u = THREE.MathUtils.clamp((along + r.length * 0.5) / r.length, 0, 1);
        const surfY = u * u * 0.65 * r.height + u * 0.35 * r.height;
        if (prevY <= surfY + 1.4) {
          return {
            onRamp: true,
            surfaceY: surfY,
            slopeAngle: r.slopeAngle,
            atLip: u >= 0.88,
            ramp: r,
          };
        }
      }
    }
    return { onRamp: false, surfaceY: 0, slopeAngle: 0, atLip: false, ramp: null };
  };

  const findLoopEntry = (x: number, z: number, speedMs: number, cooldownActive: boolean): VerticalLoop | null => {
    if (cooldownActive || speedMs < 18) return null;
    for (let i = 0; i < loops.length; i++) {
      const lp = loops[i];
      const dx = x - lp.entryX;
      const dz = z - lp.entryZ;
      const along = dx * lp.tx + dz * lp.tz;
      const across = dx * lp.rx + dz * lp.rz;
      if (Math.abs(along) <= 3.6 && Math.abs(across) <= lp.halfWidth + 2.2) {
        return lp;
      }
    }
    return null;
  };

  const updateFrame = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerSampleIdx: number,
  ): StuntCollisionResult => {
    let hitTurbo = false;
    let nitroPicked = 0;
    let cratesBroken = 0;
    let zigZagBonus = 0;
    let obstacleImpact = false;
    let impactPushX = 0;
    let impactPushZ = 0;

    // Scroll turbo pad chevrons continuously
    boostTex.offset.y -= dt * 2.2;
    zigZagTex.offset.y -= dt * (cyberpunkMode ? 1.1 : 0.45);

    // Check turbo pads
    for (let i = 0; i < turboPads.length; i++) {
      const p = turboPads[i];
      if (playerY > 1.8) continue;
      const dx = playerX - p.x;
      const dz = playerZ - p.z;
      const along = dx * p.tx + dz * p.tz;
      const across = dx * p.rx + dz * p.rz;
      if (Math.abs(along) <= p.halfLen && Math.abs(across) <= p.halfWidth) {
        hitTurbo = true;
      }
    }

    // Animate & collect Nitro canisters
    for (let i = 0; i < nitroPickups.length; i++) {
      const n = nitroPickups[i];
      if (n.collected) continue;
      n.mesh.rotation.y += dt * 3.0;
      n.mesh.position.y = n.yBase + Math.sin(elapsed * 4.0 + n.id) * 0.2;
      const dx = playerX - n.x;
      const dz = playerZ - n.z;
      if (dx * dx + dz * dz < 8.5 && playerY < 3.0) {
        n.collected = true;
        n.mesh.visible = false;
        nitroPicked++;
      }
    }

    // Animate moving barriers & collide
    for (let i = 0; i < movingBarriers.length; i++) {
      const b = movingBarriers[i];
      const lat = Math.sin(elapsed * b.speed + b.phase) * b.amplitude;
      b.currentX = b.baseX + b.rx * lat;
      b.currentZ = b.baseZ + b.rz * lat;
      b.mesh.position.set(b.currentX, 0.04, b.currentZ);

      if (playerY < 1.65) {
        const dx = playerX - b.currentX;
        const dz = playerZ - b.currentZ;
        if (dx * dx + dz * dz < b.halfWidth * b.halfWidth + 1.2) {
          obstacleImpact = true;
          const d = Math.max(0.2, Math.hypot(dx, dz));
          impactPushX += (dx / d) * 1.4;
          impactPushZ += (dz / d) * 1.4;
        }
      }
    }

    // Animate rotating obstacle arms & collide
    for (let i = 0; i < rotatingArms.length; i++) {
      const a = rotatingArms[i];
      a.angle = elapsed * a.speed + a.phase;
      a.pivot.rotation.y = a.angle;
      if (playerY < 1.8) {
        const dx = playerX - a.x;
        const dz = playerZ - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < a.armLength + 0.6) {
          // Check perpendicular distance to blade direction
          const dirX = Math.cos(a.angle);
          const dirZ = -Math.sin(a.angle);
          const perp = Math.abs(dx * -dirZ + dz * dirX);
          if (perp < 1.35 || dist < 1.5) {
            obstacleImpact = true;
            const d = Math.max(0.2, dist);
            impactPushX += (dx / d) * 1.6;
            impactPushZ += (dz / d) * 1.6;
          }
        }
      }
    }

    // Animate swinging hammers & collide
    for (let i = 0; i < swingingHammers.length; i++) {
      const h = swingingHammers[i];
      const swing = Math.sin(elapsed * h.speed + h.phase) * h.maxSwingRad;
      h.pivot.rotation.z = swing;
      const latOffset = Math.sin(swing) * h.armLen;
      h.headX = h.x + h.rx * latOffset;
      h.headZ = h.z + h.rz * latOffset;
      h.headY = 9.8 - Math.cos(swing) * h.armLen;

      if (Math.abs(playerY - (h.headY - 1.0)) < 2.2) {
        const dx = playerX - h.headX;
        const dz = playerZ - h.headZ;
        if (dx * dx + dz * dz < 6.8) {
          obstacleImpact = true;
          const d = Math.max(0.2, Math.hypot(dx, dz));
          impactPushX += (dx / d) * 2.1;
          impactPushZ += (dz / d) * 2.1;
        }
      }
    }

    // Breakable crate collisions
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      if (c.broken || playerY > 2.2) continue;
      const dx = playerX - c.x;
      const dz = playerZ - c.z;
      if (dx * dx + dz * dz < c.radius * c.radius) {
        c.broken = true;
        c.group.visible = false;
        cratesBroken++;
        spawnDebrisBurst(c.x, c.z);
      }
    }

    // Update moving traffic obstacle cars
    for (let i = 0; i < trafficCars.length; i++) {
      const tc = trafficCars[i];
      tc.sampleFloat = (tc.sampleFloat + tc.speedSamplesPerSec * dt) % len;
      const s = samples[Math.floor(tc.sampleFloat)];
      tc.x = s.position.x + s.right.x * tc.laneOffset;
      tc.z = s.position.z + s.right.z * tc.laneOffset;
      tc.yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      tc.mesh.position.set(tc.x, 0.04, tc.z);
      tc.mesh.rotation.y = tc.yaw;

      if (playerY < 1.8) {
        const dx = playerX - tc.x;
        const dz = playerZ - tc.z;
        if (dx * dx + dz * dz < 8.4) {
          obstacleImpact = true;
          const d = Math.max(0.2, Math.hypot(dx, dz));
          impactPushX += (dx / d) * 1.8;
          impactPushZ += (dz / d) * 1.8;
        }
      }
    }

    // Update smash debris particles
    for (let i = 0; i < debrisPool.length; i++) {
      const p = debrisPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 22 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.2, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
    }

    // Check interactive zig-zag slalom drift gates
    for (let i = 0; i < zigZagGates.length; i++) {
      const z = zigZagGates[i];
      if (z.passed) continue;
      z.coneMesh.rotation.y += dt * 1.8;
      const dx = playerX - z.x;
      const dz = playerZ - z.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 28 && playerY < 2.5) {
        z.passed = true;
        zigZagBonus++;
      }
    }

    const bumpyFactor =
      cfg.bumpyStrips && playerY < 0.35 && playerSampleIdx % 20 < 4
        ? Math.sin(elapsed * 32) * 0.045
        : 0;

    const inWaterSplash =
      Boolean(cfg.waterCrossings) &&
      playerY < 0.5 &&
      playerSampleIdx >= waterZoneStart &&
      playerSampleIdx <= waterZoneEnd;

    return {
      hitTurbo,
      nitroPicked,
      cratesBroken,
      zigZagBonus,
      obstacleImpact,
      impactPushX,
      impactPushZ,
      bumpyFactor,
      inWaterSplash,
    };
  };

  const respawnLapItems = () => {
    for (const n of nitroPickups) {
      n.collected = false;
      n.mesh.visible = true;
    }
    for (const c of crates) {
      c.broken = false;
      c.group.visible = true;
    }
    for (const z of zigZagGates) {
      z.passed = false;
    }
  };

  return {
    group,
    ramps,
    loops,
    turboPads,
    nitroPickups,
    movingBarriers,
    rotatingArms,
    swingingHammers,
    crates,
    trafficCars,
    zigZagGates,
    evaluateRampSurface,
    findLoopEntry,
    updateFrame,
    respawnLapItems,
    dispose: () => {
      parentGroup.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
