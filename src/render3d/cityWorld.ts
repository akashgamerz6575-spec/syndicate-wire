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
  beam: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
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

  // 1. Harbor ocean plane surrounding the Docks waterfront
  const waterGeo = new THREE.PlaneGeometry(worldW + 420, worldH + 420);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x071320,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(worldW / 2, -0.45, worldH / 2);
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
    metalness: 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(worldW / 2, 0, worldH / 2);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // 3. Instanced dashed lane dividers along roadXs & roadYs
  const dashGeo = new THREE.PlaneGeometry(0.28, 2.2);
  dashGeo.rotateX(-Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.55,
  });
  const dashMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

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

  // 4. Sidewalk plinths & district-batched buildings (InstancedMesh)
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.88,
    metalness: 0.05,
  });
  const sidewalkInst = new THREE.InstancedMesh(unitBoxGeo, sidewalkMat, city.buildings.length);
  sidewalkInst.receiveShadow = true;

  const byDistrict: Record<DistrictId, Building[]> = {
    DOCKS: [],
    NEON_STRIP: [],
    FINANCIAL_CORE: [],
    PRECINCT: [],
  };

  city.buildings.forEach((b, idx) => {
    byDistrict[b.district].push(b);
    const bw = b.w * WORLD_SCALE;
    const bd = b.h * WORLD_SCALE;
    const cx = toWorldX(b.x + b.w / 2);
    const cz = toWorldZ(b.y + b.h / 2);
    dummy.position.set(cx, 0.14, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bw + 1.4, 0.28, bd + 1.4);
    dummy.updateMatrix();
    sidewalkInst.setMatrixAt(idx, dummy.matrix);
  });
  sidewalkInst.instanceMatrix.needsUpdate = true;
  group.add(sidewalkInst);
  disposables.push(unitBoxGeo, sidewalkMat);

  // District batched towers + upper setbacks
  const districtBaseH: Record<DistrictId, number> = {
    DOCKS: 10,
    NEON_STRIP: 18,
    FINANCIAL_CORE: 28,
    PRECINCT: 15,
  };

  for (const distId of Object.keys(byDistrict) as DistrictId[]) {
    const list = byDistrict[distId];
    if (list.length === 0) continue;
    const fMaps = textures.facades[distId];
    const bMat = new THREE.MeshStandardMaterial({
      map: fMaps.map,
      roughnessMap: fMaps.roughnessMap,
      emissiveMap: fMaps.emissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: distId === 'NEON_STRIP' ? 1.35 : 0.95,
      roughness: 0.72,
      metalness: distId === 'FINANCIAL_CORE' ? 0.55 : 0.2,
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

      // Stepped architectural crown / rooftop penthouse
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

  // 5. Handcrafted District Landmarks (Pier 9 Gantry, Club Helios Neon Fin, Apex Spire, Precinct Radar)
  let radarDish: THREE.Group | null = null;
  const amberNeonMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const crimsonNeonMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.78,
  });
  disposables.push(amberNeonMat, cyanNeonMat, crimsonNeonMat, steelMat);

  // Shipping containers near Pier 9
  const containerGeo = new THREE.BoxGeometry(4.8, 2.2, 2.1);
  const containerMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.35 });
  const containerColors = [new THREE.Color(0xb45309), new THREE.Color(0x0369a1), new THREE.Color(0x374151)];
  const containerOffsets: Array<[number, number, number]> = [
    [toWorldX(630), 1.38, toWorldZ(495)],
    [toWorldX(630), 1.38, toWorldZ(515)],
    [toWorldX(630), 3.58, toWorldZ(505)],
    [toWorldX(860), 1.38, toWorldZ(495)],
  ];
  const containerInst = new THREE.InstancedMesh(containerGeo, containerMat, containerOffsets.length);
  containerInst.castShadow = true;
  containerInst.receiveShadow = true;
  containerOffsets.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, idx % 2 === 0 ? 0 : 0.08, 0);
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
      // Towering steel dockside Gantry Crane straddling Pier 9 Warehouse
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
      // Glowing cantilevered marquee collar + vertical neon blade
      const collarGeo = new THREE.BoxGeometry(bw + 1.8, 0.55, bd + 1.8);
      const collar = new THREE.Mesh(collarGeo, amberNeonMat);
      collar.position.set(cx, 7.2, cz);
      const bladeGeo = new THREE.BoxGeometry(0.5, 16, 2.2);
      const blade = new THREE.Mesh(bladeGeo, cyanNeonMat);
      blade.position.set(cx - bw / 2 - 0.8, 12, cz);
      group.add(collar, blade);
      disposables.push(collarGeo, bladeGeo);
    } else if (b.landmarkKind === 'APEX_TOWER' || b.landmarkKind === 'RESERVE_VAULT') {
      // Glass crown neon frame + spire mast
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
      // Rotating LatheGeometry radar dish on Precinct HQ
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

  // 6. Instanced Streetlamps at block corners
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6);
  const bulbGeo = new THREE.BoxGeometry(0.9, 0.22, 0.35);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 2.0,
  });
  const poleInst = new THREE.InstancedMesh(poleGeo, steelMat, city.lamps.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, city.lamps.length);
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
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, bulbInst);
  disposables.push(poleGeo, bulbGeo, bulbMat);

  // 7. Near Bank (Safe House) & Far Bank (Heliport) Extraction Pads
  const makeBankPad = (x: number, y: number, color: number): THREE.Mesh => {
    const padGroup = new THREE.Group();
    padGroup.position.set(toWorldX(x), 0.05, toWorldZ(y));
    const ringGeo = new THREE.RingGeometry(4.2, 5.4, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 2.4,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    const pillarGeo = new THREE.CylinderGeometry(3.8, 4.4, 24, 20, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = 12;
    padGroup.add(ring, pillar);
    group.add(padGroup);
    disposables.push(ringGeo, ringMat, pillarGeo, pillarMat);
    return ring;
  };
  const nearRing = makeBankPad(city.safeHouse.x, city.safeHouse.y, 0x10b981);
  const farRing = makeBankPad(city.farBank.x, city.farBank.y, 0x38bdf8);

  // 8. Contract Beacons Pool
  const beaconSlots: BeaconSlot[] = [];
  const bRingGeo = new THREE.TorusGeometry(2.2, 0.16, 10, 24);
  bRingGeo.rotateX(Math.PI / 2);
  const bBeamGeo = new THREE.CylinderGeometry(0.4, 1.4, 18, 12, 1, true);
  disposables.push(bRingGeo, bBeamGeo);

  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.4,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(bRingGeo, mat);
    ring.position.y = 0.6;
    const beam = new THREE.Mesh(bBeamGeo, beamMat);
    beam.position.y = 9;
    bg.add(ring, beam);
    group.add(bg);
    beaconSlots.push({ group: bg, ring, beam, mat, beamMat });
    disposables.push(mat, beamMat);
  }

  // 9. Articulated 3D NPCs & On-Foot Player
  const npcBodyGeo = new THREE.CapsuleGeometry(0.32, 0.85, 4, 10);
  const npcHeadGeo = new THREE.SphereGeometry(0.24, 10, 10);
  const npcAoGeo = new THREE.PlaneGeometry(1.4, 1.4);
  npcAoGeo.rotateX(-Math.PI / 2);
  const npcAoMat = new THREE.MeshBasicMaterial({
    map: textures.contactAoMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  disposables.push(npcBodyGeo, npcHeadGeo, npcAoGeo, npcAoMat);

  const npcMeshes = new Map<string, THREE.Group>();
  for (const n of npcs) {
    if (n.vehicleId) continue;
    const ng = new THREE.Group();
    const col = n.role === 'INFORMANT' ? 0x10b981 : n.role === 'GUARD' ? 0xef4444 : 0x94a3b8;
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: n.role === 'INFORMANT' ? 0x059669 : 0x000000,
      emissiveIntensity: 0.8,
      roughness: 0.6,
    });
    const body = new THREE.Mesh(npcBodyGeo, mat);
    body.position.y = 0.85;
    body.castShadow = true;
    const head = new THREE.Mesh(npcHeadGeo, mat);
    head.position.y = 1.65;
    const ao = new THREE.Mesh(npcAoGeo, npcAoMat);
    ao.position.y = 0.03;
    ng.add(body, head, ao);
    group.add(ng);
    npcMeshes.set(n.id, ng);
    disposables.push(mat);
  }

  // On-foot player mesh
  const playerFootGroup = new THREE.Group();
  const playerMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.0,
    roughness: 0.35,
  });
  const pBody = new THREE.Mesh(npcBodyGeo, playerMat);
  pBody.position.y = 0.85;
  pBody.castShadow = true;
  const pHead = new THREE.Mesh(npcHeadGeo, playerMat);
  pHead.position.y = 1.65;
  const pAo = new THREE.Mesh(npcAoGeo, npcAoMat);
  pAo.position.y = 0.03;
  playerFootGroup.add(pBody, pHead, pAo);
  playerFootGroup.visible = false;
  group.add(playerFootGroup);
  disposables.push(playerMat);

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
        slot.ring.position.y = 0.65 + Math.sin(state.simTime * 3 + idx) * 0.25;
      });

      for (const npc of state.npcs) {
        const m = npcMeshes.get(npc.id);
        if (!m) continue;
        m.position.set(toWorldX(npc.x), 0, toWorldZ(npc.y));
        m.rotation.y = toWorldYaw(npc.angle);
      }

      if (!state.player.inVehicleId) {
        playerFootGroup.visible = true;
        playerFootGroup.position.set(toWorldX(state.player.x), 0, toWorldZ(state.player.y));
        playerFootGroup.rotation.y = toWorldYaw(state.player.angle);
      } else {
        playerFootGroup.visible = false;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
