import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ChaseCameraRig } from '../render3d/chaseCamera.ts';
import { createCityWorld3D } from '../render3d/cityWorld.ts';
import { toWorldX, toWorldZ } from '../render3d/constants.ts';
import { WorldEffects3D } from '../render3d/effects.ts';
import { createSkySystem } from '../render3d/sky.ts';
import { createProceduralTextures } from '../render3d/textures.ts';
import {
  createSharedVehicleAssets,
  createVehicleRig,
  type VehicleRig,
} from '../render3d/vehicleMesh.ts';
import type { GameStore } from '../state/gameStore.ts';

interface GameCanvasProps {
  store: GameStore;
  onHudTick: () => void;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: {
      fps: number;
      drawCalls: number;
      triangles: number;
      speedKmh: number;
      playerX: number;
      playerY: number;
      runStatus: string;
      telemetryEnabled: boolean;
    };
  }
}

export function GameCanvas({ store, onHudTick }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // 1. WebGL2 Renderer with ACES Filmic Tone Mapping & PCF Soft Shadows
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 2. Scene, Sky Dome, PMREM IBL & Horizon-Matched Warm Coastal Mist
    const scene = new THREE.Scene();
    const sky = createSkySystem(renderer);
    scene.add(sky.skyMesh);
    scene.environment = sky.envMap;
    scene.background = sky.horizonColor;
    scene.fog = new THREE.FogExp2(sky.horizonColor.getHex(), 0.0016);

    // 3. Camera & Chase Rig
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.4, 650);
    const chaseRig = new ChaseCameraRig(camera);
    chaseRig.snapTo(store.state);

    // 4. Warm Golden-Hour Sun Key Light + Sky/Ground Hemisphere Bounce + Cool Fill
    const hemiLight = new THREE.HemisphereLight(0x8ecae6, 0x5c4d3c, 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x90caf9, 0.65);
    rimLight.position.set(-45, 38, 52);
    scene.add(rimLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.55);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 220;
    const shadowHalf = 68;
    keyLight.shadow.camera.left = -shadowHalf;
    keyLight.shadow.camera.right = shadowHalf;
    keyLight.shadow.camera.top = shadowHalf;
    keyLight.shadow.camera.bottom = -shadowHalf;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    scene.add(keyLight.target);

    // 5. Procedural PBR Assets, City World, Vehicles & Effects
    const textures = createProceduralTextures(renderer);
    const cityWorld = createCityWorld3D(store.state.city, textures, store.state.npcs);
    scene.add(cityWorld.group);

    const sharedVehAssets = createSharedVehicleAssets(textures.contactAoMap);
    const vehicleRigs = new Map<string, VehicleRig>();
    for (const v of store.state.vehicles) {
      const rig = createVehicleRig(v, sharedVehAssets);
      vehicleRigs.set(v.id, rig);
      scene.add(rig.root);
    }

    const effects = new WorldEffects3D(textures.smokeMap);
    scene.add(effects.group);

    // 6. HDR-Selective Bloom EffectComposer (HalfFloatType, High Threshold >= 0.94)
    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const composer = new EffectComposer(renderer, renderTarget);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.22, // subtle sunlit glint only (not neon!)
      0.28,
      1.12, // high threshold so normal surfaces never bloom
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    // 7. ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        bloomPass.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // 8. Fixed-Timestep Simulation + Render Loop
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;
    let measuredFps = 60;
    let prevBanner: string | null = null;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.0005, (now - lastTime) / 1000));
      lastTime = now;

      store.advanceFrame(rawDt);

      const state = store.state;

      // Trauma shake on payload extraction or bust
      if (state.lastEventBanner !== prevBanner && state.lastEventBanner) {
        if (
          state.lastEventBanner.includes('EXTRACTED') ||
          state.lastEventBanner.includes('BUSTED')
        ) {
          chaseRig.addTrauma(0.65);
        }
      }
      prevBanner = state.lastEventBanner;

      // Update 3D vehicle rigs
      for (const v of state.vehicles) {
        const rig = vehicleRigs.get(v.id);
        rig?.update(v, rawDt, state.simTime);
      }

      // Update city beacons, radar & NPCs
      cityWorld.updateDynamic(state, rawDt);

      // Update smoke, rain, skid ribbons & 3D telemetry
      effects.update(state, camera, rawDt);

      // Update chase camera & sky dome position
      chaseRig.update(state, rawDt);
      const px = toWorldX(state.player.x);
      const pz = toWorldZ(state.player.y);
      sky.skyMesh.position.set(px, 0, pz);

      // Snap directional shadow frustum to texel grid around player
      const texelSize = (shadowHalf * 2) / 2048;
      const snapX = Math.round(px / texelSize) * texelSize;
      const snapZ = Math.round(pz / texelSize) * texelSize;
      keyLight.position.set(snapX + 48, 72, snapZ - 58);
      keyLight.target.position.set(snapX, 0, snapZ);
      keyLight.target.updateMatrixWorld();

      composer.render();

      // Update HUD at ~15 Hz
      hudTimer += rawDt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        onHudTick();
      }

      // FPS & Debug telemetry
      fpsFrames++;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.5) {
        measuredFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
      }

      window.__GAME_DEBUG__ = {
        fps: measuredFps,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        speedKmh: Math.round(Math.hypot(state.player.vx, state.player.vy) * 0.34),
        playerX: Math.round(state.player.x),
        playerY: Math.round(state.player.y),
        runStatus: state.runStatus,
        telemetryEnabled: state.telemetryEnabled,
      };

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      for (const rig of vehicleRigs.values()) rig.dispose();
      sharedVehAssets.dispose();
      cityWorld.dispose();
      effects.dispose();
      textures.dispose();
      sky.dispose();
      composer.dispose();
      renderTarget.dispose();
      renderer.dispose();
    };
  }, [store, onHudTick]);

  return (
    <div ref={containerRef} className="canvas-wrap">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="SYNDICATE WIRE 3D WebGL city canvas"
      />
    </div>
  );
}
