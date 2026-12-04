import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();

export async function parse3DModelBuffer(
  buffer: ArrayBuffer,
  format: 'glb' | 'gltf' | 'fbx',
): Promise<THREE.Group> {
  if (format === 'fbx') {
    return fbxLoader.parse(buffer, '');
  }

  return new Promise<THREE.Group>((resolve, reject) => {
    gltfLoader.parse(
      buffer,
      '',
      (gltf) => {
        resolve(gltf.scene);
      },
      (err) => reject(err),
    );
  });
}

export async function load3DModelFromUrl(
  url: string,
  format: 'glb' | 'gltf' | 'fbx',
): Promise<THREE.Group> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch model (${res.status})`);
  }
  const buffer = await res.arrayBuffer();
  return parse3DModelBuffer(buffer, format);
}

export function detectModelFormat(filenameOrUrl: string): 'glb' | 'gltf' | 'fbx' | null {
  const clean = filenameOrUrl.split('?')[0].toLowerCase().trim();
  if (clean.endsWith('.glb')) return 'glb';
  if (clean.endsWith('.gltf')) return 'gltf';
  if (clean.endsWith('.fbx')) return 'fbx';
  return null;
}

export function verifySceneHasMeshes(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) found = true;
  });
  return found;
}
