import { describe, expect, it } from 'vitest';
import { createCityMap, getDistrictAt } from '../city.ts';
import { createInitialState, stepSimulation } from '../engine.ts';
import { planCopGoal } from '../goap.ts';
import { hasLineOfSight } from '../memory.ts';
import { stepVehiclePhysics } from '../physics.ts';
import type { InputState } from '../types.ts';

function emptyInput(overrides: Partial<InputState> = {}): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    turbo: false,
    interactPressed: false,
    vehicleTogglePressed: false,
    telemetryTogglePressed: false,
    ...overrides,
  };
}

describe('SYNDICATE WIRE domain engine', () => {
  it('maps coordinates to the four city districts', () => {
    expect(getDistrictAt({ x: 300, y: 300 })).toBe('DOCKS');
    expect(getDistrictAt({ x: 1500, y: 300 })).toBe('NEON_STRIP');
    expect(getDistrictAt({ x: 300, y: 1200 })).toBe('FINANCIAL_CORE');
    expect(getDistrictAt({ x: 1500, y: 1200 })).toBe('PRECINCT');
  });

  it('produces different trajectories for straight acceleration vs handbrake drift', () => {
    const s1 = createInitialState();
    const s2 = createInitialState();

    for (let i = 0; i < 40; i++) {
      stepSimulation(s1, emptyInput({ up: true }), 0.016);
      stepSimulation(s2, emptyInput({ up: true, right: true, handbrake: true }), 0.016);
    }

    expect(s1.player.y).toBeLessThan(750);
    expect(s2.player.angle).not.toBeCloseTo(s1.player.angle, 2);
    expect(s2.skidMarks.length).toBeGreaterThan(0);
  });

  it('blocks NPC line of sight across city buildings', () => {
    const city = createCityMap();
    const building = city.buildings[0];
    expect(building).toBeDefined();
    if (!building) return;

    const leftOfBld = { x: building.x - 20, y: building.y + building.h / 2 };
    const rightOfBld = { x: building.x + building.w + 20, y: building.y + building.h / 2 };
    expect(hasLineOfSight(leftOfBld, rightOfBld, city.buildings)).toBe(false);

    // Clear road corridor along x = 450
    expect(hasLineOfSight({ x: 450, y: 400 }, { x: 450, y: 700 }, city.buildings)).toBe(true);
  });

  it('propagates rumors from a suspicious witness to a nearby cop', () => {
    const state = createInitialState();
    const witness = state.npcs.find((n) => n.role === 'WITNESS');
    const cop = state.npcs.find((n) => n.role === 'COP');
    expect(witness).toBeDefined();
    expect(cop).toBeDefined();
    if (!witness || !cop) return;

    witness.x = 500;
    witness.y = 500;
    witness.memory.suspicion = 0.85;
    witness.memory.lastSeenPos = { x: 450, y: 500 };
    witness.memory.lastSeenAt = state.simTime;
    witness.memory.lastSeenVehicleColor = 'AMBER';

    cop.x = 620;
    cop.y = 500;
    cop.memory.suspicion = 0;

    stepSimulation(state, emptyInput(), 0.016);

    expect(state.rumorEdges.length).toBeGreaterThan(0);
    expect(cop.memory.suspicion).toBeGreaterThan(0.3);
    expect(cop.memory.lastSeenPos).not.toBeNull();
  });

  it('plans GOAP goals from PATROL to INVESTIGATE, FLANK, and PURSUIT', () => {
    const state = createInitialState();
    const cops = state.npcs.filter((n) => n.role === 'COP');
    const cop0 = cops[0];
    const cop1 = cops[1];
    expect(cop0).toBeDefined();
    expect(cop1).toBeDefined();
    if (!cop0 || !cop1) return;

    // Default patrol
    expect(planCopGoal(cop0, state.player, cops, state.city).goal).toBe('PATROL');

    // Suspicion without LOS -> INVESTIGATE
    cop0.memory.suspicion = 0.6;
    cop0.memory.lastSeenPos = { x: 450, y: 600 };
    state.player.wantedHeat = 1;
    expect(planCopGoal(cop0, state.player, cops, state.city).goal).toBe('INVESTIGATE');

    // Direct LOS + heat -> PURSUIT, second cop -> FLANK
    cop0.goap.hasLineOfSight = true;
    state.player.wantedHeat = 2;
    state.player.lastKnownPlayerPos = { x: 450, y: 600 };
    cop0.goap = planCopGoal(cop0, state.player, cops, state.city);
    expect(cop0.goap.goal).toBe('PURSUIT');

    const cop1Plan = planCopGoal(cop1, state.player, cops, state.city);
    expect(cop1Plan.goal).toBe('FLANK');
  });

  it('completes a full contract loop: accept -> extract -> bank at safe house', () => {
    const state = createInitialState();
    const contract = state.contracts[0];
    expect(contract).toBeDefined();
    if (!contract) return;

    // Move player to contract pickup and accept
    state.player.x = contract.pickupPos.x;
    state.player.y = contract.pickupPos.y;
    const veh = state.vehicles.find((v) => v.id === state.player.inVehicleId);
    if (veh) {
      veh.x = contract.pickupPos.x;
      veh.y = contract.pickupPos.y;
    }

    stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);
    expect(contract.status).toBe('ACTIVE');

    // Move to objective and hold to extract
    if (veh) {
      veh.x = contract.objectivePos.x;
      veh.y = contract.objectivePos.y;
    }
    state.player.x = contract.objectivePos.x;
    state.player.y = contract.objectivePos.y;

    for (let i = 0; i < 65; i++) {
      stepSimulation(state, emptyInput(), 0.05);
    }
    expect(contract.status).toBe('EXTRACTED');
    expect(state.player.carriedLoot).toBe(contract.payout);

    // Move to safe house and bank
    if (veh) {
      veh.x = state.city.safeHouse.x;
      veh.y = state.city.safeHouse.y;
    }
    state.player.x = state.city.safeHouse.x;
    state.player.y = state.city.safeHouse.y;

    const prevCash = state.player.cash;
    stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);
    expect(contract.status).toBe('COMPLETED');
    expect(state.player.carriedLoot).toBe(0);
    expect(state.player.cash).toBeGreaterThanOrEqual(prevCash + contract.payout);
    expect(state.completedContractCount).toBe(1);
  });

  it('toggles telemetry inspector when TAB is pressed', () => {
    const state = createInitialState();
    expect(state.telemetryEnabled).toBe(false);
    stepSimulation(state, emptyInput({ telemetryTogglePressed: true }), 0.016);
    expect(state.telemetryEnabled).toBe(true);
  });

  it('brakes >= 30% shorter than baseline and stays consistent across 30 and 60 fps', () => {
    const measureStop = (dt: number) => {
      const city = createCityMap();
      city.buildings = [];
      city.width = 50000;
      city.height = 50000;
      const v = createInitialState().vehicles[0]!;
      v.x = 1000;
      v.y = 1000;
      v.angle = 0;
      for (let i = 0; i < Math.round(8 / dt); i++) {
        stepVehiclePhysics(v, { up: true, down: false, left: false, right: false, handbrake: false, turbo: false }, dt, city);
      }
      const startX = v.x;
      for (let i = 0; i < Math.round(5 / dt); i++) {
        stepVehiclePhysics(v, { up: false, down: true, left: false, right: false, handbrake: false, turbo: false }, dt, city);
        if (v.vx <= 0) break;
      }
      return v.x - startX;
    };

    const dist60 = measureStop(1 / 60);
    const dist30 = measureStop(1 / 30);
    expect(dist60).toBeLessThan(177.85 * 0.7);
    expect(Math.abs(dist60 - dist30)).toBeLessThan(12);
  });

  it('transitions to WON on safe house bank and BUSTED on cop arrest, and resets cleanly 5 times', () => {
    for (let run = 0; run < 5; run++) {
      const state = createInitialState();
      const contract = state.contracts[0]!;
      const veh = state.vehicles[0]!;
      state.player.x = contract.pickupPos.x;
      state.player.y = contract.pickupPos.y;
      veh.x = contract.pickupPos.x;
      veh.y = contract.pickupPos.y;
      stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);
      expect(contract.status).toBe('ACTIVE');

      if (run % 2 === 0) {
        // Win path
        state.player.x = contract.objectivePos.x;
        state.player.y = contract.objectivePos.y;
        veh.x = contract.objectivePos.x;
        veh.y = contract.objectivePos.y;
        for (let i = 0; i < 65; i++) stepSimulation(state, emptyInput(), 0.05);
        expect(contract.status).toBe('EXTRACTED');

        state.player.x = state.city.safeHouse.x;
        state.player.y = state.city.safeHouse.y;
        veh.x = state.city.safeHouse.x;
        veh.y = state.city.safeHouse.y;
        stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);
        expect(state.runStatus).toBe('WON');
        expect(state.lastRunSummary?.outcome).toBe('WON');
      } else {
        // Bust path
        state.player.heatScore = 250;
        state.player.wantedHeat = 2;
        state.player.lastKnownPlayerPos = { x: state.player.x, y: state.player.y };
        const cop = state.npcs.find((n) => n.role === 'COP')!;
        const patrolVeh = state.vehicles.find((v) => v.id === cop.vehicleId)!;
        cop.x = state.player.x;
        cop.y = state.player.y + 20;
        cop.angle = -Math.PI / 2;
        patrolVeh.x = cop.x;
        patrolVeh.y = cop.y;
        patrolVeh.angle = -Math.PI / 2;
        cop.memory.suspicion = 1;
        cop.memory.lastSeenPos = { x: state.player.x, y: state.player.y };
        for (let i = 0; i < 45; i++) {
          stepSimulation(state, emptyInput(), 0.05);
          if (state.runStatus === 'BUSTED') break;
        }
        expect(state.runStatus).toBe('BUSTED');
        expect(state.lastRunSummary?.outcome).toBe('BUSTED');
      }
    }
  });

  it('scales Live Wire payout from 1x to 3x over 60s and awards +35% bonus at Far Bank', () => {
    const state = createInitialState();
    const contract = state.contracts[0]!;
    const veh = state.vehicles[0]!;

    // Accept & extract Pier 9
    state.player.x = contract.pickupPos.x;
    state.player.y = contract.pickupPos.y;
    veh.x = contract.pickupPos.x;
    veh.y = contract.pickupPos.y;
    stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);

    state.player.x = contract.objectivePos.x;
    state.player.y = contract.objectivePos.y;
    veh.x = contract.objectivePos.x;
    veh.y = contract.objectivePos.y;
    for (let i = 0; i < 65; i++) stepSimulation(state, emptyInput(), 0.05);
    expect(contract.status).toBe('EXTRACTED');

    // Move away from cops/guards and survive 30 seconds -> ~2.0x Live Wire
    state.player.x = 150;
    state.player.y = 150;
    veh.x = 150;
    veh.y = 150;
    for (let i = 0; i < 600; i++) stepSimulation(state, emptyInput(), 0.05);
    expect(state.liveWireMultiplier).toBeGreaterThan(1.9);

    // Bank at Far Bank (Harbor Heliport) for +35% bonus
    state.player.x = state.city.farBank.x;
    state.player.y = state.city.farBank.y;
    veh.x = state.city.farBank.x;
    veh.y = state.city.farBank.y;
    const prevCash = state.player.cash;
    stepSimulation(state, emptyInput({ interactPressed: true }), 0.016);
    expect(state.runStatus).toBe('WON');
    expect(state.lastRunSummary?.bankKind).toBe('FAR');
    expect(state.player.cash).toBeGreaterThan(prevCash + contract.payout * 2.5);
  });

  it('advances vehicle patrol waypoints without spinning in place and ramps steering progressively', () => {
    const state = createInitialState();
    const cop = state.npcs.find((n) => n.role === 'COP' && n.vehicleId)!;
    const initialIdx = cop.patrolIndex;
    for (let i = 0; i < 400; i++) {
      stepSimulation(state, emptyInput({ up: true, left: true }), 1 / 60);
    }
    expect(cop.patrolIndex).not.toBe(initialIdx);

    // Progressive steering test: 1 frame of left input should not snap steerAngle to -1
    const s2 = createInitialState();
    stepSimulation(s2, emptyInput({ up: true, left: true }), 1 / 60);
    const v2 = s2.vehicles[0]!;
    expect(v2.steerAngle).toBeLessThan(0);
    expect(v2.steerAngle).toBeGreaterThan(-0.3);
  });
});
