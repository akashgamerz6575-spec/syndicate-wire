export const PHYSICS_CONFIG = {
  playerMaxAccel: 560,
  turboMaxAccel: 780,
  patrolMaxAccel: 540,
  normalBrakeDecel: 920,
  reverseAccel: 340,
  turnRate: 3.15,
  driftSteerBoost: 1.32,
  normalLateralGrip: 8.2,
  handbrakeLateralGrip: 1.85,
  normalDrag: 0.85,
  handbrakeDrag: 1.5,
  playerMaxSpeed: 460,
  turboMaxSpeed: 590,
  patrolMaxSpeed: 430,
} as const;

export const LIVE_WIRE_CONFIG = {
  minMultiplier: 1.0,
  maxMultiplier: 3.0,
  rampSeconds: 60,
  traceRisePerSec: 4.5,
  farBankBonus: 1.35,
} as const;

export const FIXED_TIMESTEP = 1 / 60;
export const MAX_FRAME_DT = 0.25;
