import * as THREE from 'three';
import type { GameState } from '../domain/types.ts';
import { toWorldX, toWorldZ } from './constants.ts';

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
}

interface RainDrop {
  x: number;
  y: number;
  z: number;
  len: number;
  speed: number;
}

const MAX_SMOKE = 96;
const MAX_RAIN = 360;
const MAX_SKID_QUADS = 240;

export class WorldEffects3D {
  public group = new THREE.Group();
  private smokeInst: THREE.InstancedMesh;
  private smokeGeo: THREE.PlaneGeometry;
  private smokeMat: THREE.MeshBasicMaterial;
  private smokePool: SmokeParticle[] = [];

  private rainLines: THREE.LineSegments;
  private rainGeo: THREE.BufferGeometry;
  private rainMat: THREE.LineBasicMaterial;
  private rainDrops: RainDrop[] = [];

  private skidInst: THREE.InstancedMesh;
  private skidGeo: THREE.PlaneGeometry;
  private skidMat: THREE.MeshBasicMaterial;

  private telemetryGroup = new THREE.Group();
  private telemetryLines: THREE.LineSegments;
  private telemetryGeo: THREE.BufferGeometry;
  private telemetryMat: THREE.LineBasicMaterial;
  private telemetryBarsInst: THREE.InstancedMesh;
  private barGeo: THREE.BoxGeometry;
  private barMat: THREE.MeshBasicMaterial;

  private dummy = new THREE.Object3D();
  private colorScratch = new THREE.Color();

  constructor(smokeMap: THREE.CanvasTexture) {
    // 1. Rear-wheel drift smoke (low opacity <= 0.16)
    this.smokeGeo = new THREE.PlaneGeometry(1.4, 1.4);
    this.smokeMat = new THREE.MeshBasicMaterial({
      map: smokeMap,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    this.smokeInst = new THREE.InstancedMesh(this.smokeGeo, this.smokeMat, MAX_SMOKE);
    this.smokeInst.frustumCulled = false;
    this.group.add(this.smokeInst);

    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.7,
        size: 1,
      });
    }

    // 2. Crisp clear coastal sky (no dark-night rain streaks)
    const rainVerts = new Float32Array(MAX_RAIN * 6);
    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 90,
        y: Math.random() * 26,
        z: (Math.random() - 0.5) * 90,
        len: 0.75 + Math.random() * 0.65,
        speed: 24 + Math.random() * 10,
      });
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // 3. 3D Skid Ribbons
    this.skidGeo = new THREE.PlaneGeometry(0.45, 1.0);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x05070b,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.skidInst = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKID_QUADS);
    this.skidInst.frustumCulled = false;
    this.group.add(this.skidInst);

    // 4. [TAB] 3D AI Telemetry Overlay
    this.telemetryGeo = new THREE.BufferGeometry();
    const maxLineVerts = 256;
    this.telemetryGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(maxLineVerts * 3), 3),
    );
    this.telemetryGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(maxLineVerts * 3), 3),
    );
    this.telemetryMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });
    this.telemetryLines = new THREE.LineSegments(this.telemetryGeo, this.telemetryMat);
    this.telemetryLines.frustumCulled = false;

    this.barGeo = new THREE.BoxGeometry(2.4, 0.22, 0.22);
    this.barMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.telemetryBarsInst = new THREE.InstancedMesh(this.barGeo, this.barMat, 32);
    this.telemetryBarsInst.frustumCulled = false;

    this.telemetryGroup.add(this.telemetryLines, this.telemetryBarsInst);
    this.group.add(this.telemetryGroup);
  }

  private spawnSmoke(x: number, z: number, vx: number, vz: number): void {
    const slot = this.smokePool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x + (Math.random() - 0.5) * 0.4;
    slot.y = 0.28;
    slot.z = z + (Math.random() - 0.5) * 0.4;
    slot.vx = vx * 0.1 + (Math.random() - 0.5) * 1.2;
    slot.vy = 0.8 + Math.random() * 0.6;
    slot.vz = vz * 0.1 + (Math.random() - 0.5) * 1.2;
    slot.age = 0;
    slot.maxAge = 0.55 + Math.random() * 0.25;
    slot.size = 0.7 + Math.random() * 0.4;
  }

  public update(state: GameState, camera: THREE.Camera, dt: number): void {
    for (const v of state.vehicles) {
      if (v.drifting && Math.hypot(v.vx, v.vy) > 90) {
        const rx = toWorldX(v.x) - Math.cos(v.angle) * 1.5;
        const rz = toWorldZ(v.y) - Math.sin(v.angle) * 1.5;
        this.spawnSmoke(rx, rz, -v.vx * 0.05, -v.vy * 0.05);
      }
    }

    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = this.smokePool[i]!;
      if (!p.active) {
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.smokeInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.age / p.maxAge;
      const s = p.size * (1 + t * 1.8) * (1 - t * 0.4);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.quaternion.copy(camera.quaternion);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.smokeInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.smokeInst.instanceMatrix.needsUpdate = true;

    // Update thin slanted rain streaks kept clear of immediate camera lens
    const px = toWorldX(state.player.x);
    const pz = toWorldZ(state.player.y);
    const posAttr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < MAX_RAIN; i++) {
      const d = this.rainDrops[i]!;
      d.y -= d.speed * dt;
      d.x += 2.8 * dt;
      if (d.y < 0) {
        d.x = px + (Math.random() - 0.5) * 90;
        d.y = 22 + Math.random() * 8;
        d.z = pz + (Math.random() - 0.5) * 90;
      }
      const ix = i * 6;
      arr[ix] = d.x;
      arr[ix + 1] = d.y;
      arr[ix + 2] = d.z;
      arr[ix + 3] = d.x - 0.12;
      arr[ix + 4] = d.y + d.len;
      arr[ix + 5] = d.z;
    }
    posAttr.needsUpdate = true;

    const skidCount = Math.min(MAX_SKID_QUADS, state.skidMarks.length);
    for (let i = 0; i < MAX_SKID_QUADS; i++) {
      if (i >= skidCount) {
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.skidInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const s = state.skidMarks[state.skidMarks.length - 1 - i]!;
      const x1 = toWorldX(s.x1);
      const z1 = toWorldZ(s.y1);
      const x2 = toWorldX(s.x2);
      const z2 = toWorldZ(s.y2);
      const len = Math.max(0.25, Math.hypot(x2 - x1, z2 - z1));
      const ang = Math.atan2(x2 - x1, z2 - z1);
      this.dummy.position.set((x1 + x2) / 2, 0.035, (z1 + z2) / 2);
      this.dummy.rotation.set(0, ang, 0);
      this.dummy.scale.set(1, 1, len + 0.15);
      this.dummy.updateMatrix();
      this.skidInst.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidInst.instanceMatrix.needsUpdate = true;

    this.telemetryGroup.visible = state.telemetryEnabled;
    if (state.telemetryEnabled) {
      this.updateTelemetry(state);
    }
  }

  private updateTelemetry(state: GameState): void {
    const posAttr = this.telemetryGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.telemetryGeo.getAttribute('color') as THREE.BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const cArr = colAttr.array as Float32Array;
    let vIdx = 0;

    const pushSeg = (
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      hex: number,
    ) => {
      if (vIdx + 2 > 256) return;
      this.colorScratch.setHex(hex);
      const i0 = vIdx * 3;
      const i1 = (vIdx + 1) * 3;
      pArr[i0] = x1;
      pArr[i0 + 1] = y1;
      pArr[i0 + 2] = z1;
      pArr[i1] = x2;
      pArr[i1 + 1] = y2;
      pArr[i1 + 2] = z2;
      cArr[i0] = this.colorScratch.r;
      cArr[i0 + 1] = this.colorScratch.g;
      cArr[i0 + 2] = this.colorScratch.b;
      cArr[i1] = this.colorScratch.r;
      cArr[i1 + 1] = this.colorScratch.g;
      cArr[i1 + 2] = this.colorScratch.b;
      vIdx += 2;
    };

    for (const edge of state.rumorEdges) {
      const from = state.npcs.find((n) => n.id === edge.fromNpcId);
      const to = state.npcs.find((n) => n.id === edge.toNpcId);
      if (!from || !to) continue;
      const x1 = toWorldX(from.x);
      const z1 = toWorldZ(from.y);
      const x2 = toWorldX(to.x);
      const z2 = toWorldZ(to.y);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const col = edge.channel === 'RADIO' ? 0xef4444 : 0xf59e0b;
      pushSeg(x1, 2.6, z1, mx, 5.2, mz, col);
      pushSeg(mx, 5.2, mz, x2, 2.6, z2, col);
    }

    let barIdx = 0;
    for (const npc of state.npcs) {
      const nx = toWorldX(npc.x);
      const nz = toWorldZ(npc.y);

      if (npc.role === 'COP') {
        const tx = toWorldX(npc.goap.targetPos.x);
        const tz = toWorldZ(npc.goap.targetPos.y);
        const goalHex =
          npc.goap.goal === 'PURSUIT'
            ? 0xef4444
            : npc.goap.goal === 'FLANK' || npc.goap.goal === 'ROADBLOCK'
              ? 0xf59e0b
              : 0x38bdf8;
        // Originates cleanly above patrol roof lightbar rather than clipping windshield
        pushSeg(nx, 1.75, nz, tx, 0.45, tz, goalHex);
      }

      if (barIdx < 32) {
        const susp = Math.max(0.08, npc.memory.suspicion);
        this.dummy.position.set(nx, 3.0, nz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(susp, 1, 1);
        this.dummy.updateMatrix();
        this.telemetryBarsInst.setMatrixAt(barIdx, this.dummy.matrix);
        this.colorScratch.setHex(
          npc.memory.suspicion > 0.6
            ? 0xef4444
            : npc.memory.trust > 0.6
              ? 0x10b981
              : 0xf59e0b,
        );
        this.telemetryBarsInst.setColorAt(barIdx, this.colorScratch);
        barIdx++;
      }
    }

    this.telemetryBarsInst.count = barIdx;
    this.telemetryBarsInst.instanceMatrix.needsUpdate = true;
    if (this.telemetryBarsInst.instanceColor) {
      this.telemetryBarsInst.instanceColor.needsUpdate = true;
    }

    this.telemetryGeo.setDrawRange(0, vIdx);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.telemetryGeo.dispose();
    this.telemetryMat.dispose();
    this.barGeo.dispose();
    this.barMat.dispose();
  }
}
