import { clamp, dist, normalizeAngle } from './physics.ts';
import type { Building, NPC, Player, Vec2, Vehicle } from './types.ts';

function segmentIntersectsAABB(a: Vec2, b: Vec2, box: Building): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (a.x < box.x || a.x > box.x + box.w) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (box.x - a.x) * invD;
    let t2 = (box.x + box.w - a.x) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-8) {
    if (a.y < box.y || a.y > box.y + box.h) return false;
  } else {
    const invD = 1 / dy;
    let t1 = (box.y - a.y) * invD;
    let t2 = (box.y + box.h - a.y) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

export function hasLineOfSight(a: Vec2, b: Vec2, buildings: Building[]): boolean {
  for (const box of buildings) {
    if (segmentIntersectsAABB(a, b, box)) {
      return false;
    }
  }
  return true;
}

export function canNpcSeePoint(npc: NPC, target: Vec2, buildings: Building[]): boolean {
  const d = dist(npc, target);
  if (d > npc.visionRange) return false;

  const angleToTarget = Math.atan2(target.y - npc.y, target.x - npc.x);
  const diff = Math.abs(normalizeAngle(angleToTarget - npc.angle));
  if (diff > npc.visionFovRad * 0.5) return false;

  return hasLineOfSight(npc, target, buildings);
}

export function updateNpcMemory(
  npc: NPC,
  player: Player,
  vehicles: Vehicle[],
  buildings: Building[],
  simTime: number,
  dt: number,
): boolean {
  const isBribed = npc.memory.bribedUntil > simTime;
  const seesPlayer = !isBribed && canNpcSeePoint(npc, player, buildings);
  npc.goap.hasLineOfSight = seesPlayer;

  const playerVehicle = player.inVehicleId
    ? vehicles.find((v) => v.id === player.inVehicleId) ?? null
    : null;
  const vehicleSpeed = playerVehicle ? Math.hypot(playerVehicle.vx, playerVehicle.vy) : 0;

  if (seesPlayer) {
    const heatFactor = player.wantedHeat * 0.18;
    const speedFactor = vehicleSpeed > 260 ? 0.25 : 0;
    const lootFactor = player.carriedLoot > 0 ? 0.35 : 0;
    const roleRate = npc.role === 'COP' || npc.role === 'GUARD' ? 0.85 : 0.45;

    const gain = (0.14 + heatFactor + speedFactor + lootFactor) * roleRate * dt;
    npc.memory.suspicion = clamp(npc.memory.suspicion + gain, 0, 1);
    if (player.wantedHeat >= 2 || (playerVehicle?.drifting ?? false)) {
      npc.memory.fear = clamp(npc.memory.fear + 0.18 * dt, 0, 1);
    }

    if (npc.memory.suspicion > 0.32 || player.wantedHeat >= 1) {
      npc.memory.lastSeenPos = { x: player.x, y: player.y };
      npc.memory.lastSeenVehicleColor = playerVehicle ? playerVehicle.color : null;
      npc.memory.lastSeenAt = simTime;
    }
  } else {
    // Exponential memory decay when player breaks line of sight
    const decayRate = npc.role === 'COP' ? 0.035 : 0.055;
    npc.memory.suspicion = clamp(npc.memory.suspicion - decayRate * dt, 0, 1);
    npc.memory.fear = clamp(npc.memory.fear - 0.04 * dt, 0, 1);
    if (npc.memory.lastSeenPos && simTime - npc.memory.lastSeenAt > 18) {
      npc.memory.lastSeenPos = null;
    }
  }

  return seesPlayer;
}
