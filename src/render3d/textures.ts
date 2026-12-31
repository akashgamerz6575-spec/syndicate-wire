import * as THREE from 'three';

export interface RoadPbrMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface FacadePbrMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  road: RoadPbrMaps;
  sidewalkMap: THREE.CanvasTexture;
  facades: {
    DOCKS: FacadePbrMaps;
    NEON_STRIP: FacadePbrMaps;
    FINANCIAL_CORE: FacadePbrMaps;
    PRECINCT: FacadePbrMaps;
  };
  contactAoMap: THREE.CanvasTexture;
  smokeMap: THREE.CanvasTexture;
  lampPoolMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for procedural textures');
  return [c, ctx];
}

function createRoadMaps(maxAniso: number): RoadPbrMaps {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);

  // Sun-warmed charcoal asphalt
  aCtx.fillStyle = '#3a414d';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 9500; i++) {
    const x = Math.floor(hash2(i, 1) * size);
    const y = Math.floor(hash2(i, 2) * size);
    const v = hash2(i, 3);
    const shade = Math.floor(48 + v * 26);
    aCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
    aCtx.fillRect(x, y, 2, 2);

    const b = Math.floor(110 + v * 38);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle darker tire-worn driving lanes
  for (let s = 0; s < 12; s++) {
    const sx = hash2(s, 17) * size;
    const sy = hash2(s, 29) * size;
    const len = 90 + hash2(s, 41) * 140;
    const wid = 18 + hash2(s, 53) * 24;
    aCtx.fillStyle = 'rgba(28, 33, 40, 0.24)';
    aCtx.fillRect(sx, sy, wid, len);
  }

  const configure = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 11);
    tex.anisotropy = maxAniso;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: configure(albedoC, true),
    roughnessMap: configure(roughC, false),
    bumpMap: configure(bumpC, false),
  };
}

function createSidewalkMap(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#b4aba0'; // Warm sunlit concrete sidewalk
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#91877b';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFacadeMaps(
  style: 'DOCKS' | 'NEON_STRIP' | 'FINANCIAL_CORE' | 'PRECINCT',
  maxAniso: number,
): FacadePbrMaps {
  const w = 256;
  const h = 256;
  const [aC, aCtx] = makeCanvas(w, h);
  const [rC, rCtx] = makeCanvas(w, h);
  const [eC, eCtx] = makeCanvas(w, h);

  // Colorful architectural materials per district (NO neon glow!)
  const baseColor =
    style === 'DOCKS'
      ? '#c86d44' // Warm terracotta/rust corrugated port warehouses
      : style === 'NEON_STRIP'
        ? '#e9c46a' // Sunlit pastel art-deco ochre/coral stucco
        : style === 'FINANCIAL_CORE'
          ? '#d8d2c7' // Crisp travertine limestone
          : '#8d99ae'; // Civic slate concrete
  aCtx.fillStyle = baseColor;
  aCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = style === 'FINANCIAL_CORE' ? '#7a7a7a' : '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  // Keep emissive completely off so nothing looks neon-AI-generic
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  if (style === 'DOCKS') {
    for (let x = 0; x < w; x += 8) {
      aCtx.fillStyle = x % 16 === 0 ? '#d87d52' : '#ab5733';
      aCtx.fillRect(x, 0, 4, h);
    }
    aCtx.fillStyle = '#5c3a28';
    for (let y = 0; y < h; y += 64) {
      aCtx.fillRect(0, y, w, 6);
    }
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 18 + col * 60;
        const wy = 24 + row * 58;
        aCtx.fillStyle = '#2b4560';
        aCtx.fillRect(wx, wy, 26, 12);
        rCtx.fillStyle = '#303030';
        rCtx.fillRect(wx, wy, 26, 12);
      }
    }
  } else {
    const cols = style === 'FINANCIAL_CORE' ? 8 : 6;
    const rows = style === 'FINANCIAL_CORE' ? 10 : 8;
    const cw = w / cols;
    const rh = h / rows;

    // Color-blocked Art-Deco band for Coastal Strip
    if (style === 'NEON_STRIP') {
      aCtx.fillStyle = '#e76f51';
      aCtx.fillRect(0, 0, w, 44);
      aCtx.fillStyle = '#2a9d8f';
      aCtx.fillRect(0, h - 48, w, 48);
    } else if (style === 'PRECINCT') {
      aCtx.fillStyle = '#2b4c7e';
      aCtx.fillRect(0, 0, w, 36);
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 5;
        const py = r * rh + 5;
        const ww = cw - 10;
        const wh = rh - 10;

        rCtx.fillStyle = '#222222';
        rCtx.fillRect(px, py, ww, wh);

        // Reflective daylight sky-tinted glass panes
        const glassColor =
          style === 'FINANCIAL_CORE'
            ? '#4a7c9b'
            : style === 'NEON_STRIP'
              ? '#3d6b82'
              : '#3b4d63';
        aCtx.fillStyle = glassColor;
        aCtx.fillRect(px, py, ww, wh);
      }
    }
  }

  const wrap = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: wrap(aC, true),
    roughnessMap: wrap(rC, false),
    emissiveMap: wrap(eC, true),
  };
}

function createRadialTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const road = createRoadMaps(maxAniso);
  const sidewalkMap = createSidewalkMap(maxAniso);
  const facades = {
    DOCKS: createFacadeMaps('DOCKS', maxAniso),
    NEON_STRIP: createFacadeMaps('NEON_STRIP', maxAniso),
    FINANCIAL_CORE: createFacadeMaps('FINANCIAL_CORE', maxAniso),
    PRECINCT: createFacadeMaps('PRECINCT', maxAniso),
  };
  const contactAoMap = createRadialTexture('rgba(0, 0, 0, 0.72)', 'rgba(0, 0, 0, 0.25)', 'rgba(0, 0, 0, 0)');
  const smokeMap = createRadialTexture('rgba(241, 245, 249, 0.85)', 'rgba(226, 232, 240, 0.35)', 'rgba(226, 232, 240, 0)');
  const lampPoolMap = createRadialTexture('rgba(255, 230, 180, 0.14)', 'rgba(255, 230, 180, 0.05)', 'rgba(255, 230, 180, 0)');

  return {
    road,
    sidewalkMap,
    facades,
    contactAoMap,
    smokeMap,
    lampPoolMap,
    dispose: () => {
      road.map.dispose();
      road.roughnessMap.dispose();
      road.bumpMap.dispose();
      sidewalkMap.dispose();
      for (const f of Object.values(facades)) {
        f.map.dispose();
        f.roughnessMap.dispose();
        f.emissiveMap.dispose();
      }
      contactAoMap.dispose();
      smokeMap.dispose();
      lampPoolMap.dispose();
    },
  };
}
