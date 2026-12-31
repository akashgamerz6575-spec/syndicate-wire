import * as THREE from 'three';
import type { Vehicle, VehicleColor } from '../domain/types.ts';
import { toWorldX, toWorldYaw, toWorldZ } from './constants.ts';

export interface VehicleRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheels: THREE.Group[];
  brakeMat: THREE.MeshStandardMaterial;
  turboFlame: THREE.Mesh;
  lightbarRed?: THREE.MeshStandardMaterial;
  lightbarBlue?: THREE.MeshStandardMaterial;
  update: (v: Vehicle, dt: number, simTime: number) => void;
  dispose: () => void;
}

const BODY_COLORS: Record<VehicleColor, number> = {
  AMBER: 0xf59e0b,
  COBALT: 0x0284c7,
  CRIMSON: 0xdc2626,
  OBSIDIAN: 0x111827,
};

function createBeveledBodyGeometry(): THREE.BufferGeometry {
  // Side profile in X-Y plane (+X = front, +Y = up), extruded along Z
  const shape = new THREE.Shape();
  shape.moveTo(-2.15, 0.28);
  shape.lineTo(2.12, 0.26);
  shape.lineTo(2.24, 0.56); // Front splitter nose
  shape.lineTo(1.75, 0.78); // Sloped hood
  shape.lineTo(0.85, 0.86); // Cowl
  shape.lineTo(0.25, 1.32); // Windshield rake
  shape.lineTo(-0.95, 1.32); // Roofline
  shape.lineTo(-1.82, 0.92); // Fastback rear deck
  shape.lineTo(-2.22, 0.82); // Rear lip
  shape.lineTo(-2.15, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.88);
  geo.computeVertexNormals();
  return geo;
}

function createCabinGlassGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.45, 0.88);
  shape.lineTo(0.75, 0.88);
  shape.lineTo(0.22, 1.29);
  shape.lineTo(-0.88, 1.29);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.77);
  geo.computeVertexNormals();
  return geo;
}

function createTireGeometry(): THREE.BufferGeometry {
  // Lathe profile rotated around Y, then rotated onto Z axis for rolling wheel
  const pts = [
    new THREE.Vector2(0.22, -0.14),
    new THREE.Vector2(0.36, -0.14),
    new THREE.Vector2(0.39, -0.09),
    new THREE.Vector2(0.39, 0.09),
    new THREE.Vector2(0.36, 0.14),
    new THREE.Vector2(0.22, 0.14),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export interface SharedVehicleAssets {
  bodyGeo: THREE.BufferGeometry;
  cabinGeo: THREE.BufferGeometry;
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  spoilerGeo: THREE.BufferGeometry;
  headlightGeo: THREE.BufferGeometry;
  taillightGeo: THREE.BufferGeometry;
  flameGeo: THREE.BufferGeometry;
  aoGeo: THREE.BufferGeometry;
  rubberMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  flameMat: THREE.MeshBasicMaterial;
  aoMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedVehicleAssets(contactAoMap: THREE.CanvasTexture): SharedVehicleAssets {
  const bodyGeo = createBeveledBodyGeometry();
  const cabinGeo = createCabinGlassGeometry();
  const tireGeo = createTireGeometry();
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.22, 12);
  rimGeo.rotateX(Math.PI / 2);

  const spoilerGeo = new THREE.BoxGeometry(0.34, 0.06, 1.88);
  const headlightGeo = new THREE.BoxGeometry(0.08, 0.12, 0.36);
  const taillightGeo = new THREE.BoxGeometry(0.08, 0.11, 0.44);
  const flameGeo = new THREE.ConeGeometry(0.14, 0.75, 10);
  flameGeo.rotateZ(Math.PI / 2);

  const aoGeo = new THREE.PlaneGeometry(5.6, 3.2);
  aoGeo.rotateX(-Math.PI / 2);

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111419,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09111e,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const aoMat = new THREE.MeshBasicMaterial({
    map: contactAoMap,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  return {
    bodyGeo,
    cabinGeo,
    tireGeo,
    rimGeo,
    spoilerGeo,
    headlightGeo,
    taillightGeo,
    flameGeo,
    aoGeo,
    rubberMat,
    rimMat,
    glassMat,
    headlightMat,
    flameMat,
    aoMat,
    dispose: () => {
      bodyGeo.dispose();
      cabinGeo.dispose();
      tireGeo.dispose();
      rimGeo.dispose();
      spoilerGeo.dispose();
      headlightGeo.dispose();
      taillightGeo.dispose();
      flameGeo.dispose();
      aoGeo.dispose();
      rubberMat.dispose();
      rimMat.dispose();
      glassMat.dispose();
      headlightMat.dispose();
      flameMat.dispose();
      aoMat.dispose();
    },
  };
}

export function createVehicleRig(v: Vehicle, shared: SharedVehicleAssets): VehicleRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ground contact AO shadow
  const aoPlane = new THREE.Mesh(shared.aoGeo, shared.aoMat);
  aoPlane.position.y = 0.03;
  root.add(aoPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: BODY_COLORS[v.color],
    roughness: 0.2,
    metalness: 0.45,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  });

  const bodyMesh = new THREE.Mesh(shared.bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  const cabinMesh = new THREE.Mesh(shared.cabinGeo, shared.glassMat);
  bodyPivot.add(cabinMesh);

  // Rear spoiler for player & sporty coupes
  const spoiler = new THREE.Mesh(shared.spoilerGeo, paintMat);
  spoiler.position.set(-2.02, 1.02, 0);
  spoiler.castShadow = true;
  bodyPivot.add(spoiler);

  // Headlights (HDR emissive, protruding cleanly past front bevel)
  for (const zOff of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(shared.headlightGeo, shared.headlightMat);
    hl.position.set(2.33, 0.54, zOff);
    bodyPivot.add(hl);
  }

  // Brake taillights + rear diffuser glow strip (protruding past rear bevel)
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  for (const zOff of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(shared.taillightGeo, brakeMat);
    tl.position.set(-2.31, 0.64, zOff);
    bodyPivot.add(tl);
  }
  const plateStrip = new THREE.Mesh(shared.taillightGeo, shared.headlightMat);
  plateStrip.scale.set(0.8, 0.7, 1.15);
  plateStrip.position.set(-2.3, 0.44, 0);
  bodyPivot.add(plateStrip);

  // Turbo exhaust cone
  const turboFlame = new THREE.Mesh(shared.flameGeo, shared.flameMat);
  turboFlame.position.set(-2.55, 0.36, 0);
  turboFlame.visible = false;
  bodyPivot.add(turboFlame);

  // Patrol police roof lightbar + patrol stripe
  let lightbarRed: THREE.MeshStandardMaterial | undefined;
  let lightbarBlue: THREE.MeshStandardMaterial | undefined;
  let patrolExtraGeos: THREE.BufferGeometry[] = [];
  if (v.kind === 'PATROL') {
    const barGeo = new THREE.BoxGeometry(0.32, 0.14, 0.65);
    const doorGeo = new THREE.BoxGeometry(1.5, 0.44, 2.02);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const doorStripe = new THREE.Mesh(doorGeo, doorMat);
    doorStripe.position.set(-0.2, 0.56, 0);
    bodyPivot.add(doorStripe);

    lightbarRed = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 3.2,
    });
    lightbarBlue = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
    });
    const redPod = new THREE.Mesh(barGeo, lightbarRed);
    redPod.position.set(-0.32, 1.42, -0.34);
    const bluePod = new THREE.Mesh(barGeo, lightbarBlue);
    bluePod.position.set(-0.32, 1.42, 0.34);
    bodyPivot.add(redPod, bluePod);
    patrolExtraGeos = [barGeo, doorGeo];
  }

  // Player SpotLight headlights
  let headSpot: THREE.SpotLight | undefined;
  let headTarget: THREE.Object3D | undefined;
  if (v.kind === 'PLAYER_CAR') {
    headSpot = new THREE.SpotLight(0xfef3c7, 24, 58, Math.PI * 0.24, 0.55, 1.4);
    headSpot.position.set(2.1, 0.72, 0);
    headTarget = new THREE.Object3D();
    headTarget.position.set(24, 0, 0);
    root.add(headSpot, headTarget);
    headSpot.target = headTarget;
  }

  // Four independent wheels (front 2 steer, all 4 spin)
  const wheelCoords: Array<[number, number, boolean]> = [
    [1.36, -0.96, true],
    [1.36, 0.96, true],
    [-1.36, -0.96, false],
    [-1.36, 0.96, false],
  ];
  const frontWheelPivots: THREE.Group[] = [];
  const wheels: THREE.Group[] = [];

  for (const [wx, wz, isFront] of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.38, wz);
    const spinGroup = new THREE.Group();

    const tire = new THREE.Mesh(shared.tireGeo, shared.rubberMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(shared.rimGeo, shared.rimMat);
    spinGroup.add(tire, rim);

    steerPivot.add(spinGroup);
    root.add(steerPivot);
    wheels.push(spinGroup);
    if (isFront) frontWheelPivots.push(steerPivot);
  }

  let spinAngle = 0;

  return {
    root,
    bodyPivot,
    frontWheelPivots,
    wheels,
    brakeMat,
    turboFlame,
    lightbarRed,
    lightbarBlue,
    update: (veh: Vehicle, dt: number, simTime: number) => {
      root.position.set(toWorldX(veh.x), 0, toWorldZ(veh.y));
      root.rotation.y = toWorldYaw(veh.angle);

      const speed = Math.hypot(veh.vx, veh.vy);
      const fwdX = Math.cos(veh.angle);
      const fwdY = Math.sin(veh.angle);
      const fwdSpeed = veh.vx * fwdX + veh.vy * fwdY;

      // Wheel spin & front steer angle
      spinAngle -= (fwdSpeed * 0.14 * dt) / 0.38;
      for (const w of wheels) {
        w.rotation.z = spinAngle;
      }
      const targetSteer = -veh.steerInput * 0.42;
      for (const fp of frontWheelPivots) {
        fp.rotation.y += (targetSteer - fp.rotation.y) * Math.min(1, dt * 14);
      }

      // Dynamic suspension body roll & nose dive/squat
      const speedRatio = Math.min(1, speed / 460);
      const targetRoll = -veh.steerInput * speedRatio * 0.085;
      const targetPitch = veh.isBraking ? -0.055 : veh.isTurbo ? 0.045 : 0;
      bodyPivot.rotation.x += (targetRoll - bodyPivot.rotation.x) * Math.min(1, dt * 10);
      bodyPivot.rotation.z += (targetPitch - bodyPivot.rotation.z) * Math.min(1, dt * 10);

      // HDR Brake lights & Turbo flame
      brakeMat.emissiveIntensity = veh.isBraking ? 3.8 : 1.1;
      turboFlame.visible = veh.isTurbo && speed > 80;
      if (turboFlame.visible) {
        const flicker = 0.85 + Math.sin(simTime * 60) * 0.25;
        turboFlame.scale.set(flicker, 1, 1);
      }

      // Police flashing lightbar
      if (lightbarRed && lightbarBlue) {
        const phase = Math.floor(simTime * 9) % 2 === 0;
        lightbarRed.emissiveIntensity = phase ? 3.6 : 0.35;
        lightbarBlue.emissiveIntensity = phase ? 0.35 : 3.6;
      }
    },
    dispose: () => {
      paintMat.dispose();
      brakeMat.dispose();
      lightbarRed?.dispose();
      lightbarBlue?.dispose();
      for (const g of patrolExtraGeos) g.dispose();
    },
  };
}
