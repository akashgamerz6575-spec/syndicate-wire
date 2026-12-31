import * as THREE from 'three';
import type { Building, CityMap, DistrictId, GameState, NPC } from '../domain/types.ts';
import { WORLD_SCALE, toWorldX, toWorldYaw, toWorldZ } from './constants.ts';
import type { ProceduralTextureSet } from './textures.ts';

export interface CityWorld3D {
  group: THREE.Group;
  radarDish: THREE.Group | null;
  updateDynamic: (state: GameState, dt: number) => void;
  dispose: () => void;
}

interface BeaconSlot {
  group: THREE.Group;
  ring: THREE.Mesh;
  innerRing: THREE.Mesh;
  beam: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

interface ArticulatedPerson {
  root: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  phase: number;
}

function createArticulatedPerson(
  coatColor: number,
  accentColor: number,
  hasCap: boolean,
  aoMat: THREE.MeshBasicMaterial,
  sharedParts: {
    torsoGeo: THREE.BufferGeometry;
    headGeo: THREE.BufferGeometry;
    limbGeo: THREE.BufferGeometry;
    capGeo: THREE.BufferGeometry;
    aoGeo: THREE.BufferGeometry;
    skinMat: THREE.MeshStandardMaterial;
    pantsMat: THREE.MeshStandardMaterial;
  },
  disposables: Array<{ dispose: () => void }>,
): ArticulatedPerson {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: coatColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });
  disposables.push(coatMat, collarMat);

  const torso = new THREE.Mesh(sharedParts.torsoGeo, coatMat);
  torso.position.y = 1.05;
  torso.castShadow = true;

  const collar = new THREE.Mesh(sharedParts.capGeo, collarMat);
  collar.scale.set(1.1, 0.45, 1.1);
  collar.position.y = 1.42;

  const head = new THREE.Mesh(sharedParts.headGeo, sharedParts.skinMat);
  head.position.y = 1.62;
  head.castShadow = true;

  const leftArm = new THREE.Mesh(sharedParts.limbGeo, coatMat);
  leftArm.position.set(0, 1.16, -0.3);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(sharedParts.limbGeo, coatMat);
  rightArm.position.set(0, 1.16, 0.3);
  rightArm.castShadow = true;

  const leftLeg = new THREE.Mesh(sharedParts.limbGeo, sharedParts.pantsMat);
  leftLeg.position.set(0, 0.42, -0.14);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(sharedParts.limbGeo, sharedParts.pantsMat);
  rightLeg.position.set(0, 0.42, 0.14);
  rightLeg.castShadow = true;

  const ao = new THREE.Mesh(sharedParts.aoGeo, aoMat);
  ao.position.y = 0.03;

  root.add(torso, collar, head, leftArm, rightArm, leftLeg, rightLeg, ao);

  if (hasCap) {
    const cap = new THREE.Mesh(sharedParts.capGeo, coatMat);
    cap.position.set(0.03, 1.78, 0);
    root.add(cap);
  }

  return { root, leftArm, rightArm, leftLeg, rightLeg, phase: Math.random() * Math.PI * 2 };
}

export function createCityWorld3D(
  city: CityMap,
  textures: ProceduralTextureSet,
  npcs: NPC[],
): CityWorld3D {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const worldW = city.width * WORLD_SCALE;
  const worldH = city.height * WORLD_SCALE;

  // 1. Sunlit turquoise-blue harbor ocean plane
  const waterGeo = new THREE.PlaneGeometry(worldW + 460, worldH + 460);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x126e82,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(worldW / 2, -0.55, worldH / 2);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 2. Wet asphalt city deck
  const roadGeo = new THREE.PlaneGeometry(worldW, worldH);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.road.map,
    roughnessMap: textures.road.roughnessMap,
    bumpMap: textures.road.bumpMap,
    bumpScale: 0.03,
    roughness: 0.85,
    metalness: 0.1,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(worldW / 2, 0, worldH / 2);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // 3. Harbor Seawall Coping, Wooden Pier Pilings & Moored Cargo Barge along Docks perimeter
  const dummy = new THREE.Object3D();
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0xa89f91, roughness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(seawallMat, woodMat, unitBoxGeo);

  const northWall = new THREE.Mesh(unitBoxGeo, seawallMat);
  northWall.scale.set(worldW + 2, 1.1, 1.8);
  northWall.position.set(worldW / 2, 0.25, -0.9);
  const westWall = new THREE.Mesh(unitBoxGeo, seawallMat);
  westWall.scale.set(1.8, 1.1, worldH + 2);
  westWall.position.set(-0.9, 0.25, worldH / 2);
  group.add(northWall, westWall);

  // Wooden pier pilings in water outside north/west seawall
  const pilingGeo = new THREE.CylinderGeometry(0.32, 0.36, 3.2, 8);
  const pilingPts: Array<[number, number]> = [];
  for (let x = 8; x < worldW; x += 14) pilingPts.push([x, -4.5]);
  for (let z = 8; z < worldH * 0.55; z += 14) pilingPts.push([-4.5, z]);
  const pilingInst = new THREE.InstancedMesh(pilingGeo, woodMat, pilingPts.length);
  pilingPts.forEach(([px, pz], i) => {
    dummy.position.set(px, 0.4, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pilingInst.setMatrixAt(i, dummy.matrix);
  });
  pilingInst.instanceMatrix.needsUpdate = true;
  group.add(pilingInst);
  disposables.push(pilingGeo);

  // Moored cargo barge offshore North of Pier 9
  const bargeHull = new THREE.Mesh(unitBoxGeo, seawallMat);
  bargeHull.scale.set(28, 2.2, 9);
  bargeHull.position.set(toWorldX(650), 0.3, -16);
  group.add(bargeHull);

  // 4. Dashed Lane Dividers & Intersection Crosswalks (InstancedMesh)
  const dashGeo = new THREE.PlaneGeometry(0.26, 2.2);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.55 });
  const dashMatrices: THREE.Matrix4[] = [];

  for (const rx of city.roadXs) {
    const wx = toWorldX(rx);
    for (let z = 4; z < worldH - 4; z += 5.5) {
      dummy.position.set(wx, 0.02, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  for (const ry of city.roadYs) {
    const wz = toWorldZ(ry);
    for (let x = 4; x < worldW - 4; x += 5.5) {
      dummy.position.set(x, 0.02, wz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);
  disposables.push(dashGeo, dashMat);

  // Crosswalk stripes near intersections
  const crossGeo = new THREE.PlaneGeometry(0.55, 2.4);
  crossGeo.rotateX(-Math.PI / 2);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.36 });
  const crossMatrices: THREE.Matrix4[] = [];
  for (let ix = 1; ix < city.roadXs.length - 1; ix++) {
    for (let iy = 1; iy < city.roadYs.length - 1; iy++) {
      const cx = toWorldX(city.roadXs[ix]!);
      const cz = toWorldZ(city.roadYs[iy]!);
      for (let s = -2; s <= 2; s++) {
        dummy.position.set(cx + s * 1.4, 0.022, cz - 7.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crossMatrices.push(dummy.matrix.clone());
      }
    }
  }
  const crossInst = new THREE.InstancedMesh(crossGeo, crossMat, crossMatrices.length);
  crossMatrices.forEach((m, i) => crossInst.setMatrixAt(i, m));
  crossInst.instanceMatrix.needsUpdate = true;
  group.add(crossInst);
  disposables.push(crossGeo, crossMat);

  // 5. Sidewalk plinths & district-batched buildings + rooftop HVAC units
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.86,
    metalness: 0.05,
  });
  const sidewalkInst = new THREE.InstancedMesh(unitBoxGeo, sidewalkMat, city.buildings.length);
  sidewalkInst.receiveShadow = true;

  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x3b475a, roughness: 0.72, metalness: 0.45 });
  const hvacInst = new THREE.InstancedMesh(unitBoxGeo, hvacMat, city.buildings.length);

  const byDistrict: Record<DistrictId, Building[]> = {
    DOCKS: [],
    NEON_STRIP: [],
    FINANCIAL_CORE: [],
    PRECINCT: [],
  };

  const districtBaseH: Record<DistrictId, number> = {
    DOCKS: 10,
    NEON_STRIP: 18,
    FINANCIAL_CORE: 28,
    PRECINCT: 15,
  };

  city.buildings.forEach((b, idx) => {
    byDistrict[b.district].push(b);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const cx = toWorldX(b.x + b.w / 2);
    const cz = toWorldZ(b.y + b.h / 2);
    const bh = districtBaseH[b.district] * (b.heightScale ?? 1);

    dummy.position.set(cx, 0.14, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bw + 1.4, 0.28, bd + 1.4);
    dummy.updateMatrix();
    sidewalkInst.setMatrixAt(idx, dummy.matrix);

    // Rooftop mechanical HVAC housing
    dummy.position.set(cx + bw * 0.14, 0.28 + bh * 1.22 + 0.9, cz - bd * 0.12);
    dummy.scale.set(3.2, 1.8, 2.4);
    dummy.updateMatrix();
    hvacInst.setMatrixAt(idx, dummy.matrix);
  });
  sidewalkInst.instanceMatrix.needsUpdate = true;
  hvacInst.instanceMatrix.needsUpdate = true;
  group.add(sidewalkInst, hvacInst);
  disposables.push(sidewalkMat, hvacMat);

  for (const distId of Object.keys(byDistrict) as DistrictId[]) {
    const list = byDistrict[distId];
    if (list.length === 0) continue;
    const fMaps = textures.facades[distId];
    const bMat = new THREE.MeshStandardMaterial({
      map: fMaps.map,
      roughnessMap: fMaps.roughnessMap,
      emissiveMap: fMaps.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: distId === 'NEON_STRIP' ? 1.35 : 0.92,
      roughness: 0.72,
      metalness: distId === 'FINANCIAL_CORE' ? 0.55 : 0.22,
    });
    const mainInst = new THREE.InstancedMesh(unitBoxGeo, bMat, list.length);
    mainInst.castShadow = true;
    mainInst.receiveShadow = true;

    const topInst = new THREE.InstancedMesh(unitBoxGeo, bMat, list.length);
    topInst.castShadow = true;
    topInst.receiveShadow = true;

    list.forEach((b, i) => {
      const bw = b.w * WORLD_SCALE;
      const bd = b.h * WORLD_SCALE;
      const bh = districtBaseH[distId] * (b.heightScale ?? 1);
      const cx = toWorldX(b.x + b.w / 2);
      const cz = toWorldZ(b.y + b.h / 2);

      dummy.position.set(cx, 0.28 + bh / 2, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      mainInst.setMatrixAt(i, dummy.matrix);

      const topH = bh * 0.22;
      dummy.position.set(cx, 0.28 + bh + topH / 2, cz);
      dummy.scale.set(bw * 0.68, topH, bd * 0.68);
      dummy.updateMatrix();
      topInst.setMatrixAt(i, dummy.matrix);
    });
    mainInst.instanceMatrix.needsUpdate = true;
    topInst.instanceMatrix.needsUpdate = true;
    group.add(mainInst, topInst);
    disposables.push(bMat);
  }

  // 6. Vegetation: Concrete Street Planters & Layered Canopy Trees (InstancedMesh)
  const treeCoords: Array<[number, number]> = [];
  for (let gx = 0; gx < city.roadXs.length - 1; gx++) {
    for (let gy = 0; gy < city.roadYs.length - 1; gy++) {
      if ((gx + gy) % 2 !== 0) continue;
      const px = toWorldX(city.roadXs[gx]! + 66);
      const pz = toWorldZ(city.roadYs[gy]! + 66);
      treeCoords.push([px, pz]);
    }
  }
  const planterGeo = new THREE.BoxGeometry(2.1, 0.7, 2.1);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.0, 7);
  const canopyGeo = new THREE.IcosahedronGeometry(1.65, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82, metalness: 0.02 });

  const planterInst = new THREE.InstancedMesh(planterGeo, seawallMat, treeCoords.length);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, leafMat, treeCoords.length * 2);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;

  treeCoords.forEach(([tx, tz], i) => {
    const sc = 0.85 + (i % 3) * 0.16;
    dummy.position.set(tx, 0.35, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.9, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.7 * sc, tz);
    dummy.rotation.set(i * 0.4, i * 0.7, 0);
    dummy.scale.set(sc, sc * 0.82, sc);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(tx + 0.45 * sc, 4.6 * sc, tz - 0.35 * sc);
    dummy.scale.set(sc * 0.72, sc * 0.68, sc * 0.72);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  planterInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  group.add(planterInst, trunkInst, canopyInst);
  disposables.push(planterGeo, trunkGeo, canopyGeo, trunkMat, leafMat);

  // 7. Handcrafted Landmarks & Shipping Containers (16 containers + bollards)
  let radarDish: THREE.Group | null = null;
  // Painted architectural trim & landmark materials (non-neon!)
  const amberNeonMat = new THREE.MeshStandardMaterial({
    color: 0xe76f51,
    roughness: 0.45,
    metalness: 0.15,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x2a9d8f,
    roughness: 0.4,
    metalness: 0.2,
  });
  const crimsonNeonMat = new THREE.MeshStandardMaterial({
    color: 0xd62828,
    roughness: 0.4,
    metalness: 0.2,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x52606d, roughness: 0.48, metalness: 0.7 });
  disposables.push(amberNeonMat, cyanNeonMat, crimsonNeonMat, steelMat);

  const containerGeo = new THREE.BoxGeometry(4.8, 2.2, 2.1);
  const containerMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.25 });
  const containerColors = [
    new THREE.Color(0xd62828),
    new THREE.Color(0x0077b6),
    new THREE.Color(0xf77f00),
    new THREE.Color(0x2a9d8f),
  ];
  const containerOffsets: Array<[number, number, number]> = [
    [toWorldX(630), 1.38, toWorldZ(495)],
    [toWorldX(630), 1.38, toWorldZ(518)],
    [toWorldX(630), 3.58, toWorldZ(506)],
    [toWorldX(860), 1.38, toWorldZ(495)],
    [toWorldX(860), 1.38, toWorldZ(518)],
    [toWorldX(860), 3.58, toWorldZ(506)],
    [toWorldX(220), 1.38, toWorldZ(660)],
    [toWorldX(220), 1.38, toWorldZ(684)],
    [toWorldX(220), 3.58, toWorldZ(672)],
    [toWorldX(510), 1.38, toWorldZ(230)],
    [toWorldX(545), 1.38, toWorldZ(230)],
    [toWorldX(528), 3.58, toWorldZ(230)],
  ];
  const containerInst = new THREE.InstancedMesh(containerGeo, containerMat, containerOffsets.length);
  containerInst.castShadow = true;
  containerInst.receiveShadow = true;
  containerOffsets.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, idx % 2 === 0 ? 0 : 0.06, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    containerInst.setMatrixAt(idx, dummy.matrix);
    containerInst.setColorAt(idx, containerColors[idx % containerColors.length]!);
  });
  containerInst.instanceMatrix.needsUpdate = true;
  if (containerInst.instanceColor) containerInst.instanceColor.needsUpdate = true;
  group.add(containerInst);
  disposables.push(containerGeo, containerMat);

  for (const b of city.buildings) {
    const cx = toWorldX(b.x + b.w / 2);
    const cz = toWorldZ(b.y + b.h / 2);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const bh = districtBaseH[b.district] * (b.heightScale ?? 1);

    if (b.landmarkKind === 'PIER_9') {
      const legGeo = new THREE.BoxGeometry(0.85, 17, 0.85);
      const beamGeo = new THREE.BoxGeometry(bw + 10, 1.3, 1.8);
      const gantry = new THREE.Group();
      for (const lx of [-bw * 0.48, bw * 0.48]) {
        for (const lz of [-bd * 0.35, bd * 0.35]) {
          const leg = new THREE.Mesh(legGeo, steelMat);
          leg.position.set(cx + lx, 8.5, cz + lz);
          leg.castShadow = true;
          gantry.add(leg);
        }
      }
      const girder = new THREE.Mesh(beamGeo, steelMat);
      girder.position.set(cx, 17.2, cz);
      girder.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 10, 0.25, 0.25), amberNeonMat);
      trim.position.set(cx, 18.0, cz + 0.95);
      gantry.add(girder, trim);
      group.add(gantry);
      disposables.push(legGeo, beamGeo, trim.geometry);
    } else if (b.landmarkKind === 'CLUB_HELIOS') {
      const collarGeo = new THREE.BoxGeometry(bw + 1.8, 0.55, bd + 1.8);
      const collar = new THREE.Mesh(collarGeo, amberNeonMat);
      collar.position.set(cx, 7.2, cz);
      const bladeGeo = new THREE.BoxGeometry(0.5, 16, 2.2);
      const blade = new THREE.Mesh(bladeGeo, cyanNeonMat);
      blade.position.set(cx - bw / 2 - 0.8, 12, cz);
      group.add(collar, blade);
      disposables.push(collarGeo, bladeGeo);
    } else if (b.landmarkKind === 'APEX_TOWER' || b.landmarkKind === 'RESERVE_VAULT') {
      const crownGeo = new THREE.BoxGeometry(bw * 0.72, 0.4, bd * 0.72);
      const crown = new THREE.Mesh(
        crownGeo,
        b.landmarkKind === 'APEX_TOWER' ? cyanNeonMat : amberNeonMat,
      );
      crown.position.set(cx, bh * 1.22 + 0.4, cz);
      const spireGeo = new THREE.CylinderGeometry(0.12, 0.45, 14, 8);
      const spire = new THREE.Mesh(spireGeo, steelMat);
      spire.position.set(cx, bh * 1.22 + 7, cz);
      group.add(crown, spire);
      disposables.push(crownGeo, spireGeo);
    } else if (b.landmarkKind === 'METRO_PRECINCT') {
      const dishPts = [
        new THREE.Vector2(0.05, 0),
        new THREE.Vector2(1.4, 0.35),
        new THREE.Vector2(2.3, 1.1),
      ];
      const dishGeo = new THREE.LatheGeometry(dishPts, 16);
      radarDish = new THREE.Group();
      radarDish.position.set(cx, bh * 1.22 + 2.2, cz);
      const dish = new THREE.Mesh(dishGeo, steelMat);
      dish.rotation.x = Math.PI * 0.25;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), crimsonNeonMat);
      beacon.position.y = 1.6;
      radarDish.add(dish, beacon);
      group.add(radarDish);
      disposables.push(dishGeo, beacon.geometry);
    }
  }

  // 8. Instanced Streetlamps + Warm Ground Light Pools + Yellow Safety Bollards
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6);
  const bulbGeo = new THREE.BoxGeometry(0.9, 0.22, 0.35);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 2.0,
  });
  const poolGeo = new THREE.PlaneGeometry(11, 11);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.lampPoolMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.85, 8);

  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, city.lamps.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, city.lamps.length);
  const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, city.lamps.length);
  const bollardInst = new THREE.InstancedMesh(bollardGeo, amberNeonMat, city.lamps.length);

  city.lamps.forEach((lamp, i) => {
    const lx = toWorldX(lamp.x);
    const lz = toWorldZ(lamp.y);
    dummy.position.set(lx, 3.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx - 0.35, 6.1, lz - 0.35);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx - 1.2, 0.025, lz - 1.2);
    dummy.updateMatrix();
    poolInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + 1.4, 0.42, lz + 1.4);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poolInst.instanceMatrix.needsUpdate = true;
  bollardInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, bulbInst, poolInst, bollardInst);
  disposables.push(poleGeo, bulbGeo, bulbMat, poolGeo, poolMat, bollardGeo);

  // 9. Near Bank (Safe House) & Far Bank (Heliport) Extraction Pads
  const makeBankPad = (x: number, y: number, color: number): THREE.Mesh => {
    const padGroup = new THREE.Group();
    padGroup.position.set(toWorldX(x), 0.05, toWorldZ(y));
    const ringGeo = new THREE.RingGeometry(4.2, 5.4, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 2.2,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const pillarGeo = new THREE.CylinderGeometry(3.8, 4.4, 20, 20, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = 10;
    padGroup.add(ring, pillar);
    group.add(padGroup);
    disposables.push(ringGeo, ringMat, pillarGeo, pillarMat);
    return ring;
  };
  const nearRing = makeBankPad(city.safeHouse.x, city.safeHouse.y, 0x10b981);
  const farRing = makeBankPad(city.farBank.x, city.farBank.y, 0x38bdf8);

  // 10. Translucent Holographic Contract Beacons
  const beaconSlots: BeaconSlot[] = [];
  const bRingGeo = new THREE.TorusGeometry(2.2, 0.14, 10, 24);
  bRingGeo.rotateX(Math.PI / 2);
  const bInnerGeo = new THREE.TorusGeometry(1.3, 0.09, 8, 20);
  const bBeamGeo = new THREE.CylinderGeometry(0.18, 1.1, 16, 12, 1, true);
  disposables.push(bRingGeo, bInnerGeo, bBeamGeo);

  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(bRingGeo, mat);
    ring.position.y = 0.35;
    const innerRing = new THREE.Mesh(bInnerGeo, mat);
    innerRing.position.y = 2.1;
    const beam = new THREE.Mesh(bBeamGeo, beamMat);
    beam.position.y = 8;
    bg.add(ring, innerRing, beam);
    group.add(bg);
    beaconSlots.push({ group: bg, ring, innerRing, beam, mat, beamMat });
    disposables.push(mat, beamMat);
  }

  // 11. Articulated 3D NPCs & On-Foot Player
  const sharedParts = {
    torsoGeo: new THREE.BoxGeometry(0.38, 0.72, 0.56),
    headGeo: new THREE.SphereGeometry(0.19, 10, 10),
    limbGeo: new THREE.BoxGeometry(0.16, 0.62, 0.16),
    capGeo: new THREE.CylinderGeometry(0.21, 0.23, 0.14, 10),
    aoGeo: new THREE.PlaneGeometry(1.3, 1.3),
    skinMat: new THREE.MeshStandardMaterial({ color: 0xd6b49c, roughness: 0.75 }),
    pantsMat: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }),
  };
  sharedParts.aoGeo.rotateX(-Math.PI / 2);
  const npcAoMat = new THREE.MeshBasicMaterial({
    map: textures.contactAoMap,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  disposables.push(
    sharedParts.torsoGeo,
    sharedParts.headGeo,
    sharedParts.limbGeo,
    sharedParts.capGeo,
    sharedParts.aoGeo,
    sharedParts.skinMat,
    sharedParts.pantsMat,
    npcAoMat,
  );

  const npcPersons = new Map<string, ArticulatedPerson>();
  for (const n of npcs) {
    if (n.vehicleId) continue;
    const coat = n.role === 'INFORMANT' ? 0x065f46 : n.role === 'GUARD' ? 0x7f1d1d : 0x475569;
    const accent = n.role === 'INFORMANT' ? 0x10b981 : n.role === 'GUARD' ? 0xef4444 : 0x94a3b8;
    const person = createArticulatedPerson(
      coat,
      accent,
      n.role === 'GUARD',
      npcAoMat,
      sharedParts,
      disposables,
    );
    group.add(person.root);
    npcPersons.set(n.id, person);
  }

  const playerPerson = createArticulatedPerson(
    0x1e293b,
    0x38bdf8,
    false,
    npcAoMat,
    sharedParts,
    disposables,
  );
  playerPerson.root.visible = false;
  group.add(playerPerson.root);

  // 12. 3D Floating Waypoint Arrow pointing toward current mission target
  const arrowGroup = new THREE.Group();
  const arrowConeGeo = new THREE.ConeGeometry(0.45, 1.1, 4);
  arrowConeGeo.rotateX(Math.PI / 2);
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  const arrowMesh = new THREE.Mesh(arrowConeGeo, arrowMat);
  arrowGroup.add(arrowMesh);
  group.add(arrowGroup);
  disposables.push(arrowConeGeo, arrowMat);

  const animateStride = (p: ArticulatedPerson, speedPx: number, dt: number) => {
    if (speedPx > 5) {
      p.phase += dt * Math.min(12, speedPx * 0.08);
      const swing = Math.sin(p.phase) * 0.55;
      p.leftLeg.rotation.z = swing;
      p.rightLeg.rotation.z = -swing;
      p.leftArm.rotation.z = -swing * 0.8;
      p.rightArm.rotation.z = swing * 0.8;
    } else {
      p.leftLeg.rotation.z *= 0.85;
      p.rightLeg.rotation.z *= 0.85;
      p.leftArm.rotation.z *= 0.85;
      p.rightArm.rotation.z *= 0.85;
    }
  };

  return {
    group,
    radarDish,
    updateDynamic: (state: GameState, dt: number) => {
      if (radarDish) {
        radarDish.rotation.y += dt * 1.1;
      }

      const pulse = 1 + Math.sin(state.simTime * 4) * 0.06;
      nearRing.scale.set(pulse, pulse, 1);
      farRing.scale.set(pulse, pulse, 1);

      state.contracts.forEach((c, idx) => {
        const slot = beaconSlots[idx];
        if (!slot) return;
        if (c.status === 'COMPLETED' || c.status === 'EXTRACTED') {
          slot.group.visible = false;
          return;
        }
        slot.group.visible = true;
        const pos = c.status === 'ACTIVE' ? c.objectivePos : c.pickupPos;
        slot.group.position.set(toWorldX(pos.x), 0, toWorldZ(pos.y));
        const col = c.status === 'ACTIVE' ? 0x38bdf8 : 0xf59e0b;
        slot.mat.color.setHex(col);
        slot.mat.emissive.setHex(col);
        slot.beamMat.color.setHex(col);
        slot.innerRing.rotation.y = state.simTime * 2.2 + idx;
        slot.innerRing.rotation.x = Math.sin(state.simTime * 1.6 + idx) * 0.45;
      });

      for (const npc of state.npcs) {
        const p = npcPersons.get(npc.id);
        if (!p) continue;
        p.root.position.set(toWorldX(npc.x), 0, toWorldZ(npc.y));
        p.root.rotation.y = toWorldYaw(npc.angle);
        animateStride(p, Math.hypot(npc.vx, npc.vy), dt);
      }

      if (!state.player.inVehicleId) {
        playerPerson.root.visible = true;
        playerPerson.root.position.set(toWorldX(state.player.x), 0, toWorldZ(state.player.y));
        playerPerson.root.rotation.y = toWorldYaw(state.player.angle);
        animateStride(playerPerson, Math.hypot(state.player.vx, state.player.vy), dt);
      } else {
        playerPerson.root.visible = false;
      }

      // Update 3D floating waypoint arrow above player toward active goal
      const activeC = state.contracts.find((c) => c.id === state.activeContractId);
      const goalPos = activeC
        ? activeC.status === 'EXTRACTED'
          ? state.city.safeHouse
          : activeC.objectivePos
        : state.contracts.find((c) => c.status === 'AVAILABLE')?.pickupPos ?? state.city.safeHouse;
      const gx = toWorldX(goalPos.x);
      const gz = toWorldZ(goalPos.y);
      const pxW = toWorldX(state.player.x);
      const pzW = toWorldZ(state.player.y);
      arrowGroup.position.set(pxW, 2.75 + Math.sin(state.simTime * 4) * 0.12, pzW);
      arrowGroup.lookAt(gx, 2.75, gz);
      arrowMat.color.setHex(
        activeC?.status === 'EXTRACTED'
          ? 0x10b981
          : activeC?.status === 'ACTIVE'
            ? 0x38bdf8
            : 0xf59e0b,
      );
      arrowMat.emissive.copy(arrowMat.color);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
