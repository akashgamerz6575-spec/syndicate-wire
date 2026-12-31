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
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#181e28';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 damp asphalt
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Aggregate tarmac grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(hash2(i, 1) * size);
    const y = Math.floor(hash2(i, 2) * size);
    const v = hash2(i, 3);
    const shade = Math.floor(18 + v * 22);
    aCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
    aCtx.fillRect(x, y, 2, 2);

    const b = Math.floor(105 + v * 48);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Soft irregular wet tire-track & puddle sheen (low roughness ~0.12 without circular polka dots)
  for (let p = 0; p < 10; p++) {
    const px = hash2(p, 11) * size;
    const py = hash2(p, 22) * size;
    const rx = 28 + hash2(p, 33) * 44;
    const ry = 14 + hash2(p, 44) * 26;

    aCtx.save();
    aCtx.translate(px, py);
    aCtx.rotate(hash2(p, 55) * Math.PI);
    aCtx.scale(1, ry / rx);
    const aGrad = aCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
    aGrad.addColorStop(0, 'rgba(8, 12, 20, 0.36)');
    aGrad.addColorStop(1, 'rgba(8, 12, 20, 0)');
    aCtx.fillStyle = aGrad;
    aCtx.beginPath();
    aCtx.arc(0, 0, rx, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();

    rCtx.save();
    rCtx.translate(px, py);
    rCtx.rotate(hash2(p, 55) * Math.PI);
    rCtx.scale(1, ry / rx);
    const rGrad = rCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
    rGrad.addColorStop(0, 'rgba(28, 28, 28, 0.85)');
    rGrad.addColorStop(0.65, 'rgba(72, 72, 72, 0.55)');
    rGrad.addColorStop(1, 'rgba(200, 200, 200, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  const configure = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(20, 15);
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
  ctx.fillStyle = '#242b38';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#181e27';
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

  const baseColor =
    style === 'DOCKS'
      ? '#252f3d'
      : style === 'NEON_STRIP'
        ? '#1a2233'
        : style === 'FINANCIAL_CORE'
          ? '#1b2738'
          : '#232934';
  aCtx.fillStyle = baseColor;
  aCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = style === 'FINANCIAL_CORE' ? '#707070' : '#c8c8c8';
  rCtx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  if (style === 'DOCKS') {
    // Corrugated steel ribs + sparse warm loading bay lights
    for (let x = 0; x < w; x += 8) {
      aCtx.fillStyle = x % 16 === 0 ? '#242c38' : '#141922';
      aCtx.fillRect(x, 0, 4, h);
      rCtx.fillStyle = x % 16 === 0 ? '#909090' : '#d0d0d0';
      rCtx.fillRect(x, 0, 4, h);
    }
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        if (hash2(row + 1, col + 9) > 0.52) {
          const wx = 18 + col * 60;
          const wy = 24 + row * 58;
          aCtx.fillStyle = '#f59e0b';
          aCtx.fillRect(wx, wy, 26, 10);
          eCtx.fillStyle = '#fbbf24';
          eCtx.fillRect(wx, wy, 26, 10);
        }
      }
    }
  } else {
    // Architectural grid windows + glowing office / club strips
    const cols = style === 'FINANCIAL_CORE' ? 8 : 6;
    const rows = style === 'FINANCIAL_CORE' ? 10 : 8;
    const cw = w / cols;
    const rh = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 4;
        const py = r * rh + 4;
        const ww = cw - 8;
        const wh = rh - 8;
        const roll = hash2(c + style.length * 7, r + 3);

        // Glass pane roughness low (0.18)
        rCtx.fillStyle = '#2e2e2e';
        rCtx.fillRect(px, py, ww, wh);

        if (roll > 0.58) {
          const litColor =
            style === 'NEON_STRIP'
              ? roll > 0.8
                ? '#f59e0b'
                : '#38bdf8'
              : style === 'PRECINCT'
                ? roll > 0.82
                  ? '#ef4444'
                  : '#93c5fd'
                : roll > 0.78
                  ? '#fde68a'
                  : '#7dd3fc';
          aCtx.fillStyle = litColor;
          aCtx.fillRect(px, py, ww, wh);
          eCtx.fillStyle = litColor;
          eCtx.fillRect(px, py, ww, wh);
        } else {
          aCtx.fillStyle = '#0d131d';
          aCtx.fillRect(px, py, ww, wh);
        }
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

function createRadialTexture(inner: string, outer: string): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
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
  const contactAoMap = createRadialTexture('rgba(0, 0, 0, 0.85)', 'rgba(0, 0, 0, 0)');
  const smokeMap = createRadialTexture('rgba(203, 213, 225, 0.85)', 'rgba(203, 213, 225, 0)');

  return {
    road,
    sidewalkMap,
    facades,
    contactAoMap,
    smokeMap,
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
    },
  };
}
