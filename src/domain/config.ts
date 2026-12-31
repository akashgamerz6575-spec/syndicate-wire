export const PHYSICS_CONFIG = {
  playerMaxAccel: 490,
  turboMaxAccel: 710,
  patrolMaxAccel: 460,
  normalBrakeDecel: 920,
  reverseAccel: 300,
  turnRate: 1.95,
  steerResponse: 5.2,
  steerReturn: 7.8,
  highSpeedSteerDamp: 0.65,
  driftSteerBoost: 1.28,
  normalLateralGrip: 8.6,
  handbrakeLateralGrip: 1.95,
  normalDrag: 0.9,
  handbrakeDrag: 1.5,
  playerMaxSpeed: 395,
  turboMaxSpeed: 505,
  patrolMaxSpeed: 375,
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
