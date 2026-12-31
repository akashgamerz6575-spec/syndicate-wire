import * as THREE from 'three';
import type { GameState } from '../domain/types.ts';
import { WORLD_SCALE, toWorldX, toWorldZ } from './constants.ts';

export class ChaseCameraRig {
  private camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private initialized = false;
  private trauma = 0;

  // Scratch vectors (zero per-frame allocations)
  private desiredPos = new THREE.Vector3();
  private desiredLook = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public snapTo(state: GameState): void {
    const px = toWorldX(state.player.x);
    const pz = toWorldZ(state.player.y);
    const fwdX = Math.cos(state.player.angle);
    const fwdZ = Math.sin(state.player.angle);

    this.currentPos.set(px - fwdX * 13.5, 6.2, pz - fwdZ * 13.5);
    this.currentLook.set(px + fwdX * 8, 1.4, pz + fwdZ * 8);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.initialized = true;
  }

  public update(state: GameState, dt: number): void {
    if (!this.initialized) {
      this.snapTo(state);
      return;
    }

    const px = toWorldX(state.player.x);
    const pz = toWorldZ(state.player.y);
    const fwdX = Math.cos(state.player.angle);
    const fwdZ = Math.sin(state.player.angle);
    const speed = Math.hypot(state.player.vx, state.player.vy);
    const speedRatio = Math.min(1, speed / 560);
    const inCar = Boolean(state.player.inVehicleId);

    const backDist = inCar ? 12.2 + speedRatio * 2.2 : 8.5;
    const height = inCar ? 5.6 + speedRatio * 0.9 : 4.2;
    const lookAhead = inCar ? 8.5 + speedRatio * 4.0 : 4.0;

    // Velocity lookahead bias so drifting shows the corner ahead
    const velBiasX = state.player.vx * WORLD_SCALE * 0.16;
    const velBiasZ = state.player.vy * WORLD_SCALE * 0.16;

    this.desiredPos.set(px - fwdX * backDist, height, pz - fwdZ * backDist);
    this.desiredLook.set(px + fwdX * lookAhead + velBiasX, 1.2, pz + fwdZ * lookAhead + velBiasZ);

    const posDamp = 1 - Math.exp(-8.5 * dt);
    const lookDamp = 1 - Math.exp(-12.0 * dt);
    this.currentPos.lerp(this.desiredPos, posDamp);
    this.currentLook.lerp(this.desiredLook, lookDamp);

    // Prevent camera from dipping below street level
    if (this.currentPos.y < 2.2) this.currentPos.y = 2.2;

    // Trauma-squared screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma;
      shakeX = (Math.random() * 2 - 1) * 0.45 * shake;
      shakeY = (Math.random() * 2 - 1) * 0.35 * shake;
      this.trauma = Math.max(0, this.trauma - 1.8 * dt);
    }

    this.camera.position.set(
      this.currentPos.x + shakeX,
      this.currentPos.y + shakeY,
      this.currentPos.z,
    );
    this.camera.lookAt(this.currentLook);

    // Dynamic FOV speed kick
    const activeVeh = inCar
      ? state.vehicles.find((v) => v.id === state.player.inVehicleId)
      : undefined;
    const targetFov = activeVeh?.isTurbo ? 71 : 58 + speedRatio * 9;
    if (Math.abs(targetFov - this.camera.fov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }
}
