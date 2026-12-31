import { PHYSICS_CONFIG } from './config.ts';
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
  collidedImpact: boolean;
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

  const maxAccel =
    v.kind === 'PATROL'
      ? PHYSICS_CONFIG.patrolMaxAccel
      : isTurbo
        ? PHYSICS_CONFIG.turboMaxAccel
        : PHYSICS_CONFIG.playerMaxAccel;
  const turnRate = PHYSICS_CONFIG.turnRate;

  const fwdX = Math.cos(v.angle);
  const fwdY = Math.sin(v.angle);
  const rightX = -fwdY;
  const rightY = fwdX;

  // Decompose velocity before applying throttle/brakes so normal braking is distinct from reverse
  const preForwardSpeed = v.vx * fwdX + v.vy * fwdY;

  let accel = 0;
  if (input.up) accel += maxAccel;
  if (input.down) {
    // Dedicated strong normal braking when moving forward; reverse acceleration once stopped/reversing
    accel -= preForwardSpeed > 18 ? PHYSICS_CONFIG.normalBrakeDecel : PHYSICS_CONFIG.reverseAccel;
  }

  v.vx += fwdX * accel * dt;
  v.vy += fwdY * accel * dt;

  // Clamp zero-crossing under braking so car doesn't overshoot into reverse in one step
  let forwardSpeed = v.vx * fwdX + v.vy * fwdY;
  if (input.down && !input.up && preForwardSpeed > 18 && forwardSpeed < 0) {
    forwardSpeed = 0;
    const lat = v.vx * rightX + v.vy * rightY;
    v.vx = rightX * lat;
    v.vy = rightY * lat;
  }
  const lateralSpeed = v.vx * rightX + v.vy * rightY;

  const speedMag = Math.hypot(v.vx, v.vy);
  const maxSpdRef = PHYSICS_CONFIG.playerMaxSpeed;
  const speedRatio = clamp(speedMag / maxSpdRef, 0, 1);
  const steerFactor = clamp(speedMag / 110, 0, 1) * (forwardSpeed >= -10 ? 1 : -1);

  let targetSteer = 0;
  if (input.left) targetSteer -= 1;
  if (input.right) targetSteer += 1;

  // Progressive steering ramp so tapping A/D turns smoothly instead of snapping violently
  const rate = targetSteer !== 0 ? PHYSICS_CONFIG.steerResponse : PHYSICS_CONFIG.steerReturn;
  v.steerAngle += (targetSteer - v.steerAngle) * Math.min(1, rate * dt);
  if (Math.abs(v.steerAngle) < 0.005 && targetSteer === 0) v.steerAngle = 0;

  const isBraking = input.down && !input.up && preForwardSpeed > 18;
  v.steerInput = v.steerAngle;
  v.isBraking = isBraking;
  v.isTurbo = isTurbo;
  v.isAccelerating = input.up;

  // Speed-sensitive steering attenuation for stable high-speed handling
  const speedAtten = 1 / (1 + speedRatio * PHYSICS_CONFIG.highSpeedSteerDamp);
  const driftSteerBoost = input.handbrake ? PHYSICS_CONFIG.driftSteerBoost : 1.0;
  v.angle = normalizeAngle(
    v.angle + v.steerAngle * turnRate * speedAtten * driftSteerBoost * steerFactor * dt,
  );

  // Lateral grip: low grip during handbrake lets the car slide sideways
  const lateralGrip = input.handbrake
    ? PHYSICS_CONFIG.handbrakeLateralGrip
    : PHYSICS_CONFIG.normalLateralGrip;
  const newLateral = lateralSpeed * Math.exp(-lateralGrip * dt);
  const drag = input.handbrake ? PHYSICS_CONFIG.handbrakeDrag : PHYSICS_CONFIG.normalDrag;
  const newForward = forwardSpeed * Math.exp(-drag * dt);

  const nFwdX = Math.cos(v.angle);
  const nFwdY = Math.sin(v.angle);
  const nRightX = -nFwdY;
  const nRightY = nFwdX;

  v.vx = nFwdX * newForward + nRightX * newLateral;
  v.vy = nFwdY * newForward + nRightY * newLateral;

  // Cap max speed
  const maxSpeed = isTurbo
    ? PHYSICS_CONFIG.turboMaxSpeed
    : v.kind === 'PATROL'
      ? PHYSICS_CONFIG.patrolMaxSpeed
      : PHYSICS_CONFIG.playerMaxSpeed;
  const curSpeed = Math.hypot(v.vx, v.vy);
  if (curSpeed > maxSpeed) {
    v.vx = (v.vx / curSpeed) * maxSpeed;
    v.vy = (v.vy / curSpeed) * maxSpeed;
  }

  v.x += v.vx * dt;
  v.y += v.vy * dt;

  const resolved = resolveCircleBuildings(v.x, v.y, 18, city.buildings, city.width, city.height);
  const collidedImpact = resolved.collided && curSpeed > 110;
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
    collidedImpact,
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
