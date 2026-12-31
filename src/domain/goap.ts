import { clamp, dist } from './physics.ts';
import type { CityMap, GOAPState, NPC, Player, Vec2 } from './types.ts';

function nearestIntersection(pos: Vec2, city: CityMap): Vec2 {
  let bestX = city.roadXs[0] ?? 150;
  let bestY = city.roadYs[0] ?? 150;
  let minDx = Infinity;
  let minDy = Infinity;

  for (const rx of city.roadXs) {
    const d = Math.abs(pos.x - rx);
    if (d < minDx) {
      minDx = d;
      bestX = rx;
    }
  }
  for (const ry of city.roadYs) {
    const d = Math.abs(pos.y - ry);
    if (d < minDy) {
      minDy = d;
      bestY = ry;
    }
  }
  return { x: bestX, y: bestY };
}

export function planCopGoal(
  cop: NPC,
  player: Player,
  allCops: NPC[],
  city: CityMap,
): GOAPState {
  const copIndex = allCops.findIndex((c) => c.id === cop.id);
  const currentPatrol = cop.patrolWaypoints[cop.patrolIndex] ?? { x: cop.x, y: cop.y };

  // Precondition 1: Direct Line of Sight & Heat > 0 -> PURSUIT
  if (cop.goap.hasLineOfSight && (player.wantedHeat >= 1 || cop.memory.suspicion >= 0.55)) {
    const leadPos: Vec2 = {
      x: clamp(player.x + player.vx * 0.35, 60, city.width - 60),
      y: clamp(player.y + player.vy * 0.35, 60, city.height - 60),
    };
    return {
      goal: 'PURSUIT',
      targetPos: leadPos,
      planSteps: ['AcquireVisual', 'PredictVelocityLead', 'InterceptSuspect'],
      cost: 1.0,
      hasLineOfSight: true,
    };
  }

  // Precondition 2: High heat & another unit already pursuing -> FLANK or ROADBLOCK
  const anyPursuing = allCops.some((c) => c.id !== cop.id && c.goap.goal === 'PURSUIT');
  const lastPos = player.lastKnownPlayerPos ?? cop.memory.lastSeenPos;

  if (lastPos && player.wantedHeat >= 3 && copIndex % 3 === 2) {
    const ahead: Vec2 = {
      x: clamp(lastPos.x + Math.cos(player.angle) * 320, 150, city.width - 150),
      y: clamp(lastPos.y + Math.sin(player.angle) * 320, 150, city.height - 150),
    };
    const choke = nearestIntersection(ahead, city);
    return {
      goal: 'ROADBLOCK',
      targetPos: choke,
      planSteps: ['LocateChokeIntersection', 'StageCruiser', 'HoldPerimeter'],
      cost: 2.2,
      hasLineOfSight: false,
    };
  }

  if (lastPos && player.wantedHeat >= 2 && anyPursuing && copIndex % 2 === 1) {
    const perpAngle = player.angle + Math.PI * 0.5;
    const flankPos: Vec2 = {
      x: clamp(lastPos.x + Math.cos(perpAngle) * 210, 80, city.width - 80),
      y: clamp(lastPos.y + Math.sin(perpAngle) * 210, 80, city.height - 80),
    };
    return {
      goal: 'FLANK',
      targetPos: flankPos,
      planSteps: ['ReceiveRadioFix', 'ComputeLateralVector', 'CloseFlank'],
      cost: 1.8,
      hasLineOfSight: false,
    };
  }

  // Precondition 3: Last seen rumor or suspicion -> INVESTIGATE
  if (lastPos && (cop.memory.suspicion >= 0.4 || player.wantedHeat >= 1)) {
    return {
      goal: 'INVESTIGATE',
      targetPos: { ...lastPos },
      planSteps: ['ReadRumorVector', 'SweepLastKnownPos', 'ScanSector'],
      cost: 2.5,
      hasLineOfSight: false,
    };
  }

  // Default: PATROL
  if (dist(cop, currentPatrol) < 36 && cop.patrolWaypoints.length > 0) {
    cop.patrolIndex = (cop.patrolIndex + 1) % cop.patrolWaypoints.length;
  }
  const nextPatrol = cop.patrolWaypoints[cop.patrolIndex] ?? currentPatrol;
  return {
    goal: 'PATROL',
    targetPos: { ...nextPatrol },
    planSteps: ['FollowSectorRoute', 'MaintainVisualSweep'],
    cost: 4.0,
    hasLineOfSight: false,
  };
}
