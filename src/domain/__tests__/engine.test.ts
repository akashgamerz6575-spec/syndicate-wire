import { describe, expect, it } from 'vitest';
import { createCityMap, getDistrictAt } from '../city.ts';
import { createInitialState, stepSimulation } from '../engine.ts';
import { planCopGoal } from '../goap.ts';
import { hasLineOfSight } from '../memory.ts';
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
    expect(state.player.cash).toBe(prevCash + contract.payout);
    expect(state.completedContractCount).toBe(1);
  });

  it('toggles telemetry inspector when TAB is pressed', () => {
    const state = createInitialState();
    expect(state.telemetryEnabled).toBe(false);
    stepSimulation(state, emptyInput({ telemetryTogglePressed: true }), 0.016);
    expect(state.telemetryEnabled).toBe(true);
  });
});
