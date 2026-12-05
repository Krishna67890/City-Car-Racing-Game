import * as THREE from 'three';

let cachedSoftwareWebGl: boolean | null = null;
const canvasCache = new Map<string, HTMLCanvasElement>();

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareWebGl !== null) return cachedSoftwareWebGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareWebGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareWebGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareWebGl;
  } catch {
    cachedSoftwareWebGl = false;
    return false;
  }
}

export function createRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean,
  qualityLevel: number,
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && qualityLevel >= 1,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxDpr = qualityLevel === 0 ? 1 : qualityLevel === 1 ? 1.5 : 2;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
  const w = Math.max(1, container.clientWidth || window.innerWidth);
  const h = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(w, h);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.shadowMap.enabled = !isSoftwareGl && qualityLevel >= 1;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}

export function scheduleSoftwareFrame(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    registerTimer(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (state === gl.UNSIGNALED) {
      registerTimer(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      registerTimer(window.setTimeout(cb, 80));
    }
  };
  registerTimer(window.setTimeout(poll, 5));
}

function getCachedCanvas(key: string, builder: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = canvasCache.get(key);
  if (!c) {
    c = builder();
    canvasCache.set(key, c);
  }
  return c;
}

function applyPixelGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  intensity: number,
  blueTint = 0,
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const delta = (((seed >>> 24) & 0xff) / 255 - 0.5) * intensity;
    data[i] = Math.max(0, Math.min(255, data[i] + delta));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + delta));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + delta + blueTint));
  }
  ctx.putImageData(img, 0, 0);
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = getCachedCanvas('radial_shadow', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return c;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokeTexture(): THREE.CanvasTexture {
  const canvas = getCachedCanvas('smoke_tex', () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
    grad.addColorStop(0.5, 'rgba(203, 213, 225, 0.32)');
    grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return c;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarbonFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('carbon_fiber', () => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const diag = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = diag ? '#252a33' : '#101318';
        ctx.fillRect(x, y, 7, 7);
        ctx.fillStyle = diag ? '#333945' : '#181c23';
        ctx.fillRect(x + 1, y + 1, 3, 5);
      }
    }
    return c;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadTexture(
  maxAnisotropy: number,
  cyberpunkMode = false,
): THREE.CanvasTexture {
  const canvas = getCachedCanvas(cyberpunkMode ? 'road_cyberpunk' : 'road_std', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    const roadGrad = ctx.createLinearGradient(0, 0, 512, 0);
    if (cyberpunkMode) {
      roadGrad.addColorStop(0, '#0a0f1c');
      roadGrad.addColorStop(0.16, '#12182a');
      roadGrad.addColorStop(0.5, '#161c30');
      roadGrad.addColorStop(0.84, '#12182a');
      roadGrad.addColorStop(1, '#0a0f1c');
    } else {
      roadGrad.addColorStop(0, '#1e2329');
      roadGrad.addColorStop(0.16, '#272d35');
      roadGrad.addColorStop(0.5, '#2b313a');
      roadGrad.addColorStop(0.84, '#272d35');
      roadGrad.addColorStop(1, '#1e2329');
    }
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, 0, 512, 512);

    applyPixelGrain(ctx, 512, 512, cyberpunkMode ? 12 : 18, cyberpunkMode ? 4 : 2);

    // Tire-wear tracks in each lane
    ctx.fillStyle = cyberpunkMode ? 'rgba(6, 10, 22, 0.42)' : 'rgba(12, 15, 20, 0.28)';
    ctx.fillRect(95, 0, 38, 512);
    ctx.fillRect(160, 0, 38, 512);
    ctx.fillRect(315, 0, 38, 512);
    ctx.fillRect(380, 0, 38, 512);

    if (cyberpunkMode) {
      // Electric cyan shoulders + neon magenta center lines
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(16, 0, 9, 512);
      ctx.fillRect(487, 0, 9, 512);

      ctx.fillStyle = '#ec4899';
      ctx.fillRect(248, 0, 5, 512);
      ctx.fillRect(259, 0, 5, 512);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
      for (let y = 12; y < 512; y += 85) {
        ctx.fillRect(131, y, 5, 42);
        ctx.fillRect(376, y, 5, 42);
      }
    } else {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(17, 0, 8, 512);
      ctx.fillRect(487, 0, 8, 512);

      ctx.fillStyle = '#eab308';
      ctx.fillRect(248, 0, 5, 512);
      ctx.fillRect(259, 0, 5, 512);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
      for (let y = 12; y < 512; y += 85) {
        ctx.fillRect(131, y, 5, 41);
        ctx.fillRect(376, y, 5, 41);
      }
    }
    return c;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('road_bump', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    applyPixelGrain(ctx, 256, 256, 48);
    return c;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('checker_tex', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const size = 16;
    for (let y = 0; y < 64; y += size) {
      for (let x = 0; x < 256; x += size) {
        const dark = ((x / size + y / size) & 1) === 0;
        ctx.fillStyle = dark ? '#111827' : '#f8fafc';
        ctx.fillRect(x, y, size, size);
      }
    }
    return c;
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFacadeTexture(
  nightMode: boolean,
  tintHex: string,
  maxAnisotropy: number,
  cyberpunkMode = false,
): THREE.CanvasTexture {
  const cacheKey = `bldg_${cyberpunkMode ? 'cp' : nightMode ? 'n' : 'd'}_${tintHex}`;
  const canvas = getCachedCanvas(cacheKey, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = cyberpunkMode ? '#090d1a' : tintHex;
    ctx.fillRect(0, 0, 256, 512);
    applyPixelGrain(ctx, 256, 512, 10);

    const cols = 8;
    const rows = 20;
    const padX = 12;
    const padY = 14;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (512 - padY * 2) / rows;

    if (cyberpunkMode) {
      // Vertical neon architectural trims & holographic light bands
      const edgeAccent = tintHex.includes('120') ? '#ec4899' : '#22d3ee';
      ctx.fillStyle = edgeAccent;
      ctx.fillRect(3, 10, 4, 492);
      ctx.fillRect(249, 10, 4, 492);

      // Rooftop signage header stripe
      ctx.fillStyle = tintHex.includes('160') ? '#a855f7' : '#22d3ee';
      ctx.fillRect(14, 10, 228, 10);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(14, 240, 228, 5);
    }

    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, padY + r * cellH - 2, 256, 2);
      for (let col = 0; col < cols; col++) {
        const x = padX + col * cellW + 2.5;
        const y = padY + r * cellH + 3;
        const w = cellW - 5;
        const h = cellH - 6;
        const hash = (r * 31 + col * 17 + r * col) % 13;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

        if (cyberpunkMode) {
          ctx.fillStyle =
            hash < 3
              ? '#22d3ee'
              : hash === 4 || hash === 5
                ? '#f43f8e'
                : hash === 6
                  ? '#a855f7'
                  : hash === 7
                    ? '#fde047'
                    : '#0b1020';
        } else if (nightMode) {
          ctx.fillStyle =
            hash < 4 ? '#fde68a' : hash === 5 ? '#bfdbfe' : hash === 6 ? '#fb923c' : '#0f172a';
        } else {
          const g = ctx.createLinearGradient(x, y, x, y + h);
          g.addColorStop(0, hash % 3 === 0 ? '#7c93aa' : '#53677d');
          g.addColorStop(1, '#263445');
          ctx.fillStyle = g;
        }
        ctx.fillRect(x, y, w, h);

        if (!nightMode && !cyberpunkMode) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(x + 1, y + 1, w - 2, 2);
        }
      }
    }
    return c;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGarageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('garage_floor', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 350);
    grad.addColorStop(0, '#2c3543');
    grad.addColorStop(0.55, '#212936');
    grad.addColorStop(1, '#171d26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    applyPixelGrain(ctx, 512, 512, 14, 3);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 476, 476);
    return c;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCarPadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('car_pad', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#181e27';
    ctx.fillRect(0, 0, 512, 1024);

    for (let y = 0; y < 1024; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x + 2, y + 2, 10, 4);
      }
    }

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 472, 984);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, 428, 940);

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(256, 120);
    ctx.lineTo(256, 904);
    ctx.stroke();
    return c;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGarageWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = getCachedCanvas('garage_wall', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#556274';
    ctx.fillRect(0, 0, 512, 330);
    ctx.fillStyle = '#252d39';
    ctx.fillRect(0, 330, 512, 182);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 322, 512, 12);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 322; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    return c;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
