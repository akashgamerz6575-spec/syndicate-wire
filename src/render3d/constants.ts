export const WORLD_SCALE = 0.14;

export function toWorldX(domainX: number): number {
  return domainX * WORLD_SCALE;
}

export function toWorldZ(domainY: number): number {
  return domainY * WORLD_SCALE;
}

export function toWorldYaw(domainAngle: number): number {
  return -domainAngle;
}
