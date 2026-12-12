import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CarSpec } from '../data/carCatalog';
import { CarRig } from '../three/carBuilder';
import {
  applyUnitySkyHdr,
  createUnityCarRig,
  loadUnityGarageModel,
} from '../three/unityAssetLoader';
import {
  createGarageFloorTexture,
  createRadialShadowTexture,
  createRenderer,
  detectSoftwareWebGL,
  scheduleSoftwareFrame,
} from '../three/webglUtils';

interface GarageCanvasProps {
  car: CarSpec;
  upgradeLevel?: number;
  customPaintHex?: string;
  qualityLevel: number;
}

export const GarageCanvas: React.FC<GarageCanvasProps> = ({
  car,
  upgradeLevel = 0,
  customPaintHex,
  qualityLevel,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const carRigRef = useRef<CarRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const shadowTexRef = useRef<THREE.Texture | null>(null);
  const isSwRef = useRef<boolean>(false);
  const maxAnisoRef = useRef<number>(4);

  const dragStateRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetYaw: 0.62,
    currentYaw: 0.62,
    targetPitch: 0.28,
    currentPitch: 0.28,
    targetZoom: 1,
    currentZoom: 1,
    idleTime: 0,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSwRef.current = isSoftwareGl;
    const renderer = createRenderer(container, isSoftwareGl, qualityLevel);
    renderer.toneMappingExposure = 1.24;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    maxAnisoRef.current = maxAniso;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x111a26);
    scene.fog = new THREE.FogExp2(0x111a26, 0.008);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex: THREE.Texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const w0 = container.clientWidth || window.innerWidth;
    const h0 = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, w0 / h0, 0.1, 180);

    // Rich Workshop Showroom Lighting
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x263140, 1.15);
    scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff7e6, 95, 32, Math.PI / 4, 0.45, 1.3);
    keySpot.position.set(3.8, 7.6, 4.8);
    keySpot.target.position.set(0, 0.6, 0);
    keySpot.castShadow = !isSoftwareGl && qualityLevel >= 1;
    keySpot.shadow.mapSize.set(1024, 1024);
    keySpot.shadow.bias = -0.0004;
    scene.add(keySpot, keySpot.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-7.5, 4.2, -6.5);
    scene.add(rimLight);

    const warmFrontFill = new THREE.DirectionalLight(0xffedd5, 1.35);
    warmFrontFill.position.set(6, 3.8, 6);
    scene.add(warmFrontFill);

    const overheadBayA = new THREE.PointLight(0xfffbeb, 28, 28, 1.4);
    overheadBayA.position.set(0, 5.4, 0);
    scene.add(overheadBayA);

    const overheadBayB = new THREE.PointLight(0xfef3c7, 22, 30, 1.4);
    overheadBayB.position.set(-5.5, 5.2, -4.5);
    scene.add(overheadBayB);

    const overheadBayC = new THREE.PointLight(0xe0f2fe, 22, 30, 1.4);
    overheadBayC.position.set(5.5, 5.2, 4.5);
    scene.add(overheadBayC);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxA = new THREE.RectAreaLight(0xfffbeb, 7.5, 6.2, 2.0);
      softboxA.position.set(0, 5.3, 0.2);
      softboxA.lookAt(0, 0.5, 0);
      scene.add(softboxA);
    }

    // Fallback floor (hidden automatically once real Garage.FBX loads)
    const floorTex = createGarageFloorTexture(maxAniso);
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.3,
      metalness: 0.2,
    });
    const fallbackFloor = new THREE.Mesh(floorGeo, floorMat);
    fallbackFloor.rotation.x = -Math.PI / 2;
    fallbackFloor.position.y = -0.04;
    fallbackFloor.receiveShadow = true;
    scene.add(fallbackFloor);

    // Subtle orange turntable showroom ring
    const ringGeo = new THREE.RingGeometry(3.25, 3.36, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.014;
    scene.add(ring);

    const shadowTex = createRadialShadowTexture();
    shadowTexRef.current = shadowTex;

    const initialRig = createUnityCarRig(
      car,
      shadowTex,
      isSoftwareGl,
      maxAniso,
      upgradeLevel,
      customPaintHex,
    );
    initialRig.root.position.y = 0.02;
    scene.add(initialRig.root);
    carRigRef.current = initialRig;

    let disposed = false;
    let unityGarageBundle: { group: THREE.Group; dispose: () => void } | null = null;
    let hdrEnvTex: THREE.Texture | null = null;

    void loadUnityGarageModel(maxAniso, isSoftwareGl).then((bundle) => {
      if (disposed || !bundle) {
        bundle?.dispose();
        return;
      }
      unityGarageBundle = bundle;
      fallbackFloor.visible = false;
      scene.add(bundle.group);
    });

    const base = import.meta.env.BASE_URL || '/';
    void applyUnitySkyHdr(
      scene,
      renderer,
      `${base}unity-assets/garage/cubemap_garage.hdr`,
      false,
    ).then((t) => {
      if (disposed) {
        t?.dispose();
        return;
      }
      if (t) hdrEnvTex = t;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragStateRef.current.dragging = true;
      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.lastY = e.clientY;
      dragStateRef.current.idleTime = 0;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.lastX;
      const dy = e.clientY - dragStateRef.current.lastY;
      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.lastY = e.clientY;
      dragStateRef.current.targetYaw += dx * 0.01;
      dragStateRef.current.targetPitch = THREE.MathUtils.clamp(
        dragStateRef.current.targetPitch + dy * 0.005,
        0.12,
        0.62,
      );
      dragStateRef.current.idleTime = 0;
    };
    const onPointerUp = () => {
      dragStateRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dragStateRef.current.targetZoom = THREE.MathUtils.clamp(
        dragStateRef.current.targetZoom + e.deltaY * 0.0008,
        0.72,
        1.35,
      );
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    dom.addEventListener('webglcontextlost', onContextLost);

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

    const clock = new THREE.Clock();
    let frameId = 0;
    let timerId = 0;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const ds = dragStateRef.current;

      if (!ds.dragging) {
        ds.idleTime += dt;
        if (ds.idleTime > 0.7) {
          ds.targetYaw += dt * 0.24;
        }
      }

      ds.currentYaw = THREE.MathUtils.damp(ds.currentYaw, ds.targetYaw, 8, dt);
      ds.currentPitch = THREE.MathUtils.damp(ds.currentPitch, ds.targetPitch, 8, dt);
      ds.currentZoom = THREE.MathUtils.damp(ds.currentZoom, ds.targetZoom, 8, dt);

      if (carRigRef.current) {
        carRigRef.current.root.rotation.y = ds.currentYaw;
        carRigRef.current.wheels.forEach((w) => {
          w.rotation.x += dt * 0.5;
        });
      }

      // Frame cleanly on both portrait mobile and wide desktop monitors
      const portraitBoost = camera.aspect < 0.9 ? 1.28 : camera.aspect < 1.25 ? 1.12 : 1.0;
      const radius = 6.2 * ds.currentZoom * portraitBoost;
      camera.position.set(
        0,
        0.78 + Math.sin(ds.currentPitch) * radius,
        Math.cos(ds.currentPitch) * radius,
      );
      camera.lookAt(0, camera.aspect < 0.9 ? 0.35 : 0.65, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareFrame(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      resizeObserver?.disconnect();
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      carRigRef.current?.dispose();
      if (unityGarageBundle) {
        scene.remove(unityGarageBundle.group);
        unityGarageBundle.dispose();
      }
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      hdrEnvTex?.dispose();
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, [qualityLevel]);

  useEffect(() => {
    const scene = sceneRef.current;
    const shadowTex = shadowTexRef.current;
    if (!scene || !shadowTex) return;

    if (carRigRef.current) {
      scene.remove(carRigRef.current.root);
      carRigRef.current.dispose();
    }
    const nextRig = createUnityCarRig(
      car,
      shadowTex,
      isSwRef.current,
      maxAnisoRef.current,
      upgradeLevel,
      customPaintHex,
    );
    nextRig.root.position.y = 0.02;
    nextRig.root.rotation.y = dragStateRef.current.currentYaw;
    scene.add(nextRig.root);
    carRigRef.current = nextRig;
  }, [car, upgradeLevel, customPaintHex]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing"
    />
  );
};
