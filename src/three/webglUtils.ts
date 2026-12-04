import * as THREE from 'three';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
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
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxDpr = qualityLevel === 0 ? 1 : qualityLevel === 1 ? 1.5 : 2;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );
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

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSmokeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
  grad.addColorStop(0.5, 'rgba(203, 213, 225, 0.32)');
  grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarbonFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Asphalt gradient base
  const roadGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  roadGrad.addColorStop(0, '#1e2329');
  roadGrad.addColorStop(0.16, '#272d35');
  roadGrad.addColorStop(0.5, '#2b313a');
  roadGrad.addColorStop(0.84, '#272d35');
  roadGrad.addColorStop(1, '#1e2329');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle tire-wear tracks in each lane
  ctx.fillStyle = 'rgba(12, 15, 20, 0.28)';
  ctx.fillRect(190, 0, 75, 1024);
  ctx.fillRect(320, 0, 75, 1024);
  ctx.fillRect(630, 0, 75, 1024);
  ctx.fillRect(760, 0, 75, 1024);

  // Fine asphalt stone aggregate grain
  for (let i = 0; i < 24000; i++) {
    const x = (i * 157 + ((i * 13) % 97)) % 1024;
    const y = (i * 293 + ((i * 29) % 131)) % 1024;
    const v = 26 + ((i * 37) % 34);
    ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Shoulder crisp white edge lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(34, 0, 16, 1024);
  ctx.fillRect(974, 0, 16, 1024);

  // Center double amber line with subtle wear
  ctx.fillStyle = '#eab308';
  ctx.fillRect(496, 0, 10, 1024);
  ctx.fillRect(518, 0, 10, 1024);

  // Outer lane dashed markings
  ctx.fillStyle = 'rgba(241, 245, 249, 0.8)';
  for (let y = 24; y < 1024; y += 170) {
    ctx.fillRect(262, y, 10, 82);
    ctx.fillRect(752, y, 10, 82);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    const v = 90 + ((i * 41) % 85);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      const dark = ((x / size + y / size) & 1) === 0;
      ctx.fillStyle = dark ? '#111827' : '#f8fafc';
      ctx.fillRect(x, y, size, size);
    }
  }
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
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, 512, 1024);

  // Vertical concrete / metal pilasters + stone grain
  for (let i = 0; i < 5000; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, y, 3, 3);
  }

  const cols = 8;
  const rows = 20;
  const padX = 24;
  const padY = 28;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (1024 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, padY + r * cellH - 4, 512, 4);
    for (let c = 0; c < cols; c++) {
      const x = padX + c * cellW + 5;
      const y = padY + r * cellH + 6;
      const w = cellW - 10;
      const h = cellH - 12;
      const hash = (r * 31 + c * 17 + r * c) % 13;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      if (nightMode) {
        ctx.fillStyle =
          hash < 4 ? '#fde68a' : hash === 5 ? '#bfdbfe' : hash === 6 ? '#fb923c' : '#0f172a';
      } else {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, hash % 3 === 0 ? '#7c93aa' : '#53677d');
        g.addColorStop(1, '#263445');
        ctx.fillStyle = g;
      }
      ctx.fillRect(x, y, w, h);

      // Top window frame highlight
      if (!nightMode) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGarageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Epoxy workshop floor concrete
  const grad = ctx.createRadialGradient(512, 512, 40, 512, 512, 700);
  grad.addColorStop(0, '#2c3543');
  grad.addColorStop(0.55, '#212936');
  grad.addColorStop(1, '#171d26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 16000; i++) {
    const x = (i * 113) % 1024;
    const y = (i * 227) % 1024;
    const v = 32 + ((i * 19) % 30);
    ctx.fillStyle = `rgba(${v}, ${v + 6}, ${v + 14}, 0.32)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Polished concrete expansion joints
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 1024; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Subtle bay safety stripe border
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, 952, 952);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCarPadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181e27';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle metallic diamond-plate sheen
  for (let y = 0; y < 1024; y += 16) {
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x + 2, y + 2, 10, 4);
    }
  }

  // Pit bay perimeter lines (amber & white)
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 984);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 428, 940);

  // Center alignment chevrons
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 120);
  ctx.lineTo(256, 904);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGarageWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Painted concrete bay wall with lower dado and red-orange accent stripe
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
