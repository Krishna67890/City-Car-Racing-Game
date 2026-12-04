import * as THREE from 'three';
import { CarSpec } from '../data/carCatalog';
import { createRadialShadowTexture } from './webglUtils';

export interface CarRig {
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: THREE.Object3D[];
  tailLightsMat: THREE.MeshStandardMaterial;
  headLightsMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  dispose: () => void;
}

interface BodyDimensions {
  length: number;
  width: number;
  chassisHeight: number;
  cabinHeight: number;
  hoodSlope: number;
  cabinOffsetZ: number;
  wheelRadius: number;
  wheelWidth: number;
  wheelBaseHalf: number;
  trackHalf: number;
}

function getDimensions(style: CarSpec['bodyStyle']): BodyDimensions {
  switch (style) {
    case 'hypercar':
      return {
        length: 4.55,
        width: 2.04,
        chassisHeight: 0.48,
        cabinHeight: 0.42,
        hoodSlope: 0.16,
        cabinOffsetZ: 0.15,
        wheelRadius: 0.36,
        wheelWidth: 0.28,
        wheelBaseHalf: 1.42,
        trackHalf: 0.94,
      };
    case 'supercar':
      return {
        length: 4.4,
        width: 1.98,
        chassisHeight: 0.48,
        cabinHeight: 0.43,
        hoodSlope: 0.14,
        cabinOffsetZ: 0.12,
        wheelRadius: 0.35,
        wheelWidth: 0.27,
        wheelBaseHalf: 1.38,
        trackHalf: 0.91,
      };
    case 'muscle':
      return {
        length: 4.65,
        width: 1.96,
        chassisHeight: 0.56,
        cabinHeight: 0.48,
        hoodSlope: 0.05,
        cabinOffsetZ: 0.25,
        wheelRadius: 0.37,
        wheelWidth: 0.28,
        wheelBaseHalf: 1.44,
        trackHalf: 0.91,
      };
    case 'hatchback':
      return {
        length: 3.95,
        width: 1.82,
        chassisHeight: 0.56,
        cabinHeight: 0.54,
        hoodSlope: 0.08,
        cabinOffsetZ: 0.24,
        wheelRadius: 0.33,
        wheelWidth: 0.23,
        wheelBaseHalf: 1.24,
        trackHalf: 0.84,
      };
    case 'tourer':
      return {
        length: 4.7,
        width: 2.02,
        chassisHeight: 0.72,
        cabinHeight: 0.62,
        hoodSlope: 0.04,
        cabinOffsetZ: 0.36,
        wheelRadius: 0.4,
        wheelWidth: 0.27,
        wheelBaseHalf: 1.46,
        trackHalf: 0.94,
      };
    case 'gt':
    case 'interceptor':
    case 'coupe':
    default:
      return {
        length: 4.45,
        width: 1.92,
        chassisHeight: 0.52,
        cabinHeight: 0.46,
        hoodSlope: 0.1,
        cabinOffsetZ: 0.18,
        wheelRadius: 0.35,
        wheelWidth: 0.25,
        wheelBaseHalf: 1.36,
        trackHalf: 0.89,
      };
  }
}

function createExtrudedHull(dim: BodyDimensions): THREE.ExtrudeGeometry {
  const hl = dim.length * 0.5;
  const ch = dim.chassisHeight;
  const shape = new THREE.Shape();

  // Side silhouette in X (front = -X, rear = +X), extruded along Z then rotated
  shape.moveTo(-hl, 0.04);
  shape.lineTo(-hl + 0.12, ch - dim.hoodSlope);
  shape.lineTo(-hl * 0.36, ch + 0.02);
  shape.lineTo(hl * 0.56, ch + 0.06);
  shape.lineTo(hl - 0.06, ch - 0.03);
  shape.lineTo(hl, 0.14);
  shape.lineTo(hl - 0.1, 0);
  shape.lineTo(-hl + 0.1, 0);
  shape.closePath();

  const extrudeWidth = dim.width - 0.16;
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });

  // Center along Z, then rotate so forward is -Z
  geo.translate(0, 0, -extrudeWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCabinGeometry(dim: BodyDimensions): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const frontX = -dim.length * 0.24 + dim.cabinOffsetZ;
  const rearX = dim.length * 0.34 + dim.cabinOffsetZ;
  const roofFrontX = frontX + 0.48;
  const roofRearX = rearX - 0.38;
  const h = dim.cabinHeight;

  shape.moveTo(frontX, 0);
  shape.lineTo(roofFrontX, h);
  shape.lineTo(roofRearX, h);
  shape.lineTo(rearX, 0.02);
  shape.closePath();

  const cabinWidth = dim.width * 0.72;
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: cabinWidth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -cabinWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildProceduralCar(
  spec: CarSpec,
  sharedShadowTex?: THREE.Texture,
  isSoftwareGl = false,
): CarRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const dim = getDimensions(spec.bodyStyle);
  const root = new THREE.Group();
  root.name = `Car_${spec.id}`;

  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  // Ground contact shadow (prevents floating look)
  const ownShadowTex = sharedShadowTex ? null : track(createRadialShadowTexture());
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: sharedShadowTex || ownShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const shadowGeo = track(new THREE.PlaneGeometry(dim.width * 1.45, dim.length * 1.18));
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // Materials with clear roughness/metalness contrast
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.primaryColor),
      metalness: 0.58,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentColor),
      metalness: 0.25,
      roughness: 0.72,
    }),
  );

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1622,
      metalness: 0.15,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.86 : 0.82,
    }),
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16191d,
      metalness: 0.05,
      roughness: 0.9,
    }),
  );

  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.rimColor),
      metalness: 0.92,
      roughness: 0.18,
    }),
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.12,
    }),
  );

  const headLightsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfef08a,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );

  const tailLightsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );

  const groundClearance = dim.wheelRadius * 0.55;

  // Main body hull
  const hullGeo = track(createExtrudedHull(dim));
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.position.y = groundClearance;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyTiltGroup.add(hullMesh);

  // Tinted cabin greenhouse
  const cabinGeo = track(createCabinGeometry(dim));
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.y = groundClearance + dim.chassisHeight - 0.02;
  cabinMesh.castShadow = true;
  bodyTiltGroup.add(cabinMesh);

  // Roof cap on cabin
  const roofGeo = track(
    new THREE.BoxGeometry(dim.width * 0.68, 0.05, dim.length * 0.28),
  );
  const roofMesh = new THREE.Mesh(roofGeo, paintMat);
  roofMesh.position.set(
    0,
    groundClearance + dim.chassisHeight + dim.cabinHeight - 0.01,
    dim.cabinOffsetZ + 0.05,
  );
  roofMesh.castShadow = true;
  bodyTiltGroup.add(roofMesh);

  // Underbody skirt and diffuser
  const splitterGeo = track(
    new THREE.BoxGeometry(dim.width * 0.94, 0.09, dim.length * 0.98),
  );
  const splitter = new THREE.Mesh(splitterGeo, trimMat);
  splitter.position.set(0, groundClearance + 0.02, 0);
  splitter.castShadow = true;
  bodyTiltGroup.add(splitter);

  // Front grille
  const grilleGeo = track(new THREE.BoxGeometry(dim.width * 0.56, 0.16, 0.08));
  const grille = new THREE.Mesh(grilleGeo, trimMat);
  grille.position.set(0, groundClearance + 0.18, -dim.length * 0.5 - 0.02);
  bodyTiltGroup.add(grille);

  // Hood scoop for sport/muscle trims
  if (spec.bodyStyle === 'muscle' || spec.bodyStyle === 'hypercar' || spec.bodyStyle === 'coupe') {
    const scoopGeo = track(new THREE.BoxGeometry(0.46, 0.07, 0.72));
    const scoop = new THREE.Mesh(scoopGeo, trimMat);
    scoop.position.set(0, groundClearance + dim.chassisHeight + 0.02, -dim.length * 0.23);
    bodyTiltGroup.add(scoop);
  }

  // Headlights
  const hlGeo = track(new THREE.BoxGeometry(0.32, 0.11, 0.07));
  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(hlGeo, headLightsMat);
    hl.position.set(
      side * (dim.width * 0.34),
      groundClearance + dim.chassisHeight * 0.58,
      -dim.length * 0.5 - 0.01,
    );
    bodyTiltGroup.add(hl);
  });

  // Taillights
  const tlGeo = track(new THREE.BoxGeometry(0.38, 0.11, 0.07));
  [-1, 1].forEach((side) => {
    const tl = new THREE.Mesh(tlGeo, tailLightsMat);
    tl.position.set(
      side * (dim.width * 0.32),
      groundClearance + dim.chassisHeight * 0.65,
      dim.length * 0.5 + 0.01,
    );
    bodyTiltGroup.add(tl);
  });

  // Dual exhaust pipes
  const exhaustGeo = track(new THREE.CylinderGeometry(0.05, 0.055, 0.18, 12));
  exhaustGeo.rotateX(Math.PI / 2);
  [-0.36, 0.36].forEach((offsetX) => {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(offsetX, groundClearance + 0.07, dim.length * 0.5 + 0.02);
    bodyTiltGroup.add(pipe);
  });

  // Side mirrors
  const mirrorGeo = track(new THREE.BoxGeometry(0.16, 0.09, 0.12));
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(
      side * (dim.width * 0.49),
      groundClearance + dim.chassisHeight + 0.08,
      -dim.length * 0.12 + dim.cabinOffsetZ,
    );
    bodyTiltGroup.add(mirror);
  });

  // Rear spoiler
  if (spec.spoilerStyle === 'wing') {
    const pylonGeo = track(new THREE.BoxGeometry(0.05, 0.22, 0.16));
    [-0.48, 0.48].forEach((px) => {
      const pylon = new THREE.Mesh(pylonGeo, trimMat);
      pylon.position.set(px, groundClearance + dim.chassisHeight + 0.12, dim.length * 0.42);
      bodyTiltGroup.add(pylon);
    });
    const wingGeo = track(new THREE.BoxGeometry(dim.width * 0.92, 0.05, 0.26));
    const wing = new THREE.Mesh(wingGeo, trimMat);
    wing.position.set(0, groundClearance + dim.chassisHeight + 0.24, dim.length * 0.44);
    wing.castShadow = true;
    bodyTiltGroup.add(wing);
  } else if (spec.spoilerStyle === 'lip') {
    const lipGeo = track(new THREE.BoxGeometry(dim.width * 0.84, 0.07, 0.14));
    const lip = new THREE.Mesh(lipGeo, trimMat);
    lip.position.set(0, groundClearance + dim.chassisHeight + 0.05, dim.length * 0.45);
    bodyTiltGroup.add(lip);
  }

  // Wheels and spokes
  const tireGeo = track(
    new THREE.CylinderGeometry(dim.wheelRadius, dim.wheelRadius, dim.wheelWidth, 24),
  );
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = track(
    new THREE.CylinderGeometry(
      dim.wheelRadius * 0.64,
      dim.wheelRadius * 0.64,
      dim.wheelWidth + 0.02,
      16,
    ),
  );
  rimGeo.rotateZ(Math.PI / 2);

  const spokeGeo = track(new THREE.BoxGeometry(dim.wheelWidth + 0.03, dim.wheelRadius * 1.1, 0.06));

  const createWheel = (): THREE.Group => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    w.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    w.add(rim);
    const spokeA = new THREE.Mesh(spokeGeo, trimMat);
    const spokeB = new THREE.Mesh(spokeGeo, trimMat);
    spokeB.rotation.x = Math.PI / 2;
    w.add(spokeA, spokeB);
    return w;
  };

  const wheels: THREE.Object3D[] = [];
  const frontLeftSteer = new THREE.Group();
  frontLeftSteer.position.set(-dim.trackHalf, dim.wheelRadius, -dim.wheelBaseHalf);
  const flWheel = createWheel();
  frontLeftSteer.add(flWheel);
  root.add(frontLeftSteer);
  wheels.push(flWheel);

  const frontRightSteer = new THREE.Group();
  frontRightSteer.position.set(dim.trackHalf, dim.wheelRadius, -dim.wheelBaseHalf);
  const frWheel = createWheel();
  frontRightSteer.add(frWheel);
  root.add(frontRightSteer);
  wheels.push(frWheel);

  const rlWheel = createWheel();
  rlWheel.position.set(-dim.trackHalf, dim.wheelRadius, dim.wheelBaseHalf);
  root.add(rlWheel);
  wheels.push(rlWheel);

  const rrWheel = createWheel();
  rrWheel.position.set(dim.trackHalf, dim.wheelRadius, dim.wheelBaseHalf);
  root.add(rrWheel);
  wheels.push(rrWheel);

  return {
    root,
    bodyTiltGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels,
    tailLightsMat,
    headLightsMat,
    nitroFlames: [],
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
