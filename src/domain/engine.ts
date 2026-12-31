import { createCityMap, getDistrictAt } from './city.ts';
import { LIVE_WIRE_CONFIG } from './config.ts';
import { createInitialContracts } from './contracts.ts';
import { planCopGoal } from './goap.ts';
import { updateNpcMemory } from './memory.ts';
import { clamp, dist, normalizeAngle, resolveCircleBuildings, stepOnFootPhysics, stepVehiclePhysics } from './physics.ts';
import { propagateRumors } from './rumor.ts';
import type {
  GameState,
  InputState,
  InteractionPrompt,
  NPC,
  ScannerMessage,
  Vehicle,
} from './types.ts';

function pushScanner(state: GameState, unit: string, text: string, severity: ScannerMessage['severity']): void {
  const last = state.scanner[0];
  if (last && last.text === text && state.simTime - last.time < 4) return;
  state.scanner.unshift({
    id: `sc-${Math.round(state.simTime * 100)}-${state.scanner.length}`,
    time: state.simTime,
    unit,
    text,
    severity,
  });
  if (state.scanner.length > 8) {
    state.scanner.length = 8;
  }
  state.audioEvents.push('SCANNER_CHIRP');
}

function createInitialNpcs(vehicles: Vehicle[]): NPC[] {
  const makeNpc = (
    id: string,
    name: string,
    role: NPC['role'],
    x: number,
    y: number,
    waypoints: Array<{ x: number; y: number }>,
    vehicleId: string | null = null,
  ): NPC => ({
    id,
    name,
    role,
    district: getDistrictAt({ x, y }),
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    visionRange: role === 'COP' ? 320 : role === 'GUARD' ? 270 : 220,
    visionFovRad: role === 'COP' ? Math.PI * 0.75 : Math.PI * 0.65,
    patrolWaypoints: waypoints,
    patrolIndex: 0,
    vehicleId,
    memory: {
      trust: role === 'INFORMANT' ? 0.45 : 0.2,
      fear: 0,
      suspicion: 0,
      lastSeenPos: null,
      lastSeenVehicleColor: null,
      lastSeenAt: -999,
      bribedUntil: -999,
    },
    goap: {
      goal: 'PATROL',
      targetPos: waypoints[0] ?? { x, y },
      planSteps: ['FollowSectorRoute', 'MaintainVisualSweep'],
      cost: 4.0,
      hasLineOfSight: false,
    },
    dialoguePrompt:
      role === 'INFORMANT'
        ? 'Keep my pockets warm ($300) and I will misdirect Precinct dispatch.'
        : role === 'WITNESS'
          ? 'Just passing through. Dont give me a reason to call Metro.'
          : 'Restricted sector. Keep moving.',
  });

  const patrolCars = vehicles.filter((v) => v.kind === 'PATROL');

  return [
    makeNpc('npc-w1', 'J. MERCER', 'WITNESS', 520, 620, [
      { x: 450, y: 450 },
      { x: 750, y: 450 },
      { x: 750, y: 750 },
      { x: 450, y: 750 },
    ]),
    makeNpc('npc-w2', 'N. KOWALSKI', 'WITNESS', 1350, 600, [
      { x: 1350, y: 450 },
      { x: 1650, y: 450 },
      { x: 1650, y: 750 },
    ]),
    makeNpc('npc-i1', 'KOJI SATO', 'INFORMANT', 1050, 450, [
      { x: 1050, y: 450 },
      { x: 1050, y: 750 },
    ]),
    makeNpc('npc-i2', 'MAREN VANCE', 'INFORMANT', 450, 1050, [
      { x: 450, y: 1050 },
      { x: 750, y: 1050 },
    ]),
    makeNpc('npc-g1', 'SEC-ALPHA', 'GUARD', 750, 450, [
      { x: 750, y: 450 },
      { x: 750, y: 750 },
    ]),
    makeNpc('npc-g2', 'SEC-BRAVO', 'GUARD', 1050, 1050, [
      { x: 1050, y: 1050 },
      { x: 1050, y: 1350 },
    ]),
    makeNpc(
      'npc-cop1',
      'UNIT-01',
      'COP',
      750,
      750,
      [
        { x: 750, y: 750 },
        { x: 750, y: 450 },
        { x: 450, y: 450 },
        { x: 450, y: 750 },
      ],
      patrolCars[0]?.id ?? null,
    ),
    makeNpc(
      'npc-cop2',
      'UNIT-02',
      'COP',
      1650,
      750,
      [
        { x: 1650, y: 750 },
        { x: 1350, y: 750 },
        { x: 1350, y: 450 },
        { x: 1650, y: 450 },
      ],
      patrolCars[1]?.id ?? null,
    ),
    makeNpc(
      'npc-cop3',
      'UNIT-03',
      'COP',
      1650,
      1350,
      [
        { x: 1650, y: 1350 },
        { x: 1350, y: 1350 },
        { x: 1350, y: 1050 },
        { x: 1650, y: 1050 },
      ],
      patrolCars[2]?.id ?? null,
    ),
    makeNpc(
      'npc-cop4',
      'UNIT-04',
      'COP',
      1050,
      1350,
      [
        { x: 1050, y: 1350 },
        { x: 750, y: 1350 },
        { x: 750, y: 1050 },
        { x: 1050, y: 1050 },
      ],
      patrolCars[3]?.id ?? null,
    ),
  ];
}

export function createInitialState(): GameState {
  const city = createCityMap();
  const vehicles: Vehicle[] = [
    {
      id: 'veh-player',
      x: 450,
      y: 750,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      angularVelocity: 0,
      color: 'AMBER',
      kind: 'PLAYER_CAR',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: true,
    },
    {
      id: 'veh-spare-1',
      x: 1350,
      y: 750,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      color: 'COBALT',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-spare-2',
      x: 450,
      y: 1350,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      color: 'CRIMSON',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-patrol-1',
      x: 750,
      y: 750,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      color: 'OBSIDIAN',
      kind: 'PATROL',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-patrol-2',
      x: 1650,
      y: 750,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      angularVelocity: 0,
      color: 'OBSIDIAN',
      kind: 'PATROL',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-patrol-3',
      x: 1650,
      y: 1350,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      angularVelocity: 0,
      color: 'OBSIDIAN',
      kind: 'PATROL',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-patrol-4',
      x: 1050,
      y: 1350,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      color: 'OBSIDIAN',
      kind: 'PATROL',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-traffic-1',
      x: 472,
      y: 350,
      vx: 0,
      vy: 0,
      angle: Math.PI / 2,
      angularVelocity: 0,
      color: 'COBALT',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-traffic-2',
      x: 1050,
      y: 428,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      color: 'CRIMSON',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-traffic-3',
      x: 1628,
      y: 1050,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      angularVelocity: 0,
      color: 'AMBER',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
    {
      id: 'veh-traffic-4',
      x: 750,
      y: 1072,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      angularVelocity: 0,
      color: 'OBSIDIAN',
      kind: 'CIVIC',
      drifting: false,
      steerInput: 0,
      steerAngle: 0,
      isBraking: false,
      isTurbo: false,
      isAccelerating: false,
      turbo: 100,
      health: 100,
      occupiedByPlayer: false,
    },
  ];

  const npcs = createInitialNpcs(vehicles);

  return {
    simTime: 0,
    runStatus: 'PLAYING',
    peakHeat: 0,
    liveWireElapsed: 0,
    liveWireMultiplier: 1,
    lastRunSummary: null,
    city,
    player: {
      x: 450,
      y: 750,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      inVehicleId: 'veh-player',
      cash: 600,
      carriedLoot: 0,
      wantedHeat: 0,
      heatScore: 0,
      lastKnownPlayerPos: null,
      lastKnownVehicleColor: null,
      health: 100,
      bustedTimer: 0,
    },
    vehicles,
    npcs,
    rumorEdges: [],
    skidMarks: [],
    contracts: createInitialContracts(),
    activeContractId: null,
    scanner: [
      {
        id: 'sc-init',
        time: 0,
        unit: 'DISPATCH',
        text: 'ALL UNITS: Sector grid nominal. Drive to Pier 9 (North) to initiate contract.',
        severity: 'INFO',
      },
    ],
    telemetryEnabled: false,
    activePrompt: null,
    lastEventBanner: null,
    lastEventTimer: 0,
    completedContractCount: 0,
    audioEvents: [],
  };
}

function stepAiMovement(npc: NPC, state: GameState, dt: number): void {
  const target = npc.goap.targetPos;
  const dx = target.x - npc.x;
  const dy = target.y - npc.y;
  const d = Math.hypot(dx, dy);

  const desiredAngle = d > 4 ? Math.atan2(dy, dx) : npc.angle;
  const diff = normalizeAngle(desiredAngle - npc.angle);
  npc.angle = normalizeAngle(npc.angle + clamp(diff, -4.5 * dt, 4.5 * dt));

  const patrolVehicle = npc.vehicleId
    ? state.vehicles.find((v) => v.id === npc.vehicleId) ?? null
    : null;

  if (patrolVehicle && !patrolVehicle.occupiedByPlayer) {
    const speedLimit =
      npc.goap.goal === 'PURSUIT'
        ? 390
        : npc.goap.goal === 'FLANK' || npc.goap.goal === 'ROADBLOCK'
          ? 340
          : npc.goap.goal === 'INVESTIGATE'
            ? 250
            : 155;

    const shouldMove = d > 28;
    const angleDiff = Math.abs(normalizeAngle(desiredAngle - patrolVehicle.angle));
    const steerLeft = normalizeAngle(desiredAngle - patrolVehicle.angle) < -0.12;
    const steerRight = normalizeAngle(desiredAngle - patrolVehicle.angle) > 0.12;

    const res = stepVehiclePhysics(
      patrolVehicle,
      {
        up: shouldMove && angleDiff < Math.PI * 0.65,
        down: shouldMove && angleDiff >= Math.PI * 0.65,
        left: steerLeft,
        right: steerRight,
        handbrake: false,
        turbo: npc.goap.goal === 'PURSUIT' && Math.hypot(patrolVehicle.vx, patrolVehicle.vy) < speedLimit,
      },
      dt,
      state.city,
    );

    // Advance patrol waypoint for vehicle cops so they never orbit/spin at one waypoint!
    if (d < 46 && npc.goap.goal === 'PATROL' && npc.patrolWaypoints.length > 0) {
      npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolWaypoints.length;
    }

    const curSpeed = Math.hypot(patrolVehicle.vx, patrolVehicle.vy);
    if (curSpeed > speedLimit) {
      patrolVehicle.vx = (patrolVehicle.vx / curSpeed) * speedLimit;
      patrolVehicle.vy = (patrolVehicle.vy / curSpeed) * speedLimit;
    }

    if (res.skidMark) {
      state.skidMarks.push(res.skidMark);
    }

    npc.x = patrolVehicle.x;
    npc.y = patrolVehicle.y;
    npc.vx = patrolVehicle.vx;
    npc.vy = patrolVehicle.vy;
    npc.angle = patrolVehicle.angle;
  } else {
    // On-foot NPC movement
    const speed = npc.role === 'COP' ? 145 : npc.role === 'GUARD' ? 95 : 58;
    if (d > 16) {
      npc.vx = Math.cos(npc.angle) * speed;
      npc.vy = Math.sin(npc.angle) * speed;
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      const resolved = resolveCircleBuildings(
        npc.x,
        npc.y,
        10,
        state.city.buildings,
        state.city.width,
        state.city.height,
      );
      npc.x = resolved.x;
      npc.y = resolved.y;
    } else {
      npc.vx = 0;
      npc.vy = 0;
      if (npc.patrolWaypoints.length > 0) {
        npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolWaypoints.length;
      }
    }
  }

  npc.district = getDistrictAt(npc);
}

function computeActivePrompt(state: GameState): InteractionPrompt | null {
  const { player, city, contracts, npcs, vehicles } = state;
  const liveLoot = Math.round(player.carriedLoot * state.liveWireMultiplier);

  // 1a. Near Bank (Safe House) deposit
  if (player.carriedLoot > 0 && dist(player, city.safeHouse) < city.safeHouse.radius + 28) {
    return {
      kind: 'SAFEHOUSE',
      targetId: 'safehouse',
      label: '[E] NEAR BANK — SAFE HOUSE',
      sublabel: `Bank $${liveLoot.toLocaleString()} (${state.liveWireMultiplier.toFixed(2)}x)`,
    };
  }

  // 1b. Far Bank (Harbor Heliport) deposit with +35% bonus
  if (player.carriedLoot > 0 && dist(player, city.farBank) < city.farBank.radius + 28) {
    const farLoot = Math.round(liveLoot * LIVE_WIRE_CONFIG.farBankBonus);
    return {
      kind: 'SAFEHOUSE',
      targetId: 'farbank',
      label: '[E] FAR BANK — HELIPORT (+35%)',
      sublabel: `Bank $${farLoot.toLocaleString()} (${state.liveWireMultiplier.toFixed(2)}x + 35% risk bonus)`,
    };
  }

  // 2. Contract objective hack
  const activeContract = contracts.find((c) => c.id === state.activeContractId);
  if (activeContract && activeContract.status === 'ACTIVE') {
    if (dist(player, activeContract.objectivePos) < 75) {
      return {
        kind: 'CONTRACT_HACK',
        targetId: activeContract.id,
        label: `EXTRACTING: ${activeContract.title}`,
        sublabel: `Hold position (${Math.round(activeContract.hackProgress * 100)}%)`,
      };
    }
  }

  // 3. Available contract pickup
  for (const c of contracts) {
    if (c.status === 'AVAILABLE' && dist(player, c.pickupPos) < 75) {
      return {
        kind: 'CONTRACT_START',
        targetId: c.id,
        label: `[E] ACCEPT: ${c.title}`,
        sublabel: `Payout $${c.payout.toLocaleString()} // ${c.fixerName}`,
      };
    }
  }

  // 4. Nearby Informant or Witness to bribe
  for (const npc of npcs) {
    if ((npc.role === 'INFORMANT' || npc.role === 'WITNESS') && dist(player, npc) < 70) {
      const bribeCost = 300;
      return {
        kind: 'NPC',
        targetId: npc.id,
        label: `[E] BRIBE ${npc.name} ($${bribeCost})`,
        sublabel: `Trust ${(npc.memory.trust * 100).toFixed(0)}% | Suspicion ${(npc.memory.suspicion * 100).toFixed(0)}%`,
        canAffordBribe: player.cash >= bribeCost,
        bribeCost,
      };
    }
  }

  // 5. Nearby vehicle if on foot
  if (!player.inVehicleId) {
    for (const v of vehicles) {
      if (v.kind !== 'PATROL' && dist(player, v) < 55) {
        return {
          kind: 'VEHICLE',
          targetId: v.id,
          label: `[F] ENTER ${v.color} COUPE`,
          sublabel: 'Vehicle ready',
        };
      }
    }
  }

  return null;
}

export function stepSimulation(state: GameState, input: InputState, rawDt: number): void {
  if (state.runStatus !== 'PLAYING') {
    state.audioEvents.length = 0;
    return;
  }
  const dt = clamp(rawDt, 0.001, 0.05);
  state.simTime += dt;
  state.audioEvents.length = 0;

  if (state.lastEventTimer > 0) {
    state.lastEventTimer = Math.max(0, state.lastEventTimer - dt);
    if (state.lastEventTimer === 0) state.lastEventBanner = null;
  }

  if (input.telemetryTogglePressed) {
    state.telemetryEnabled = !state.telemetryEnabled;
  }

  const { player, vehicles, city } = state;

  // Toggle enter/exit vehicle
  if (input.vehicleTogglePressed) {
    if (player.inVehicleId) {
      const curVeh = vehicles.find((v) => v.id === player.inVehicleId);
      if (curVeh) {
        curVeh.occupiedByPlayer = false;
        player.x = curVeh.x + Math.cos(curVeh.angle + Math.PI / 2) * 26;
        player.y = curVeh.y + Math.sin(curVeh.angle + Math.PI / 2) * 26;
        player.vx = 0;
        player.vy = 0;
      }
      player.inVehicleId = null;
    } else {
      const nearest = vehicles.find((v) => v.kind !== 'PATROL' && dist(player, v) < 60);
      if (nearest) {
        nearest.occupiedByPlayer = true;
        player.inVehicleId = nearest.id;
      }
    }
  }

  // Player movement
  const activeVeh = player.inVehicleId
    ? vehicles.find((v) => v.id === player.inVehicleId) ?? null
    : null;

  if (activeVeh) {
    const res = stepVehiclePhysics(activeVeh, input, dt, city);
    player.x = activeVeh.x;
    player.y = activeVeh.y;
    player.vx = activeVeh.vx;
    player.vy = activeVeh.vy;
    player.angle = activeVeh.angle;
    if (res.skidMark) state.skidMarks.push(res.skidMark);
    if (res.emittedDriftCue) state.audioEvents.push('DRIFT');
    if (res.collidedImpact) state.audioEvents.push('IMPACT');
  } else {
    stepOnFootPhysics(player, input, dt, city);
  }

  // Decay skid marks
  for (let i = state.skidMarks.length - 1; i >= 0; i--) {
    const s = state.skidMarks[i];
    if (!s) continue;
    s.alpha -= 0.04 * dt;
    if (s.alpha <= 0) state.skidMarks.splice(i, 1);
  }
  if (state.skidMarks.length > 260) {
    state.skidMarks.splice(0, state.skidMarks.length - 260);
  }

  // Update NPC memory & line of sight
  let anyCopSeesPlayer = false;
  for (const npc of state.npcs) {
    const sees = updateNpcMemory(npc, player, vehicles, city.buildings, state.simTime, dt);
    if (sees && (npc.role === 'COP' || npc.role === 'GUARD')) {
      anyCopSeesPlayer = true;
      player.lastKnownPlayerPos = { x: player.x, y: player.y };
      player.lastKnownVehicleColor = activeVeh ? activeVeh.color : null;
    }
  }

  // Rumor propagation across graph
  const rumorRes = propagateRumors(state.npcs, state.rumorEdges, state.simTime, dt);
  for (const d of rumorRes.newDispatches) {
    pushScanner(state, d.unit, d.text, d.severity);
  }

  // Live Wire multiplier & trace escalation while carrying hot loot
  if (player.carriedLoot > 0) {
    state.liveWireElapsed += dt;
    const progress = clamp(state.liveWireElapsed / LIVE_WIRE_CONFIG.rampSeconds, 0, 1);
    state.liveWireMultiplier =
      LIVE_WIRE_CONFIG.minMultiplier +
      (LIVE_WIRE_CONFIG.maxMultiplier - LIVE_WIRE_CONFIG.minMultiplier) * progress;
    player.heatScore = clamp(
      player.heatScore + LIVE_WIRE_CONFIG.traceRisePerSec * dt,
      0,
      500,
    );
  } else {
    state.liveWireElapsed = 0;
    state.liveWireMultiplier = 1;
  }

  // Heat calculation & decay
  if (anyCopSeesPlayer && (player.carriedLoot > 0 || player.heatScore > 20)) {
    player.heatScore = clamp(player.heatScore + 28 * dt, 0, 500);
  } else if (!anyCopSeesPlayer && player.carriedLoot === 0) {
    player.heatScore = clamp(player.heatScore - 16 * dt, 0, 500);
    if (player.heatScore < 10) {
      player.lastKnownPlayerPos = null;
    }
  }
  player.wantedHeat = Math.min(5, Math.floor(player.heatScore / 95));
  if (player.wantedHeat > state.peakHeat) {
    state.peakHeat = player.wantedHeat;
  }

  // GOAP Police AI planning & movement
  const cops = state.npcs.filter((n) => n.role === 'COP');
  for (const cop of cops) {
    const prevGoal = cop.goap.goal;
    cop.goap = planCopGoal(cop, player, cops, city);
    if (cop.goap.goal !== prevGoal && cop.goap.goal !== 'PATROL') {
      pushScanner(
        state,
        cop.name,
        `Switching to ${cop.goap.goal} (${cop.goap.planSteps[0] ?? 'Engage'})`,
        cop.goap.goal === 'PURSUIT' ? 'ALERT' : 'WARN',
      );
    }
  }

  for (const npc of state.npcs) {
    stepAiMovement(npc, state, dt);
  }

  // Ambient civilian street traffic cruising cleanly along road corridors (no spinning in place)
  for (const v of state.vehicles) {
    if (!v.id.startsWith('veh-traffic-') || v.occupiedByPlayer) continue;
    const nearPlayer = dist(v, player) < 75;
    const outOfBounds = v.x < 185 || v.x > city.width - 185 || v.y < 185 || v.y > city.height - 185;
    if (outOfBounds) {
      // Snap cleanly back onto inward direction once instead of spinning every frame
      const toCenterAngle = Math.atan2(city.height / 2 - v.y, city.width / 2 - v.x);
      v.angle = Math.round(toCenterAngle / (Math.PI / 2)) * (Math.PI / 2);
      v.x = clamp(v.x, 195, city.width - 195);
      v.y = clamp(v.y, 195, city.height - 195);
      v.vx = Math.cos(v.angle) * 60;
      v.vy = Math.sin(v.angle) * 60;
      continue;
    }

    const res = stepVehiclePhysics(
      v,
      {
        up: !nearPlayer,
        down: nearPlayer,
        left: false,
        right: false,
        handbrake: false,
        turbo: false,
      },
      dt,
      city,
    );
    const curSpd = Math.hypot(v.vx, v.vy);
    if (curSpd > 140) {
      v.vx = (v.vx / curSpd) * 140;
      v.vy = (v.vy / curSpd) * 140;
    }
    if (res.collidedImpact) {
      v.angle = normalizeAngle(v.angle + Math.PI / 2);
      v.vx = 0;
      v.vy = 0;
    }
  }

  // Siren audio pulse when cops are pursuing
  if (player.wantedHeat >= 1 && Math.floor(state.simTime * 2) !== Math.floor((state.simTime - dt) * 2)) {
    state.audioEvents.push('SIREN_PULSE');
  }

  // Contract objective hacking
  const activeContract = state.contracts.find((c) => c.id === state.activeContractId);
  if (activeContract && activeContract.status === 'ACTIVE') {
    if (dist(player, activeContract.objectivePos) < 75) {
      activeContract.hackProgress = clamp(activeContract.hackProgress + 0.42 * dt, 0, 1);
      if (Math.floor(state.simTime * 5) !== Math.floor((state.simTime - dt) * 5)) {
        state.audioEvents.push('HACK_TICK');
      }
      if (activeContract.hackProgress >= 1) {
        activeContract.status = 'EXTRACTED';
        player.carriedLoot += activeContract.payout;
        player.heatScore = clamp(player.heatScore + activeContract.heatImpact, 0, 500);
        player.wantedHeat = Math.min(5, Math.floor(player.heatScore / 95));
  if (player.wantedHeat > state.peakHeat) {
    state.peakHeat = player.wantedHeat;
  }
        player.lastKnownPlayerPos = { x: player.x, y: player.y };
        state.lastEventBanner = `PAYLOAD EXTRACTED: $${activeContract.payout.toLocaleString()} — REACH SAFE HOUSE!`;
        state.lastEventTimer = 5;
        state.audioEvents.push('CONTRACT_OK');
        pushScanner(
          state,
          'DISPATCH',
          `ALARM TRIGGERED: ${activeContract.title} breached! All units converge.`,
          'ALERT',
        );
      }
    }
  }

  // Auto-bank at Safe House when heat is low or on [E]
  state.activePrompt = computeActivePrompt(state);
  if (input.interactPressed && state.activePrompt) {
    const p = state.activePrompt;
    if (p.kind === 'CONTRACT_START') {
      const target = state.contracts.find((c) => c.id === p.targetId);
      if (target) {
        for (const c of state.contracts) {
          if (c.status === 'ACTIVE') c.status = 'AVAILABLE';
        }
        target.status = 'ACTIVE';
        target.hackProgress = 0;
        state.activeContractId = target.id;
        state.lastEventBanner = `CONTRACT ACCEPTED: ${target.title}`;
        state.lastEventTimer = 3.5;
        state.audioEvents.push('CONTRACT_OK');
      }
    } else if (p.kind === 'SAFEHOUSE') {
      const bankKind = p.targetId === 'farbank' ? 'FAR' : 'NEAR';
      const mult = state.liveWireMultiplier;
      const bankBonus = bankKind === 'FAR' ? LIVE_WIRE_CONFIG.farBankBonus : 1;
      const banked = Math.round(player.carriedLoot * mult * bankBonus);
      player.cash += banked;
      player.carriedLoot = 0;
      player.heatScore = 0;
      player.wantedHeat = 0;
      player.lastKnownPlayerPos = null;
      state.liveWireElapsed = 0;
      state.liveWireMultiplier = 1;
      const completedTitle = activeContract?.title ?? 'SYNDICATE CONTRACT';
      if (activeContract && activeContract.status === 'EXTRACTED') {
        activeContract.status = 'COMPLETED';
        state.completedContractCount += 1;
        state.activeContractId = null;
      }
      state.runStatus = 'WON';
      state.lastRunSummary = {
        outcome: 'WON',
        contractTitle: completedTitle,
        payout: banked,
        multiplier: Number((mult * bankBonus).toFixed(2)),
        bankKind,
        elapsedSec: Math.round(state.simTime),
        peakHeat: state.peakHeat,
      };
      state.lastEventBanner = `BANKED $${banked.toLocaleString()} AT ${bankKind === 'FAR' ? 'FAR HELIPORT' : 'SAFE HOUSE'}`;
      state.lastEventTimer = 4;
      state.audioEvents.push('CONTRACT_OK');
    } else if (p.kind === 'NPC') {
      const npc = state.npcs.find((n) => n.id === p.targetId);
      if (npc && player.cash >= 300) {
        player.cash -= 300;
        npc.memory.trust = 0.95;
        npc.memory.suspicion = 0;
        npc.memory.fear = 0;
        npc.memory.lastSeenPos = null;
        npc.memory.bribedUntil = state.simTime + 45;
        state.lastEventBanner = `BRIBED ${npc.name} — RUMOR CHANNEL SILENCED`;
        state.lastEventTimer = 3.5;
        state.audioEvents.push('BRIBE_OK');
      }
    }
  }

  // Busted check
  const speed = Math.hypot(player.vx, player.vy);
  const pinnedByCop = cops.some((c) => c.goap.goal === 'PURSUIT' && dist(c, player) < 34);
  if (player.wantedHeat >= 1 && pinnedByCop && speed < 45) {
    player.bustedTimer += dt;
    if (player.bustedTimer >= 1.8) {
      const lostLoot = player.carriedLoot;
      const bustedTitle = activeContract?.title ?? 'STREET PATROL';
      player.bustedTimer = 0;
      player.carriedLoot = 0;
      player.heatScore = 0;
      player.wantedHeat = 0;
      player.lastKnownPlayerPos = null;
      if (activeContract && (activeContract.status === 'EXTRACTED' || activeContract.status === 'ACTIVE')) {
        activeContract.status = 'AVAILABLE';
        activeContract.hackProgress = 0;
        state.activeContractId = null;
      }
      state.runStatus = 'BUSTED';
      state.lastRunSummary = {
        outcome: 'BUSTED',
        contractTitle: bustedTitle,
        payout: Math.round(lostLoot * state.liveWireMultiplier),
        multiplier: Number(state.liveWireMultiplier.toFixed(2)),
        elapsedSec: Math.round(state.simTime),
        peakHeat: state.peakHeat,
      };
      state.lastEventBanner = 'BUSTED — LOOT SEIZED BY METRO PRECINCT.';
      state.lastEventTimer = 4.5;
      state.audioEvents.push('BUSTED');
      pushScanner(state, 'DISPATCH', 'Suspect apprehended. Returning units to sector patrol.', 'INFO');
    }
  } else {
    player.bustedTimer = Math.max(0, player.bustedTimer - dt * 1.5);
  }
}
