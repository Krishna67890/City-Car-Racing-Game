import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { CarSpec, CircuitWeather } from '../data/carCatalog';
import { loadImportedAssetBuffer } from '../data/customAssetStore';
import { buildProceduralCar, CarRig } from './carBuilder';
import { load3DModelFromUrl, parse3DModelBuffer } from './customModelLoader';
import {
  createBuildingFacadeTexture,
  createCarbonFiberTexture,
  createCarPadTexture,
  createGarageFloorTexture,
  createGarageWallTexture,
} from './webglUtils';

const fbxLoader = new FBXLoader();
const textureLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();

const fbxCache = new Map<string, Promise<THREE.Group>>();
const texCache = new Map<string, Promise<THREE.Texture>>();
const hdrCache = new Map<string, Promise<THREE.Texture>>();

const CAR_PAINT_TINT: Record<string, number> = {
  Fury: 0xe91515,
  Diesel: 0x353940,
  Lagoon: 0xff5a1f,
  Zegato: 0xd41c1c,
  Megan: 0x8ea39d,
  Thunder: 0x454952,
  Stranger: 0x383d45,
  Caravan: 0xf7f2e8,
};

function loadFbxCached(url: string): Promise<THREE.Group> {
  if (!fbxCache.has(url)) {
    fbxCache.set(
      url,
      new Promise((resolve, reject) => {
        const origWarn = console.warn;
        console.warn = (...args: unknown[]) => {
          if (typeof args[0] === 'string' && args[0].includes('TIF loader not found')) {
            return;
          }
          origWarn.apply(console, args);
        };
        fbxLoader.load(
          url,
          (group) => {
            console.warn = origWarn;
            resolve(group);
          },
          undefined,
          (err) => {
            console.warn = origWarn;
            reject(err);
          },
        );
      }),
    );
  }
  return fbxCache.get(url)!;
}

export function loadTextureCached(
  url: string,
  maxAnisotropy = 4,
): Promise<THREE.Texture> {
  if (!texCache.has(url)) {
    texCache.set(
      url,
      new Promise((resolve, reject) => {
        textureLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAnisotropy;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject,
        );
      }),
    );
  }
  return texCache.get(url)!;
}

export function loadHdrCached(url: string): Promise<THREE.Texture> {
  if (!hdrCache.has(url)) {
    hdrCache.set(
      url,
      new Promise((resolve, reject) => {
        rgbeLoader.load(
          url,
          (tex) => {
            tex.mapping = THREE.EquirectangularReflectionMapping;
            resolve(tex);
          },
          undefined,
          reject,
        );
      }),
    );
  }
  return hdrCache.get(url)!;
}

function mapUnityCarMaterial(
  matName: string,
  spec: CarSpec,
  bodyTex: THREE.Texture | null,
  wheelTex: THREE.Texture | null,
  isSoftwareGl: boolean,
  tailMaterialsOut: THREE.MeshStandardMaterial[],
  headMaterialsOut: THREE.MeshStandardMaterial[],
  customPaintHex?: string,
): THREE.Material {
  const n = matName.toLowerCase();
  const hasPaintOverride = Boolean(customPaintHex && customPaintHex.trim().length > 0);
  const isCustomVariant = spec.id !== spec.fbxModelId || hasPaintOverride;

  if (n.includes('glass') || n.includes('window')) {
    return new THREE.MeshPhysicalMaterial({
      color: 0x09131f,
      metalness: 0.2,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.64,
    });
  }

  if (n.includes('lightsback') || n.includes('lights_back')) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      map: bodyTex,
      emissive: 0xef4444,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    tailMaterialsOut.push(mat);
    return mat;
  }

  if (n.includes('lightsfront') || n.includes('lights_front')) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      map: bodyTex,
      emissive: 0xfef08a,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    });
    headMaterialsOut.push(mat);
    return mat;
  }

  if (n.includes('light')) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bodyTex,
      emissive: 0xffe8a3,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    });
    headMaterialsOut.push(mat);
    return mat;
  }

  if (n.includes('tyre') || n.includes('tire')) {
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wheelTex,
      roughness: 0.88,
      metalness: 0.08,
    });
  }

  if (n.includes('wheel')) {
    return new THREE.MeshStandardMaterial({
      color: isCustomVariant ? new THREE.Color(spec.rimColor) : 0xffffff,
      map: isCustomVariant ? null : wheelTex,
      roughness: isCustomVariant ? 0.22 : 0.34,
      metalness: isCustomVariant ? 0.88 : 0.72,
    });
  }

  if (n.includes('chrome') || n.includes('mirror') || n.includes('pipes')) {
    return new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: isCustomVariant ? null : bodyTex,
      metalness: 0.94,
      roughness: 0.12,
    });
  }

  if (
    n.includes('interior') ||
    n.includes('chassis') ||
    n.includes('base') ||
    n.includes('plastic')
  ) {
    return new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      map: n.includes('plastic') && !isCustomVariant ? bodyTex : null,
      roughness: 0.76,
      metalness: 0.18,
    });
  }

  if (n.includes('body1')) {
    return new THREE.MeshPhysicalMaterial({
      color: isCustomVariant ? new THREE.Color(spec.accentColor) : 0xee3340,
      map: isCustomVariant ? null : bodyTex,
      metalness: 0.5,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  }

  if (n.includes('carpaint') || n.includes('body')) {
    return new THREE.MeshPhysicalMaterial({
      color: hasPaintOverride
        ? new THREE.Color(customPaintHex)
        : isCustomVariant
          ? new THREE.Color(spec.primaryColor)
          : CAR_PAINT_TINT[spec.fbxModelId] ?? 0xffffff,
      map: isCustomVariant ? null : bodyTex,
      metalness: spec.metallicFinish ?? 0.56,
      roughness: spec.roughnessFinish ?? 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  }

  return new THREE.MeshStandardMaterial({
    color: isCustomVariant ? new THREE.Color(spec.accentColor) : 0xffffff,
    map: isCustomVariant ? null : bodyTex,
    metalness: 0.42,
    roughness: 0.38,
  });
}

function attachPivotWheel(
  wheelObj: THREE.Object3D,
  modelRoot: THREE.Object3D,
  steerPivot: THREE.Group | null,
  wheelsOut: THREE.Object3D[],
) {
  wheelObj.updateWorldMatrix(true, false);
  const box = new THREE.Box3().setFromObject(wheelObj);
  if (box.isEmpty()) return;

  const center = new THREE.Vector3();
  box.getCenter(center);
  modelRoot.worldToLocal(center);

  const spinGroup = new THREE.Group();
  spinGroup.name = `${wheelObj.name}_spin`;

  if (steerPivot) {
    steerPivot.position.copy(center);
    steerPivot.add(spinGroup);
  } else {
    spinGroup.position.copy(center);
    modelRoot.add(spinGroup);
  }

  wheelObj.updateMatrixWorld(true);
  spinGroup.updateMatrixWorld(true);
  spinGroup.attach(wheelObj);
  wheelsOut.push(spinGroup);
}

function attachCarUpgradeHardware(
  spec: CarSpec,
  upgradeLevel: number,
  rig: CarRig,
  normSize: THREE.Vector3,
  maxAnisotropy: number,
  extraDisposables: Array<{ dispose: () => void }>,
) {
  const halfW = normSize.x * 0.5;
  const halfL = normSize.z * 0.5;
  const carbonTex = createCarbonFiberTexture(maxAnisotropy);
  extraDisposables.push(carbonTex);

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.85,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.94,
    roughness: 0.16,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.accentColor),
    metalness: 0.55,
    roughness: 0.22,
    clearcoat: 1.0,
  });
  extraDisposables.push(carbonMat, titaniumMat, accentMat);

  if (spec.hasRacingStripe) {
    const stripeGeo = new THREE.BoxGeometry(0.32, 0.014, normSize.z * 0.72);
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(0, normSize.y * 0.63, -0.18);
    extraDisposables.push(stripeGeo);
    rig.bodyTiltGroup.add(stripe);
  }

  if (upgradeLevel >= 1) {
    const caliperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.caliperColor),
      metalness: 0.65,
      roughness: 0.25,
    });
    const caliperGeo = new THREE.BoxGeometry(0.11, 0.2, 0.16);
    extraDisposables.push(caliperMat, caliperGeo);

    const addCaliper = (x: number, y: number, z: number) => {
      const m = new THREE.Mesh(caliperGeo, caliperMat);
      m.position.set(x, y, z);
      rig.root.add(m);
    };
    const fl = rig.frontLeftSteer.position;
    const fr = rig.frontRightSteer.position;
    if (fl.lengthSq() > 0.01) {
      addCaliper(fl.x * 0.92, fl.y + 0.02, fl.z + 0.12);
      addCaliper(fr.x * 0.92, fr.y + 0.02, fr.z + 0.12);
    }
  }

  if (upgradeLevel >= 2) {
    const frontSplitterGeo = new THREE.BoxGeometry(normSize.x * 0.96, 0.05, 0.42);
    const frontSplitter = new THREE.Mesh(frontSplitterGeo, carbonMat);
    frontSplitter.position.set(0, 0.09, -halfL + 0.08);
    rig.bodyTiltGroup.add(frontSplitter);

    const skirtGeo = new THREE.BoxGeometry(0.14, 0.06, normSize.z * 0.62);
    [-1, 1].forEach((side) => {
      const skirt = new THREE.Mesh(skirtGeo, carbonMat);
      skirt.position.set(side * (halfW - 0.02), 0.11, 0.04);
      rig.bodyTiltGroup.add(skirt);
    });
    extraDisposables.push(frontSplitterGeo, skirtGeo);
  }

  if (upgradeLevel >= 3) {
    const diffGeo = new THREE.BoxGeometry(normSize.x * 0.78, 0.12, 0.24);
    const diffuser = new THREE.Mesh(diffGeo, carbonMat);
    diffuser.position.set(0, 0.14, halfL - 0.05);
    rig.bodyTiltGroup.add(diffuser);

    const tipGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.24, 14);
    tipGeo.rotateX(Math.PI / 2);
    [-0.58, -0.44, 0.44, 0.58].forEach((tx) => {
      const tip = new THREE.Mesh(tipGeo, titaniumMat);
      tip.position.set(tx, 0.17, halfL + 0.05);
      rig.bodyTiltGroup.add(tip);
    });
    extraDisposables.push(diffGeo, tipGeo);
  }

  if (upgradeLevel >= 4) {
    const pylonGeo = new THREE.BoxGeometry(0.05, 0.34, 0.22);
    const bladeGeo = new THREE.BoxGeometry(normSize.x * 0.98, 0.045, 0.34);
    const endplateGeo = new THREE.BoxGeometry(0.04, 0.18, 0.4);

    [-0.52, 0.52].forEach((px) => {
      const pylon = new THREE.Mesh(pylonGeo, carbonMat);
      pylon.position.set(px, normSize.y * 0.62, halfL - 0.32);
      rig.bodyTiltGroup.add(pylon);
    });
    const blade = new THREE.Mesh(bladeGeo, carbonMat);
    blade.position.set(0, normSize.y * 0.62 + 0.18, halfL - 0.28);
    blade.rotation.x = 0.09;
    rig.bodyTiltGroup.add(blade);

    [-1, 1].forEach((side) => {
      const ep = new THREE.Mesh(endplateGeo, accentMat);
      ep.position.set(side * (normSize.x * 0.49), normSize.y * 0.62 + 0.18, halfL - 0.28);
      rig.bodyTiltGroup.add(ep);
    });
    extraDisposables.push(pylonGeo, bladeGeo, endplateGeo);
  }

  if (upgradeLevel >= 5) {
    const glowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.caliperColor),
      transparent: true,
      opacity: 0.72,
    });
    const neonGeo = new THREE.PlaneGeometry(normSize.x * 0.85, normSize.z * 0.72);
    const neon = new THREE.Mesh(neonGeo, glowMat);
    neon.rotation.x = -Math.PI / 2;
    neon.position.set(0, 0.032, 0);
    rig.bodyTiltGroup.add(neon);
    extraDisposables.push(glowMat, neonGeo);
  }

  const flameGeo = new THREE.ConeGeometry(0.11, 0.78, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.38);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  extraDisposables.push(flameGeo, flameMat);

  rig.nitroFlames.length = 0;
  [-0.48, 0.48].forEach((fx) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(fx, 0.17, halfL + 0.06);
    flame.visible = false;
    rig.bodyTiltGroup.add(flame);
    rig.nitroFlames.push(flame);
  });
}

async function applyCustomImportedCarModel(
  spec: CarSpec,
  rig: CarRig,
  fallback: CarRig,
  sharedShadowTex: THREE.Texture | undefined,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  upgradeLevel: number,
  extraDisposables: Array<{ dispose: () => void }>,
  isDisposed: () => boolean,
) {
  const fmt = spec.customFormat || 'glb';
  let loaded: THREE.Group | null = null;
  if (spec.customSourceType === 'url' && spec.customSourceUrl) {
    loaded = await load3DModelFromUrl(spec.customSourceUrl, fmt);
  } else {
    const buf = await loadImportedAssetBuffer(spec.id);
    if (buf) {
      loaded = await parse3DModelBuffer(buf, fmt);
    }
  }
  if (!loaded || isDisposed()) return;

  const clone = loaded.clone(true);
  const wheelCandidates: THREE.Object3D[] = [];
  clone.traverse((child) => {
    const lname = child.name.toLowerCase();
    if (lname.includes('wheel') || lname.includes('tire') || lname.includes('tyre')) {
      wheelCandidates.push(child);
    }
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = true;
    }
  });

  const alignGroup = new THREE.Group();
  alignGroup.add(clone);
  alignGroup.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  if (rawSize.x > rawSize.z * 1.12) {
    clone.rotation.y = Math.PI / 2;
    alignGroup.updateMatrixWorld(true);
  }

  const normBox = new THREE.Box3().setFromObject(alignGroup);
  const normSize = new THREE.Vector3();
  const normCenter = new THREE.Vector3();
  normBox.getSize(normSize);
  normBox.getCenter(normCenter);

  const scale = 4.45 / Math.max(0.01, normSize.z);
  alignGroup.scale.setScalar(scale);
  alignGroup.position.set(-normCenter.x * scale, -normBox.min.y * scale, -normCenter.z * scale);
  alignGroup.updateMatrixWorld(true);
  const scaledSize = normSize.clone().multiplyScalar(scale);

  rig.bodyTiltGroup.clear();
  rig.bodyTiltGroup.add(alignGroup);

  if (sharedShadowTex) {
    const sGeo = new THREE.PlaneGeometry(2.7, 5.1);
    const sMat = new THREE.MeshBasicMaterial({
      map: sharedShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    extraDisposables.push(sGeo, sMat);
    const sPlane = new THREE.Mesh(sGeo, sMat);
    sPlane.rotation.x = -Math.PI / 2;
    sPlane.position.y = 0.018;
    rig.root.add(sPlane);
  }

  // Remove fallback wheel pivots when the imported model provides named wheels
  if (wheelCandidates.length >= 4) {
    fallback.wheels.forEach((w) => {
      if (w.parent === rig.root) rig.root.remove(w);
    });
    rig.wheels.length = 0;
  }

  attachCarUpgradeHardware(
    spec,
    upgradeLevel,
    rig,
    scaledSize,
    maxAnisotropy,
    extraDisposables,
  );
}

/**
 * Builds a CarRig immediately and swaps in the FBX or custom 3D model once loaded.
 */
export function createUnityCarRig(
  spec: CarSpec,
  sharedShadowTex: THREE.Texture | undefined,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
  upgradeLevel = 0,
  customPaintHex?: string,
): CarRig {
  const paintedSpec = customPaintHex ? { ...spec, primaryColor: customPaintHex } : spec;
  const fallback = buildProceduralCar(paintedSpec, sharedShadowTex, isSoftwareGl);
  let disposed = false;
  const extraDisposables: Array<{ dispose: () => void }> = [];

  const rig: CarRig = {
    root: fallback.root,
    bodyTiltGroup: fallback.bodyTiltGroup,
    frontLeftSteer: fallback.frontLeftSteer,
    frontRightSteer: fallback.frontRightSteer,
    wheels: fallback.wheels,
    tailLightsMat: fallback.tailLightsMat,
    headLightsMat: fallback.headLightsMat,
    nitroFlames: fallback.nitroFlames,
    dispose: () => {
      disposed = true;
      fallback.dispose();
      extraDisposables.forEach((d) => d.dispose());
    },
  };

  if (spec.isCustomImport) {
    void applyCustomImportedCarModel(
      paintedSpec,
      rig,
      fallback,
      sharedShadowTex,
      isSoftwareGl,
      maxAnisotropy,
      upgradeLevel,
      extraDisposables,
      () => disposed,
    ).catch((err) => {
      console.warn(`[CustomCarLoader] Fallback for ${spec.id}:`, err);
    });
    return rig;
  }

  void (async () => {
    try {
      const modelId = spec.fbxModelId || spec.id;
      const base = import.meta.env.BASE_URL || '/';
      const [proto, bodyTex, wheelTex, shadowPng] = await Promise.all([
        loadFbxCached(`${base}unity-assets/cars/${modelId}.fbx`),
        loadTextureCached(`${base}unity-assets/textures/${modelId}_body.png`, maxAnisotropy).catch(
          () => null,
        ),
        loadTextureCached(`${base}unity-assets/textures/${modelId}_wheel.png`, maxAnisotropy).catch(
          () => null,
        ),
        loadTextureCached(`${base}unity-assets/textures/CarShadow.png`, maxAnisotropy).catch(
          () => null,
        ),
      ]);

      if (disposed) return;

      const clone = proto.clone(true);
      const tailMats: THREE.MeshStandardMaterial[] = [];
      const headMats: THREE.MeshStandardMaterial[] = [];
      const wheelNodes: {
        fl?: THREE.Object3D;
        fr?: THREE.Object3D;
        rl?: THREE.Object3D;
        rr?: THREE.Object3D;
      } = {};

      clone.traverse((child) => {
        const lname = child.name.toLowerCase();
        if (lname.includes('_col') || lname.includes('collider') || lname.includes('carshadow')) {
          child.visible = false;
          return;
        }
        if (!lname.includes('wheelbrake') && lname.includes('wheel')) {
          if (lname.includes('_fl')) wheelNodes.fl = child;
          else if (lname.includes('_fr')) wheelNodes.fr = child;
          else if (lname.includes('_rl')) wheelNodes.rl = child;
          else if (lname.includes('_rr')) wheelNodes.rr = child;
        }

        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = !isSoftwareGl;
          mesh.receiveShadow = true;

          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const mapped = mapUnityCarMaterial(
                m?.name || mesh.name,
                paintedSpec,
                bodyTex,
                wheelTex,
                isSoftwareGl,
                tailMats,
                headMats,
                customPaintHex,
              );
              extraDisposables.push(mapped);
              return mapped;
            });
          } else {
            const mapped = mapUnityCarMaterial(
              mesh.material?.name || mesh.name,
              paintedSpec,
              bodyTex,
              wheelTex,
              isSoftwareGl,
              tailMats,
              headMats,
              customPaintHex,
            );
            extraDisposables.push(mapped);
            mesh.material = mapped;
          }
        }
      });

      const alignGroup = new THREE.Group();
      alignGroup.add(clone);
      alignGroup.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(clone);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);

      if (rawSize.x > rawSize.z * 1.15) {
        clone.rotation.y = Math.PI / 2;
        alignGroup.updateMatrixWorld(true);
      }

      if (wheelNodes.fl && wheelNodes.rl) {
        const flPos = new THREE.Vector3();
        const rlPos = new THREE.Vector3();
        wheelNodes.fl.getWorldPosition(flPos);
        wheelNodes.rl.getWorldPosition(rlPos);
        if (flPos.z > rlPos.z) {
          clone.rotation.y += Math.PI;
          alignGroup.updateMatrixWorld(true);
        }
      }

      const normBox = new THREE.Box3().setFromObject(alignGroup);
      const normSize = new THREE.Vector3();
      const normCenter = new THREE.Vector3();
      normBox.getSize(normSize);
      normBox.getCenter(normCenter);

      const targetLength = modelId === 'Caravan' || modelId === 'Diesel' ? 4.65 : 4.45;
      const scale = targetLength / Math.max(0.01, normSize.z);
      alignGroup.scale.setScalar(scale);
      alignGroup.position.set(
        -normCenter.x * scale,
        -normBox.min.y * scale,
        -normCenter.z * scale,
      );
      alignGroup.updateMatrixWorld(true);

      const scaledSize = normSize.clone().multiplyScalar(scale);

      rig.bodyTiltGroup.clear();
      rig.bodyTiltGroup.add(alignGroup);

      if (shadowPng) {
        const sGeo = new THREE.PlaneGeometry(2.75, 5.2);
        const sMat = new THREE.MeshBasicMaterial({
          map: shadowPng,
          transparent: true,
          opacity: 0.76,
          depthWrite: false,
        });
        extraDisposables.push(sGeo, sMat);
        const sPlane = new THREE.Mesh(sGeo, sMat);
        sPlane.rotation.x = -Math.PI / 2;
        sPlane.position.y = 0.018;
        rig.root.add(sPlane);
      }

      const newWheels: THREE.Object3D[] = [];
      rig.frontLeftSteer.clear();
      rig.frontRightSteer.clear();
      rig.root.add(rig.frontLeftSteer, rig.frontRightSteer);

      fallback.wheels.forEach((w) => {
        if (w.parent === rig.root) rig.root.remove(w);
      });

      if (wheelNodes.fl) {
        attachPivotWheel(wheelNodes.fl, rig.root, rig.frontLeftSteer, newWheels);
      }
      if (wheelNodes.fr) {
        attachPivotWheel(wheelNodes.fr, rig.root, rig.frontRightSteer, newWheels);
      }
      if (wheelNodes.rl) {
        attachPivotWheel(wheelNodes.rl, rig.root, null, newWheels);
      }
      if (wheelNodes.rr) {
        attachPivotWheel(wheelNodes.rr, rig.root, null, newWheels);
      }

      rig.wheels.length = 0;
      newWheels.forEach((w) => rig.wheels.push(w));

      if (tailMats.length > 0) rig.tailLightsMat = tailMats[0];
      if (headMats.length > 0) rig.headLightsMat = headMats[0];

      attachCarUpgradeHardware(
        spec,
        upgradeLevel,
        rig,
        scaledSize,
        maxAnisotropy,
        extraDisposables,
      );
    } catch (err) {
      console.warn(`[UnityAssetLoader] Failed to load FBX model for ${spec.id}:`, err);
    }
  })();

  return rig;
}

export async function loadUnityGarageModel(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): Promise<{ group: THREE.Group; dispose: () => void } | null> {
  try {
    const base = import.meta.env.BASE_URL || '/';
    const [proto, glassTex] = await Promise.all([
      loadFbxCached(`${base}unity-assets/garage/Garage.FBX`),
      loadTextureCached(`${base}unity-assets/garage/Window Glass.png`, maxAnisotropy).catch(() => null),
    ]);

    const disposables: Array<{ dispose: () => void }> = [];
    const floorTex = createGarageFloorTexture(maxAnisotropy);
    const carPadTex = createCarPadTexture(maxAnisotropy);
    const wallTex = createGarageWallTexture(maxAnisotropy);
    disposables.push(floorTex, carPadTex, wallTex);

    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    });
    const carPadMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carPadTex,
      roughness: 0.34,
      metalness: 0.25,
      clearcoat: 0.35,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: wallTex,
      roughness: 0.72,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.78,
    });
    const windowMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      map: glassTex,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.5,
      side: THREE.DoubleSide,
    });
    const lightTubeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffbeb,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    });
    const redToolMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.3,
      metalness: 0.55,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.9,
      metalness: 0.06,
    });
    const barrelBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.38,
      metalness: 0.5,
    });
    const barrelAmberMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.38,
      metalness: 0.5,
    });
    const cardboardMat = new THREE.MeshStandardMaterial({
      color: 0xa68356,
      roughness: 0.88,
      metalness: 0.04,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x785636,
      roughness: 0.84,
      metalness: 0.05,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x33363f,
      roughness: 0.52,
      metalness: 0.14,
    });

    disposables.push(
      floorMat,
      carPadMat,
      wallMat,
      steelMat,
      windowMat,
      lightTubeMat,
      redToolMat,
      tireMat,
      barrelBlueMat,
      barrelAmberMat,
      cardboardMat,
      woodMat,
      leatherMat,
    );

    const garage = proto.clone(true);
    let carFloorObj: THREE.Object3D | null = null;

    garage.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mname = mesh.name.toLowerCase();
        const matName = Array.isArray(mesh.material)
          ? mesh.material.map((m) => m?.name || '').join(' ').toLowerCase()
          : ((mesh.material as THREE.Material)?.name || '').toLowerCase();
        const key = `${mname} ${matName}`;

        // Hide oversized exterior city hull (Box168 / Material #465) and negative-Y sub-boxes
        if (mname === 'box168' || matName.includes('465') || key.includes('outdoor')) {
          mesh.visible = false;
          return;
        }

        mesh.receiveShadow = true;
        mesh.castShadow = !isSoftwareGl;

        if (mname.includes('car_floor') || mname.includes('car floor')) {
          carFloorObj = mesh;
          mesh.material = carPadMat;
          mesh.castShadow = false;
        } else if (mname === 'plane003' || key.includes('floor') || matName.includes('463')) {
          mesh.material = floorMat;
          mesh.castShadow = false;
        } else if (key.includes('glass') || key.includes('window')) {
          mesh.material = windowMat;
        } else if (
          key.includes('flurocent') ||
          key.includes('hanging_light') ||
          key.includes('wall_light') ||
          key.includes('light')
        ) {
          mesh.material = lightTubeMat;
          mesh.castShadow = false;
        } else if (
          key.includes('tool') ||
          key.includes('hydrant') ||
          key.includes('exting') ||
          key.includes('nose_fill') ||
          key.includes('petrol') ||
          key.includes('repair')
        ) {
          mesh.material = redToolMat;
        } else if (key.includes('tire') || key.includes('wreck')) {
          mesh.material = tireMat;
        } else if (key.includes('barrel_a') || key.includes('barrel a')) {
          mesh.material = barrelBlueMat;
        } else if (key.includes('barrel')) {
          mesh.material = barrelAmberMat;
        } else if (key.includes('paper_box') || key.includes('bin')) {
          mesh.material = cardboardMat;
        } else if (key.includes('pallet') || key.includes('table')) {
          mesh.material = woodMat;
        } else if (key.includes('sofa') || key.includes('chair')) {
          mesh.material = leatherMat;
        } else if (
          key.includes('reck') ||
          key.includes('ellectric') ||
          key.includes('electric') ||
          key.includes('generator') ||
          key.includes('gas_event')
        ) {
          mesh.material = steelMat;
        } else {
          mesh.material = wallMat;
        }
      }
    });

    garage.updateMatrixWorld(true);

    // Scale Garage.FBX accurately to human/car scale using Car_Floor (target 6.6m long service pad)
    let scale = 0.145;
    if (carFloorObj) {
      const cfRawBox = new THREE.Box3().setFromObject(carFloorObj);
      const cfRawSize = new THREE.Vector3();
      cfRawBox.getSize(cfRawSize);
      scale = 6.6 / Math.max(1, cfRawSize.x, cfRawSize.z);
    }
    garage.scale.setScalar(scale);
    garage.updateMatrixWorld(true);

    if (carFloorObj) {
      const cfBox = new THREE.Box3().setFromObject(carFloorObj);
      const cfCenter = new THREE.Vector3();
      cfBox.getCenter(cfCenter);
      garage.position.set(-cfCenter.x, -cfBox.max.y, -cfCenter.z);
    } else {
      const scaledBox = new THREE.Box3().setFromObject(garage);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      garage.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
    }

    return {
      group: garage,
      dispose: () => {
        disposables.forEach((d) => d.dispose());
      },
    };
  } catch (err) {
    console.warn('[UnityAssetLoader] Garage FBX load failed:', err);
    return null;
  }
}

export interface BuildingPrefab {
  group: THREE.Group;
  radius: number;
}

export interface CityPrefabBundle {
  buildings: BuildingPrefab[];
  trees: THREE.Group[];
  cones: THREE.Group[];
  barriers: THREE.Group[];
  lamps: THREE.Group[];
  dispose: () => void;
}

function normalizeIndividualMeshGroup(source: THREE.Group, targetHeight: number, maxFootprint = 0): { group: THREE.Group; radius: number } {
  source.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(source);
  const size = new THREE.Vector3();
  box.getSize(size);

  let scale = targetHeight / Math.max(0.1, size.y);
  if (maxFootprint > 0) {
    const horiz = Math.max(size.x, size.z);
    if (horiz * scale > maxFootprint) {
      scale = maxFootprint / Math.max(0.1, horiz);
    }
  }

  source.scale.multiplyScalar(scale);
  source.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(source);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  source.position.x -= scaledCenter.x;
  source.position.z -= scaledCenter.z;
  source.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  wrapper.add(source);
  const radius = Math.hypot(scaledSize.x, scaledSize.z) * 0.5;
  return { group: wrapper, radius };
}

export async function loadUnityCityPrefabs(
  weather: CircuitWeather,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): Promise<CityPrefabBundle> {
  const cyberpunk = weather === 'cyberpunk';
  const night = weather === 'night' || cyberpunk;
  const disposables: Array<{ dispose: () => void }> = [];

  const facadePalettes = cyberpunk
    ? ['#0b1020', '#120c22', '#0a1524', '#160e26', '#0e1320']
    : ['#8c7a6b', '#6d7885', '#9a8470', '#5a6778', '#7d7873'];
  const facadeMats = facadePalettes.map((hex, idx) => {
    const tex = createBuildingFacadeTexture(night, hex, maxAnisotropy, cyberpunk);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: cyberpunk ? 0.42 : 0.72,
      metalness: cyberpunk ? 0.35 : 0.14,
      emissive: cyberpunk
        ? new THREE.Color(idx % 2 === 0 ? 0x22d3ee : 0xec4899)
        : night
          ? new THREE.Color(0x2a2315)
          : new THREE.Color(0x000000),
      emissiveMap: night ? tex : null,
      emissiveIntensity: cyberpunk ? 1.15 : night ? 0.78 : 0,
    });
    disposables.push(tex, mat);
    return mat;
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: cyberpunk ? 0x22d3ee : night ? 0xfcd34d : 0x52718d,
    emissive: cyberpunk ? 0x06b6d4 : night ? 0xf59e0b : 0x000000,
    emissiveIntensity: cyberpunk ? 1.25 : night ? 0.85 : 0,
    roughness: 0.12,
    metalness: 0.72,
    clearcoat: 0.95,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: cyberpunk ? 0x1e293b : 0x52392b,
    roughness: 0.9,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: cyberpunk ? 0x0f3b4c : night ? 0x1a3525 : 0x2e6b3e,
    emissive: cyberpunk ? 0x0e7490 : 0x000000,
    emissiveIntensity: cyberpunk ? 0.32 : 0,
    roughness: 0.8,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: cyberpunk ? 0x22d3ee : 0xf97316,
    emissive: cyberpunk ? 0x0891b2 : night ? 0x7c2d12 : 0x000000,
    emissiveIntensity: cyberpunk ? 0.85 : night ? 0.5 : 0,
    roughness: 0.4,
  });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: cyberpunk ? 0xec4899 : 0xeab308,
    emissive: cyberpunk ? 0xbe185d : 0x000000,
    emissiveIntensity: cyberpunk ? 0.55 : 0,
    roughness: 0.45,
    metalness: 0.32,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: cyberpunk ? 0x1e293b : 0x334155,
    roughness: 0.4,
    metalness: 0.75,
  });
  disposables.push(glassMat, trunkMat, leafMat, coneMat, barrierMat, darkSteelMat);

  const base = import.meta.env.BASE_URL || '/';
  const [mainFbx, bgFbx, treeAFbx, treeBFbx, propsAFbx, propsBFbx] = await Promise.all([
    loadFbxCached(`${base}unity-assets/city/main_building.FBX`).catch(() => null),
    loadFbxCached(`${base}unity-assets/city/background Building.FBX`).catch(() => null),
    loadFbxCached(`${base}unity-assets/city/tree_a.FBX`).catch(() => null),
    loadFbxCached(`${base}unity-assets/city/tree.FBX`).catch(() => null),
    loadFbxCached(`${base}unity-assets/city/props_a.FBX`).catch(() => null),
    loadFbxCached(`${base}unity-assets/city/probs_b.FBX`).catch(() => null),
  ]);

  const buildings: BuildingPrefab[] = [];

  if (mainFbx) {
    const byLetter = new Map<string, THREE.Object3D[]>();
    mainFbx.children.forEach((child) => {
      const m = child.name.match(/^(Building|Glass)[\s_]+([A-Z])$/i);
      if (m) {
        const key = m[2].toUpperCase();
        const arr = byLetter.get(key) || [];
        arr.push(child);
        byLetter.set(key, arr);
      }
    });

    let bIdx = 0;
    for (const [, parts] of byLetter) {
      const grp = new THREE.Group();
      const mat = facadeMats[bIdx % facadeMats.length];
      bIdx++;
      parts.forEach((p) => {
        const clone = p.clone(true);
        clone.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) {
            const mesh = sub as THREE.Mesh;
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = true;
            mesh.material = sub.name.toLowerCase().includes('glass') ? glassMat : mat;
          }
        });
        grp.add(clone);
      });

      // Skip oversized horizontal strip blocks that have huge XZ span vs height
      grp.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(grp);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const maxHoriz = Math.max(rawSize.x, rawSize.z);
      if (rawSize.y < 1 || maxHoriz > rawSize.y * 1.6) continue;

      const targetHeight = 24 + ((bIdx * 7) % 22);
      buildings.push(normalizeIndividualMeshGroup(grp, targetHeight, 21));
    }
  }

  if (bgFbx && buildings.length < 4) {
    bgFbx.children.slice(0, 6).forEach((child, idx) => {
      const grp = new THREE.Group();
      const clone = child.clone(true);
      clone.traverse((sub) => {
        if ((sub as THREE.Mesh).isMesh) {
          const mesh = sub as THREE.Mesh;
          mesh.material = facadeMats[idx % facadeMats.length];
          mesh.receiveShadow = true;
        }
      });
      grp.add(clone);
      buildings.push(normalizeIndividualMeshGroup(grp, 30 + (idx % 3) * 8, 20));
    });
  }

  const trees: THREE.Group[] = [];
  for (const tFbx of [treeAFbx, treeBFbx]) {
    if (!tFbx) continue;
    const c = tFbx.clone(true);
    c.traverse((sub) => {
      if ((sub as THREE.Mesh).isMesh) {
        const mesh = sub as THREE.Mesh;
        const n = mesh.name.toLowerCase();
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        mesh.material = n.includes('trunk') || n.includes('bark') ? trunkMat : leafMat;
      }
    });
    trees.push(normalizeIndividualMeshGroup(c, 6.4, 5.5).group);
  }

  const cones: THREE.Group[] = [];
  const barriers: THREE.Group[] = [];
  const lamps: THREE.Group[] = [];

  if (propsAFbx) {
    propsAFbx.children.forEach((child) => {
      const lname = child.name.toLowerCase();
      if (lname.includes('cone')) {
        const grp = new THREE.Group();
        const c = child.clone(true);
        c.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) (sub as THREE.Mesh).material = coneMat;
        });
        grp.add(c);
        cones.push(normalizeIndividualMeshGroup(grp, 0.95, 1.0).group);
      } else if (lname.includes('road_block') || lname.includes('road block')) {
        const grp = new THREE.Group();
        const c = child.clone(true);
        c.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) (sub as THREE.Mesh).material = barrierMat;
        });
        grp.add(c);
        barriers.push(normalizeIndividualMeshGroup(grp, 1.15, 2.5).group);
      }
    });
  }

  if (propsBFbx) {
    propsBFbx.children.forEach((child) => {
      const lname = child.name.toLowerCase();
      if (lname.includes('barrier')) {
        const grp = new THREE.Group();
        const c = child.clone(true);
        c.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) {
            (sub as THREE.Mesh).material = lname.includes('yellow') ? barrierMat : darkSteelMat;
          }
        });
        grp.add(c);
        barriers.push(normalizeIndividualMeshGroup(grp, 1.15, 2.5).group);
      } else if (lname.includes('street_lamp') || lname.includes('street lamp') || lname.includes('street_light')) {
        const grp = new THREE.Group();
        const c = child.clone(true);
        c.traverse((sub) => {
          if ((sub as THREE.Mesh).isMesh) (sub as THREE.Mesh).material = darkSteelMat;
        });
        grp.add(c);
        lamps.push(normalizeIndividualMeshGroup(grp, 6.8, 3.0).group);
      }
    });
  }

  return {
    buildings,
    trees,
    cones,
    barriers,
    lamps,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export async function applyUnitySkyHdr(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  url: string,
  setAsBackground: boolean,
): Promise<THREE.Texture | null> {
  try {
    const hdr = await loadHdrCached(url);
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(hdr);
    pmrem.dispose();
    scene.environment = envRT.texture;
    if (setAsBackground) {
      scene.background = envRT.texture;
      scene.backgroundIntensity = 0.92;
    }
    return envRT.texture;
  } catch (err) {
    console.warn('[UnityAssetLoader] HDR load failed:', url, err);
    return null;
  }
}
