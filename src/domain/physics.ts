import type { Building, CityMap, InputState, Player, SkidMark, Vec2, Vehicle } from './types.ts';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function resolveCircleBuildings(
  x: number,
  y: number,
  radius: number,
  buildings: Building[],
  mapWidth: number,
  mapHeight: number,
): { x: number; y: number; collided: boolean } {
  let nx = clamp(x, radius, mapWidth - radius);
  let ny = clamp(y, radius, mapHeight - radius);
  let collided = nx !== x || ny !== y;

  for (const b of buildings) {
    const closestX = clamp(nx, b.x, b.x + b.w);
    const closestY = clamp(ny, b.y, b.y + b.h);
    const dx = nx - closestX;
    const dy = ny - closestY;
    const d2 = dx * dx + dy * dy;

    if (d2 < radius * radius) {
      collided = true;
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = radius - d;
        nx += (dx / d) * push;
        ny += (dy / d) * push;
      } else {
        // Inside AABB: push out along shallowest axis
        const leftPen = nx - b.x;
        const rightPen = b.x + b.w - nx;
        const topPen = ny - b.y;
        const botPen = b.y + b.h - ny;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) nx = b.x - radius;
        else if (minPen === rightPen) nx = b.x + b.w + radius;
        else if (minPen === topPen) ny = b.y - radius;
        else ny = b.y + b.h + radius;
      }
    }
  }

  return { x: nx, y: ny, collided };
}

export interface VehicleStepResult {
  skidMark: SkidMark | null;
  emittedDriftCue: boolean;
}

export function stepVehiclePhysics(
  v: Vehicle,
  input: Pick<InputState, 'up' | 'down' | 'left' | 'right' | 'handbrake' | 'turbo'>,
  dt: number,
  city: CityMap,
): VehicleStepResult {
  const prevX = v.x;
  const prevY = v.y;

  const isTurbo = input.turbo && v.turbo > 2 && input.up;
  if (isTurbo) {
    v.turbo = Math.max(0, v.turbo - 34 * dt);
  } else {
    v.turbo = Math.min(100, v.turbo + 12 * dt);
  }

  const maxAccel = v.kind === 'PATROL' ? 540 : isTurbo ? 780 : 560;
  const reverseAccel = 340;
  const turnRate = 3.1;

  const fwdX = Math.cos(v.angle);
  const fwdY = Math.sin(v.angle);
  const rightX = -fwdY;
  const rightY = fwdX;

  let accel = 0;
  if (input.up) accel += maxAccel;
  if (input.down) accel -= reverseAccel;

  v.vx += fwdX * accel * dt;
  v.vy += fwdY * accel * dt;

  // Decompose velocity into forward & lateral components for authentic drift physics
  const forwardSpeed = v.vx * fwdX + v.vy * fwdY;
  const lateralSpeed = v.vx * rightX + v.vy * rightY;

  const speedMag = Math.hypot(v.vx, v.vy);
  const steerFactor = clamp(speedMag / 130, 0, 1) * (forwardSpeed >= -10 ? 1 : -1);
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;

  const driftSteerBoost = input.handbrake ? 1.32 : 1.0;
  v.angle = normalizeAngle(v.angle + steer * turnRate * driftSteerBoost * steerFactor * dt);

  // Lateral grip: low grip during handbrake lets the car slide sideways
  const lateralGrip = input.handbrake ? 1.8 : 7.8;
  const newLateral = lateralSpeed * Math.exp(-lateralGrip * dt);
  const drag = input.handbrake ? 1.45 : 0.85;
  const newForward = forwardSpeed * Math.exp(-drag * dt);

  const nFwdX = Math.cos(v.angle);
  const nFwdY = Math.sin(v.angle);
  const nRightX = -nFwdY;
  const nRightY = nFwdX;

  v.vx = nFwdX * newForward + nRightX * newLateral;
  v.vy = nFwdY * newForward + nRightY * newLateral;

  // Cap max speed
  const maxSpeed = isTurbo ? 590 : v.kind === 'PATROL' ? 430 : 460;
  const curSpeed = Math.hypot(v.vx, v.vy);
  if (curSpeed > maxSpeed) {
    v.vx = (v.vx / curSpeed) * maxSpeed;
    v.vy = (v.vy / curSpeed) * maxSpeed;
  }

  v.x += v.vx * dt;
  v.y += v.vy * dt;

  const resolved = resolveCircleBuildings(v.x, v.y, 18, city.buildings, city.width, city.height);
  if (resolved.collided) {
    v.x = resolved.x;
    v.y = resolved.y;
    v.vx *= 0.45;
    v.vy *= 0.45;
  }

  const slip = Math.abs(lateralSpeed);
  v.drifting = (input.handbrake && curSpeed > 90) || slip > 95;

  let skidMark: SkidMark | null = null;
  if (v.drifting && curSpeed > 80) {
    skidMark = {
      x1: prevX - nFwdX * 10,
      y1: prevY - nFwdY * 10,
      x2: v.x - nFwdX * 10,
      y2: v.y - nFwdY * 10,
      alpha: 0.55,
    };
  }

  return {
    skidMark,
    emittedDriftCue: v.drifting && curSpeed > 120,
  };
}

export function stepOnFootPhysics(
  player: Player,
  input: Pick<InputState, 'up' | 'down' | 'left' | 'right' | 'turbo'>,
  dt: number,
  city: CityMap,
): void {
  let mx = 0;
  let my = 0;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;

  const mag = Math.hypot(mx, my);
  const speed = input.turbo ? 235 : 165;
  if (mag > 0) {
    player.vx = (mx / mag) * speed;
    player.vy = (my / mag) * speed;
    player.angle = Math.atan2(player.vy, player.vx);
  } else {
    player.vx *= Math.exp(-14 * dt);
    player.vy *= Math.exp(-14 * dt);
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const resolved = resolveCircleBuildings(player.x, player.y, 11, city.buildings, city.width, city.height);
  player.x = resolved.x;
  player.y = resolved.y;
}
