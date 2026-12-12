import * as THREE from 'three';
import { CircuitWeather, CustomMapSpec, MapSpec } from '../data/carCatalog';
import { loadImportedAssetBuffer } from '../data/customAssetStore';
import { parse3DModelBuffer } from './customModelLoader';
import { applyUnitySkyHdr, loadUnityCityPrefabs } from './unityAssetLoader';
import {
  createBuildingFacadeTexture,
  createCheckerTexture,
  createRoadBumpTexture,
  createRoadTexture,
} from './webglUtils';

export interface TrackSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  t: number;
}

export interface TrackCoinNode {
  id: number;
  mesh: THREE.Mesh;
  x: number;
  z: number;
  collected: boolean;
}

export interface CityTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  roadHalfWidth: number;
  totalLength: number;
  checkpointCount: number;
  getNearestSample: (x: number, z: number, hintIdx?: number) => {
    index: number;
    t: number;
    distanceSq: number;
    lateralOffset: number;
    point: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
  };
  updateFrame: (dt: number, playerX: number, playerZ: number) => number;
  respawnCoins: () => void;
  dispose: () => void;
}

function createRealSkyDome(weather: CircuitWeather): {
  mesh: THREE.Mesh;
  stars: THREE.Points | null;
  dispose: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const cyberpunk = weather === 'cyberpunk';
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (cyberpunk) {
    grad.addColorStop(0, '#02030c');
    grad.addColorStop(0.36, '#0d0924');
    grad.addColorStop(0.51, '#31104d');
    grad.addColorStop(0.6, '#581c6b');
    grad.addColorStop(0.68, '#082f49');
    grad.addColorStop(1, '#060916');
  } else if (weather === 'night') {
    grad.addColorStop(0, '#020612');
    grad.addColorStop(0.42, '#071126');
    grad.addColorStop(0.56, '#122242');
    grad.addColorStop(1, '#070b14');
  } else if (weather === 'overcast') {
    grad.addColorStop(0, '#5d6b7d');
    grad.addColorStop(0.45, '#8695a8');
    grad.addColorStop(0.58, '#adbac9');
    grad.addColorStop(1, '#586473');
  } else {
    grad.addColorStop(0, '#1354b8');
    grad.addColorStop(0.35, '#4c93e8');
    grad.addColorStop(0.52, '#a8d5fb');
    grad.addColorStop(0.62, '#d8edff');
    grad.addColorStop(1, '#4c657a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle clouds in Day / Overcast
  if (weather !== 'night' && !cyberpunk) {
    ctx.fillStyle = weather === 'overcast' ? 'rgba(226, 232, 240, 0.22)' : 'rgba(255, 255, 255, 0.28)';
    for (let i = 0; i < 48; i++) {
      const cx = (i * 97) % 512;
      const cy = 110 + ((i * 53) % 140);
      const rx = 26 + ((i * 19) % 44);
      const ry = 8 + ((i * 7) % 14);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Real Sun, Moon, or Cyberpunk Synth Horizon Orb in sky dome
  const discX = 335;
  const discY = cyberpunk ? 210 : 148;
  const discGrad = ctx.createRadialGradient(
    discX,
    discY,
    2,
    discX,
    discY,
    cyberpunk ? 62 : weather === 'night' ? 30 : 48,
  );
  if (cyberpunk) {
    discGrad.addColorStop(0, 'rgba(244, 114, 182, 0.92)');
    discGrad.addColorStop(0.32, 'rgba(34, 211, 238, 0.45)');
    discGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.16)');
    discGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  } else if (weather === 'night') {
    discGrad.addColorStop(0, 'rgba(241, 245, 255, 0.96)');
    discGrad.addColorStop(0.35, 'rgba(186, 214, 255, 0.45)');
    discGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
  } else if (weather === 'overcast') {
    discGrad.addColorStop(0, 'rgba(248, 250, 252, 0.45)');
    discGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
  } else {
    discGrad.addColorStop(0, 'rgba(255, 253, 232, 1)');
    discGrad.addColorStop(0.28, 'rgba(254, 240, 138, 0.72)');
    discGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  }
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(discX, discY, cyberpunk ? 64 : 50, 0, Math.PI * 2);
  ctx.fill();

  const skyTex = new THREE.CanvasTexture(canvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyGeo = new THREE.SphereGeometry(960, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  disposables.push(skyTex, skyGeo, skyMat);

  let stars: THREE.Points | null = null;
  if (weather === 'night' || cyberpunk) {
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.39996) % (Math.PI * 2));
      const u = Math.sin(i * 12.9898) * 43758.5453;
      const frac = u - Math.floor(u);
      const phi = Math.acos(0.08 + frac * 0.92);
      const r = 880;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: cyberpunk ? 0xa5f3fc : 0xe2ecff,
      size: 2.3,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    stars = new THREE.Points(starGeo, starMat);
    disposables.push(starGeo, starMat);
  }

  return {
    mesh,
    stars,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 0.0001) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

export function buildCityTrack(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  mapSpec: MapSpec | CustomMapSpec,
  weather: CircuitWeather,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): CityTrack {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  let disposed = false;
  const group = new THREE.Group();
  const roadHalfWidth = mapSpec.roadHalfWidth || 9.5;
  const controlPts = mapSpec.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = 320;

  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const position = curve.getPointAt(t);
    position.y = 0;
    const tangent = curve.getTangentAt(t).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ position, tangent, right, t });
  }

  // Compute dynamic circuit bounding box so buildings, water & ground fit any built-in or imported map
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of samples) {
    if (s.position.x < minX) minX = s.position.x;
    if (s.position.x > maxX) maxX = s.position.x;
    if (s.position.z < minZ) minZ = s.position.z;
    if (s.position.z > maxZ) maxZ = s.position.z;
  }

  // Sky dome, fog, and IBL setup per weather preset (Cyberpunk City forces neon atmosphere)
  const cyberpunkMode =
    weather === 'cyberpunk' || Boolean(mapSpec.isCyberpunk) || mapSpec.id === 'cyberpunk_city';
  const effectiveTrackWeather: CircuitWeather = cyberpunkMode ? 'cyberpunk' : weather;
  const nightMode = effectiveTrackWeather === 'night' || cyberpunkMode;
  const overcastMode = effectiveTrackWeather === 'overcast';
  const fogColor = cyberpunkMode ? 0x0b0a1c : nightMode ? 0x070f1e : overcastMode ? 0x8d9bab : 0x9ecbf2;
  const fogDensity = cyberpunkMode ? 0.00145 : nightMode ? 0.0021 : overcastMode ? 0.0026 : 0.00095;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  const skyDome = createRealSkyDome(effectiveTrackWeather);
  disposables.push(skyDome);
  group.add(skyDome.mesh);
  if (skyDome.stars) group.add(skyDome.stars);

  // Defer HDR PMREM slightly so frame 0-2 present immediately without blocking countdown
  if (!isSoftwareGl && !cyberpunkMode) {
    const base = import.meta.env.BASE_URL || '/';
    const hdrUrl =
      effectiveTrackWeather === 'night'
        ? `${base}unity-assets/sky/night_sky.hdr`
        : effectiveTrackWeather === 'overcast'
          ? `${base}unity-assets/sky/overcast_sky.hdr`
          : `${base}unity-assets/sky/day_sky.hdr`;

    window.setTimeout(() => {
      if (disposed) return;
      void applyUnitySkyHdr(scene, renderer, hdrUrl, false).then((tex) => {
        if (disposed) {
          tex?.dispose();
        } else if (tex) {
          disposables.push(tex);
        }
      });
    }, 350);
  }

  const hemi = new THREE.HemisphereLight(
    cyberpunkMode ? 0x38bdf8 : nightMode ? 0x263b63 : overcastMode ? 0xcbd5e1 : 0xe0f2fe,
    cyberpunkMode ? 0x24103a : nightMode ? 0x0b101a : 0x3b4838,
    cyberpunkMode ? 0.78 : nightMode ? 0.42 : overcastMode ? 0.95 : 1.05,
  );
  group.add(hemi);

  const sun = new THREE.DirectionalLight(
    cyberpunkMode ? 0xa5f3fc : nightMode ? 0x7ba5f2 : overcastMode ? 0xe2e8f0 : 0xfff5db,
    cyberpunkMode ? 1.15 : nightMode ? 0.72 : overcastMode ? 1.15 : 2.35,
  );
  sun.position.set(140, nightMode ? 110 : 155, -90);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -260;
  sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260;
  sun.shadow.camera.bottom = -260;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 480;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun);

  if (cyberpunkMode) {
    const magentaFill = new THREE.DirectionalLight(0xf43f8e, 0.55);
    magentaFill.position.set(-130, 80, 120);
    group.add(magentaFill);
  }

  // Moving streetlamp / neon pools around player car
  const activeNightLights: THREE.PointLight[] = [];
  if (nightMode && !isSoftwareGl) {
    for (let i = 0; i < 3; i++) {
      const color = cyberpunkMode ? (i % 2 === 0 ? 0x22d3ee : 0xf43f8e) : 0xffcb77;
      const pl = new THREE.PointLight(color, cyberpunkMode ? 58 : 46, 40, 1.45);
      pl.position.set(0, 6.8, 0);
      group.add(pl);
      activeNightLights.push(pl);
    }
  }

  // Terrain ground plane (or coastal harbor water + concrete island ground)
  const groundGeo = track(new THREE.PlaneGeometry(2600, 2600));
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      color: mapSpec.hasWater
        ? nightMode
          ? 0x091d2e
          : 0x0e5e7a
        : cyberpunkMode
          ? 0x070b17
          : nightMode
            ? 0x12181f
            : 0x364434,
      roughness: mapSpec.hasWater ? 0.22 : cyberpunkMode ? 0.72 : 0.95,
      metalness: mapSpec.hasWater ? 0.55 : cyberpunkMode ? 0.18 : 0.02,
    }),
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = mapSpec.hasWater ? -0.22 : 0;
  ground.receiveShadow = true;
  group.add(ground);

  // Build asphalt road ribbon, concrete sidewalks & racing curbs
  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const curbPositions: number[] = [];
  const curbColors: number[] = [];
  const curbIndices: number[] = [];

  const deckPositions: number[] = [];
  const deckIndices: number[] = [];

  const curbOuter = roadHalfWidth + 1.3;
  const deckOuter = roadHalfWidth + 4.4;
  let accumDist = 0;

  for (let i = 0; i <= sampleCount; i++) {
    const curr = samples[i % sampleCount];
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    if (i > 0) accumDist += curr.position.distanceTo(prev.position);

    const left = curr.position.clone().addScaledVector(curr.right, -roadHalfWidth);
    const right = curr.position.clone().addScaledVector(curr.right, roadHalfWidth);

    roadPositions.push(left.x, 0.035, left.z, right.x, 0.035, right.z);
    const v = accumDist / 18;
    roadUvs.push(0, v, 1, v);

    const leftOuter = curr.position.clone().addScaledVector(curr.right, -curbOuter);
    const rightOuter = curr.position.clone().addScaledVector(curr.right, curbOuter);
    curbPositions.push(
      leftOuter.x, 0.03, leftOuter.z,
      left.x, 0.05, left.z,
      right.x, 0.05, right.z,
      rightOuter.x, 0.03, rightOuter.z,
    );
    const isAlt = i % 2 === 0;
    const r = cyberpunkMode ? (isAlt ? 0.12 : 0.94) : isAlt ? 0.86 : 0.93;
    const g = cyberpunkMode ? (isAlt ? 0.85 : 0.24) : isAlt ? 0.16 : 0.93;
    const b = cyberpunkMode ? (isAlt ? 0.95 : 0.58) : isAlt ? 0.14 : 0.94;
    for (let k = 0; k < 4; k++) curbColors.push(r, g, b);

    const dl = curr.position.clone().addScaledVector(curr.right, -deckOuter);
    const dr = curr.position.clone().addScaledVector(curr.right, deckOuter);
    deckPositions.push(dl.x, 0.015, dl.z, dr.x, 0.015, dr.z);

    if (i < sampleCount) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      deckIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

      const cb = i * 4;
      curbIndices.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4);
      curbIndices.push(cb + 2, cb + 3, cb + 6, cb + 3, cb + 7, cb + 6);
    }
  }

  const deckGeo = track(new THREE.BufferGeometry());
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
  deckGeo.setIndex(deckIndices);
  deckGeo.computeVertexNormals();
  const deckMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x101629 : nightMode ? 0x1e2530 : 0x646e78,
      roughness: cyberpunkMode ? 0.55 : 0.88,
      metalness: cyberpunkMode ? 0.25 : 0.05,
    }),
  );
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  const roadGeo = track(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadTex = track(createRoadTexture(maxAnisotropy, cyberpunkMode));
  const roadBump = track(createRoadBumpTexture(maxAnisotropy));
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      bumpMap: roadBump,
      bumpScale: 0.035,
      roughness: cyberpunkMode ? 0.22 : nightMode ? 0.36 : overcastMode ? 0.5 : 0.72,
      metalness: cyberpunkMode ? 0.36 : nightMode ? 0.24 : 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const curbGeo = track(new THREE.BufferGeometry());
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
  curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
  curbGeo.setIndex(curbIndices);
  curbGeo.computeVertexNormals();

  const curbMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: cyberpunkMode ? 0.35 : 0.72,
      metalness: cyberpunkMode ? 0.22 : 0.05,
      emissive: cyberpunkMode ? 0x1e293b : 0x000000,
      emissiveIntensity: cyberpunkMode ? 0.65 : 0,
    }),
  );
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  // Start / Finish Checkered Line & Overhead Gantry
  const startSample = samples[0];
  const startYaw = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
  const checkerTex = track(createCheckerTexture(maxAnisotropy));
  const lineMat = track(
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const lineGeo = track(new THREE.PlaneGeometry(roadHalfWidth * 2, 3.2));
  const lineMesh = new THREE.Mesh(lineGeo, lineMat);
  lineMesh.rotation.order = 'YXZ';
  lineMesh.rotation.y = startYaw;
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.set(startSample.position.x, 0.06, startSample.position.z);
  group.add(lineMesh);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.position);
  gantryGroup.rotation.y = startYaw;
  const pillarGeo = track(new THREE.BoxGeometry(0.95, 7.6, 0.95));
  const gantryMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }),
  );
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x22d3ee : 0xea580c,
      emissive: cyberpunkMode ? 0x06b6d4 : 0x9a3412,
      emissiveIntensity: cyberpunkMode ? 2.1 : nightMode ? 1.15 : 0.38,
      roughness: 0.28,
    }),
  );
  [-roadHalfWidth - 1.5, roadHalfWidth + 1.5].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, gantryMat);
    pillar.position.set(px, 3.8, 0);
    pillar.castShadow = true;
    gantryGroup.add(pillar);
  });
  const archGeo = track(new THREE.BoxGeometry((roadHalfWidth + 1.9) * 2, 1.35, 1.15));
  const arch = new THREE.Mesh(archGeo, bannerMat);
  arch.position.set(0, 7.25, 0);
  arch.castShadow = true;
  gantryGroup.add(arch);
  group.add(gantryGroup);

  // Holographic Neon Light Arches in Cyberpunk City (placed safely off-track)
  if (cyberpunkMode) {
    const cyanNeonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
    const magentaNeonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf43f8e,
        emissive: 0xe11d48,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );
    const holoPillarGeo = track(new THREE.BoxGeometry(0.45, 7.4, 0.45));
    const holoBeamGeo = track(new THREE.BoxGeometry((roadHalfWidth + 2.3) * 2, 0.42, 0.45));
    const archStep = 32;
    for (let i = archStep; i < sampleCount - 16; i += archStep) {
      const s = samples[i];
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      const neonMat = (i / archStep) % 2 === 0 ? cyanNeonMat : magentaNeonMat;
      const archG = new THREE.Group();
      archG.position.copy(s.position);
      archG.rotation.y = yaw;
      [-roadHalfWidth - 2.05, roadHalfWidth + 2.05].forEach((px) => {
        const pMesh = new THREE.Mesh(holoPillarGeo, neonMat);
        pMesh.position.set(px, 3.7, 0);
        archG.add(pMesh);
      });
      const beam = new THREE.Mesh(holoBeamGeo, neonMat);
      beam.position.set(0, 7.45, 0);
      archG.add(beam);
      group.add(archG);
    }
  }

  // Roadside Guardrail Posts
  const postCount = 140;
  const postGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8));
  const postMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.68, roughness: 0.35 }),
  );
  const postInstanced = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
  const dummy = new THREE.Object3D();
  let postIdx = 0;
  for (let i = 0; i < postCount; i++) {
    const s = samples[Math.floor((i * sampleCount) / postCount)];
    [-1, 1].forEach((side) => {
      const p = s.position.clone().addScaledVector(s.right, side * (roadHalfWidth + 1.7));
      dummy.position.set(p.x, 0.52, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInstanced.setMatrixAt(postIdx++, dummy.matrix);
    });
  }
  postInstanced.instanceMatrix.needsUpdate = true;
  postInstanced.computeBoundingSphere();
  group.add(postInstanced);

  // Street Lamps
  const lampCount = 36;
  const lampWorldPositions: THREE.Vector3[] = [];
  const poleGeo = track(new THREE.CylinderGeometry(0.12, 0.18, 7.2, 8));
  const poleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.4 }),
  );
  const bulbGeo = track(new THREE.BoxGeometry(0.95, 0.22, 0.5));
  const bulbMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x22d3ee : nightMode ? 0xfef3c7 : 0xcbd5e1,
      emissive: cyberpunkMode ? 0x06b6d4 : nightMode ? 0xfde047 : 0x000000,
      emissiveIntensity: cyberpunkMode ? 3.5 : nightMode ? 3.2 : 0,
    }),
  );
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const s = samples[Math.floor((i * sampleCount) / lampCount)];
    const p = s.position.clone().addScaledVector(s.right, roadHalfWidth + 2.75);
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    dummy.position.set(p.x, 3.6, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    const bulbPos = p.clone().addScaledVector(s.right, -0.55);
    lampWorldPositions.push(new THREE.Vector3(bulbPos.x, 6.9, bulbPos.z));
    dummy.position.set(bulbPos.x, 7.1, bulbPos.z);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  group.add(poles, bulbs);

  // Check distance to every road segment so scenery stays off the asphalt and curbs
  const minDistToRoad = (x: number, z: number): number => {
    let minSq = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const a = samples[i].position;
      const b = samples[(i + 1) % samples.length].position;
      const dSq = pointToSegmentDistSq(x, z, a.x, a.z, b.x, b.z);
      if (dSq < minSq) minSq = dSq;
    }
    return Math.sqrt(minSq);
  };

  // Initial lightweight city buildings (strictly validated off-road)
  const buildingPalettes = cyberpunkMode
    ? ['#0b1020', '#120c22', '#0a1524', '#160e26']
    : ['#8c7a6b', '#6d7885', '#9a8470', '#5a6778'];
  const buildingMats = buildingPalettes.map((hex, idx) => {
    const tex = track(createBuildingFacadeTexture(nightMode, hex, maxAnisotropy, cyberpunkMode));
    return track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: cyberpunkMode ? 0.42 : 0.76,
        metalness: cyberpunkMode ? 0.35 : 0.12,
        emissive: cyberpunkMode
          ? new THREE.Color(idx % 2 === 0 ? 0x22d3ee : 0xec4899)
          : nightMode
            ? new THREE.Color(0x2a2315)
            : new THREE.Color(0x000000),
        emissiveMap: nightMode ? tex : null,
        emissiveIntensity: cyberpunkMode ? 1.15 : nightMode ? 0.72 : 0,
      }),
    );
  });
  const buildingGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const roofCapMat = track(
    new THREE.MeshStandardMaterial({
      color: cyberpunkMode ? 0x12192c : 0x334155,
      emissive: cyberpunkMode ? 0x0ea5e9 : 0x000000,
      emissiveIntensity: cyberpunkMode ? 0.35 : 0,
      roughness: 0.78,
      metalness: 0.18,
    }),
  );

  const cityDecorGroup = new THREE.Group();
  group.add(cityDecorGroup);

  const placedBuildings: Array<{
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    clearanceAvail: number;
    variant: number;
  }> = [];

  const gridPad = 140;
  const gMinX = Math.floor((minX - gridPad) / 40) * 40;
  const gMaxX = Math.ceil((maxX + gridPad) / 40) * 40;
  const gMinZ = Math.floor((minZ - gridPad) / 40) * 40;
  const gMaxZ = Math.ceil((maxZ + gridPad) / 40) * 40;
  const buildingDensity =
    'buildingDensity' in mapSpec ? mapSpec.buildingDensity : 0.85;
  const densityThreshold = 1 - Math.max(0.3, Math.min(1, buildingDensity)) * 0.72;

  for (let gx = gMinX; gx <= gMaxX; gx += 40) {
    for (let gz = gMinZ; gz <= gMaxZ; gz += 40) {
      const hash = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453);
      const frac = hash - Math.floor(hash);
      if (frac < densityThreshold) continue;
      const x = gx + (frac - 0.5) * 6;
      const z = gz + (((frac * 13) % 1) - 0.5) * 6;
      const w = 13 + ((frac * 17) % 9);
      const d = 13 + ((frac * 23) % 9);
      const radius = Math.hypot(w, d) * 0.5;
      const dist = minDistToRoad(x, z);
      // Keep buildings outside the road, curb, and sidewalk margin
      if (dist < roadHalfWidth + radius + 7.5) continue;
      const h = 18 + ((frac * 53) % 34);
      placedBuildings.push({
        x,
        z,
        w,
        d,
        h,
        clearanceAvail: dist - (roadHalfWidth + 6.5),
        variant: Math.floor(frac * 100) % buildingMats.length,
      });
    }
  }

  placedBuildings.forEach((b) => {
    const mesh = new THREE.Mesh(buildingGeo, buildingMats[b.variant]);
    mesh.position.set(b.x, b.h * 0.5, b.z);
    mesh.scale.set(b.w, b.h, b.d);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    cityDecorGroup.add(mesh);

    const roof = new THREE.Mesh(buildingGeo, roofCapMat);
    roof.position.set(b.x, b.h + 0.5, b.z);
    roof.scale.set(b.w * 0.82, 1.0, b.d * 0.82);
    cityDecorGroup.add(roof);
  });

  // Roadside Trees (strictly outside sidewalk clearance)
  const treeGroup = new THREE.Group();
  group.add(treeGroup);
  const treePositions: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < sampleCount; i += 6) {
    const s = samples[i];
    const side = (i / 6) % 2 === 0 ? -1 : 1;
    const p = s.position.clone().addScaledVector(s.right, side * (roadHalfWidth + 5.6));
    if (minDistToRoad(p.x, p.z) >= roadHalfWidth + 4.8) {
      const sHash = Math.abs(Math.sin(p.x * 3.1 + p.z * 7.7));
      treePositions.push({ x: p.x, z: p.z, scale: 0.86 + (sHash % 0.28) });
    }
  }
  if (treePositions.length > 0) {
    const trunkGeo = track(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 7));
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }));
    const crownGeo = track(new THREE.DodecahedronGeometry(1.75, 1));
    const crownMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
    const color = new THREE.Color();

    treePositions.forEach((tp, idx) => {
      dummy.position.set(tp.x, 1.2 * tp.scale, tp.z);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.setScalar(tp.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tp.x, 3.2 * tp.scale, tp.z);
      dummy.scale.set(tp.scale, tp.scale * 1.15, tp.scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);

      const shade = nightMode ? 0.35 : 0.72 + (idx % 5) * 0.06;
      color.setRGB(0.18 * shade, 0.48 * shade, 0.22 * shade);
      crowns.setColorAt(idx, color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    treeGroup.add(trunks, crowns);
  }

  // Collectible Spinning Gold Coins along the racing line (+25 Coins each!)
  const coinNodes: TrackCoinNode[] = [];
  const coinGeo = track(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 20));
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: nightMode ? 0.85 : 0.4,
      metalness: 0.9,
      roughness: 0.16,
    }),
  );
  const coinCount = 18;
  for (let i = 0; i < coinCount; i++) {
    const sIdx = Math.floor(((i + 0.5) * sampleCount) / coinCount);
    const s = samples[sIdx % sampleCount];
    const laneShift = (i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0) * (roadHalfWidth * 0.42);
    const pos = s.position.clone().addScaledVector(s.right, laneShift);
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position.set(pos.x, 1.05, pos.z);
    mesh.castShadow = !isSoftwareGl;
    group.add(mesh);
    coinNodes.push({
      id: i,
      mesh,
      x: pos.x,
      z: pos.z,
      collected: false,
    });
  }

  // Load Custom 3D Environment Scenery if map was imported as GLB/GLTF/FBX
  const customEnvId = (mapSpec as CustomMapSpec).environmentAssetId;
  const customEnvFmt = (mapSpec as CustomMapSpec).environmentFormat;
  if (customEnvId && customEnvFmt) {
    void loadImportedAssetBuffer(customEnvId).then(async (buf) => {
      if (!buf || disposed) return;
      try {
        const envScene = await parse3DModelBuffer(buf, customEnvFmt);
        if (disposed) return;
        const box = new THREE.Box3().setFromObject(envScene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const span = Math.max(maxX - minX, maxZ - minZ, 260);
        const scale = span / Math.max(1, size.x, size.z);
        envScene.scale.setScalar(scale);
        envScene.position.set(-center.x * scale, -box.min.y * scale - 0.15, -center.z * scale);
        group.add(envScene);
      } catch (err) {
        console.warn('[CityTrack] Failed to mount custom 3D map scenery:', err);
      }
    });
  }

  // Upgrade city buildings, trees, and street props with real individual Unity FBX models
  void loadUnityCityPrefabs(effectiveTrackWeather, maxAnisotropy, isSoftwareGl).then((bundle) => {
    if (disposed) {
      bundle.dispose();
      return;
    }
    disposables.push(bundle);

    if (bundle.buildings.length > 0) {
      cityDecorGroup.clear();
      placedBuildings.forEach((b, idx) => {
        const proto = bundle.buildings[idx % bundle.buildings.length];
        // Scale down if necessary so FBX building radius NEVER exceeds b.clearanceAvail
        const desiredScale = 0.85 + ((idx * 13) % 8) * 0.04;
        const maxSafeScale = b.clearanceAvail / Math.max(1, proto.radius);
        if (maxSafeScale < 0.45) return; // Skip spot rather than overlap the road
        const finalScale = Math.min(desiredScale, maxSafeScale);

        const inst = proto.group.clone(true);
        inst.position.set(b.x, 0, b.z);
        inst.rotation.y = (idx * Math.PI) / 2;
        inst.scale.setScalar(finalScale);
        cityDecorGroup.add(inst);
      });
    }

    if (bundle.trees.length > 0) {
      treeGroup.clear();
      treePositions.forEach((tp, idx) => {
        const proto = bundle.trees[idx % bundle.trees.length];
        const inst = proto.clone(true);
        inst.scale.setScalar(tp.scale);
        inst.position.set(tp.x, 0, tp.z);
        inst.rotation.y = idx * 0.9;
        treeGroup.add(inst);
      });
    }

    if (bundle.cones.length > 0 || bundle.barriers.length > 0) {
      const propGroup = new THREE.Group();
      for (let i = 8; i < sampleCount; i += 14) {
        const s = samples[i];
        const side = i % 28 === 8 ? 1 : -1;
        const p = s.position.clone().addScaledVector(s.right, side * (roadHalfWidth + 1.55));
        if (minDistToRoad(p.x, p.z) < roadHalfWidth + 1.1) continue;
        const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
        if (bundle.barriers.length > 0 && i % 28 === 8) {
          const br = bundle.barriers[(i / 14) % bundle.barriers.length].clone(true);
          br.position.set(p.x, 0, p.z);
          br.rotation.y = yaw + Math.PI / 2;
          propGroup.add(br);
        } else if (bundle.cones.length > 0) {
          const cone = bundle.cones[i % bundle.cones.length].clone(true);
          cone.position.set(p.x, 0, p.z);
          propGroup.add(cone);
        }
      }
      group.add(propGroup);
    }
  });

  scene.add(group);

  const getNearestSample = (x: number, z: number, hintIdx?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const len = samples.length;

    if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < len) {
      for (let offset = -16; offset <= 16; offset++) {
        const i = (hintIdx + offset + len) % len;
        const dx = x - samples[i].position.x;
        const dz = z - samples[i].position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    if (bestDistSq > 196) {
      bestDistSq = Infinity;
      for (let i = 0; i < len; i++) {
        const dx = x - samples[i].position.x;
        const dz = z - samples[i].position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const s = samples[bestIdx];
    const relX = x - s.position.x;
    const relZ = z - s.position.z;
    const lateralOffset = relX * s.right.x + relZ * s.right.z;
    return {
      index: bestIdx,
      t: s.t,
      distanceSq: bestDistSq,
      lateralOffset,
      point: s.position,
      tangent: s.tangent,
      right: s.right,
    };
  };

  let animTime = 0;
  const updateFrame = (dt: number, playerX: number, playerZ: number): number => {
    animTime += dt;
    let coinsPicked = 0;

    for (let i = 0; i < coinNodes.length; i++) {
      const c = coinNodes[i];
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.1;
      c.mesh.position.y = 1.0 + Math.sin(animTime * 3.6 + c.id) * 0.16;
      const dx = playerX - c.x;
      const dz = playerZ - c.z;
      if (dx * dx + dz * dz < 8.5) {
        c.collected = true;
        c.mesh.visible = false;
        coinsPicked++;
      }
    }

    if (activeNightLights.length > 0 && lampWorldPositions.length > 0) {
      // Move the 3 streetlamp point lights to the nearest poles around the player car
      let d0 = Infinity;
      let d1 = Infinity;
      let d2 = Infinity;
      let i0 = 0;
      let i1 = 0;
      let i2 = 0;
      for (let i = 0; i < lampWorldPositions.length; i++) {
        const pos = lampWorldPositions[i];
        const dx = pos.x - playerX;
        const dz = pos.z - playerZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < d0) {
          d2 = d1;
          i2 = i1;
          d1 = d0;
          i1 = i0;
          d0 = dSq;
          i0 = i;
        } else if (dSq < d1) {
          d2 = d1;
          i2 = i1;
          d1 = dSq;
          i1 = i;
        } else if (dSq < d2) {
          d2 = dSq;
          i2 = i;
        }
      }
      if (activeNightLights[0]) activeNightLights[0].position.copy(lampWorldPositions[i0]);
      if (activeNightLights[1]) activeNightLights[1].position.copy(lampWorldPositions[i1]);
      if (activeNightLights[2]) activeNightLights[2].position.copy(lampWorldPositions[i2]);
    }

    return coinsPicked;
  };

  const respawnCoins = () => {
    for (const c of coinNodes) {
      c.collected = false;
      c.mesh.visible = true;
    }
  };

  return {
    group,
    curve,
    samples,
    roadHalfWidth,
    totalLength,
    checkpointCount: 8,
    getNearestSample,
    updateFrame,
    respawnCoins,
    dispose: () => {
      disposed = true;
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
