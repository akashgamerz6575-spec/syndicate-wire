import { formatDistrictName, getDistrictAt } from '../domain/city.ts';
import { FIXED_TIMESTEP, LIVE_WIRE_CONFIG, MAX_FRAME_DT } from '../domain/config.ts';
import { createInitialState, stepSimulation } from '../domain/engine.ts';
import type {
  Contract,
  GameState,
  InputState,
  InteractionPrompt,
  RunStatus,
  RunSummary,
  ScannerMessage,
} from '../domain/types.ts';
import { AudioSynth } from '../services/audioSynth.ts';

export interface HudSnapshot {
  runStatus: RunStatus;
  lastRunSummary: RunSummary | null;
  districtLabel: string;
  cash: number;
  carriedLoot: number;
  liveWireMultiplier: number;
  liveLootValue: number;
  farBankLootValue: number;
  wantedHeat: number;
  heatScore: number;
  heatLabel: string;
  speedKmh: number;
  gear: number;
  rpm: number;
  inVehicle: boolean;
  turbo: number;
  missionStep: string;
  targetLabel: string;
  targetDistanceM: number;
  targetDirectionDeg: number;
  telemetryEnabled: boolean;
  muted: boolean;
  activeContract: Contract | null;
  contracts: Contract[];
  scanner: ScannerMessage[];
  activePrompt: InteractionPrompt | null;
  lastEventBanner: string | null;
  completedContractCount: number;
  bestCash: number;
  activeRumorCount: number;
  pursuitCopCount: number;
}

const STORAGE_KEY = 'syndicate_wire_career_v1';

function loadBestCash(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 600;
    const parsed = JSON.parse(raw) as { bestCash?: number };
    return typeof parsed.bestCash === 'number' ? parsed.bestCash : 600;
  } catch {
    return 600;
  }
}

function saveBestCash(cash: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bestCash: cash }));
  } catch {
    // Ignore storage errors
  }
}

export class GameStore {
  public state: GameState;
  public audio = new AudioSynth();
  private keys = new Set<string>();
  private touchControls = {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    turbo: false,
  };
  private pendingInteract = false;
  private pendingVehicleToggle = false;
  private pendingTelemetryToggle = false;
  private bestCash = loadBestCash();
  private accumulator = 0;

  constructor() {
    this.state = createInitialState();
  }

  public reset(): void {
    this.state = createInitialState();
    this.accumulator = 0;
  }

  public advanceFrame(rawFrameDt: number): void {
    const clamped = Math.min(MAX_FRAME_DT, Math.max(0.0001, rawFrameDt));
    this.accumulator += clamped;
    while (this.accumulator >= FIXED_TIMESTEP) {
      this.step(FIXED_TIMESTEP);
      this.accumulator -= FIXED_TIMESTEP;
    }
  }

  public handleKeyDown(code: string): boolean {
    if (code === 'Tab') {
      this.pendingTelemetryToggle = true;
      return true;
    }
    if (code === 'KeyE') {
      this.pendingInteract = true;
    } else if (code === 'KeyF') {
      this.pendingVehicleToggle = true;
    } else if (code === 'KeyM') {
      this.audio.toggleMute();
    } else if (code === 'KeyR') {
      this.reset();
    }
    this.keys.add(code);
    return false;
  }

  public handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  public setTouchControl(key: keyof typeof this.touchControls, active: boolean): void {
    this.touchControls[key] = active;
  }

  public triggerInteract(): void {
    this.pendingInteract = true;
  }

  public triggerVehicleToggle(): void {
    this.pendingVehicleToggle = true;
  }

  public triggerTelemetryToggle(): void {
    this.pendingTelemetryToggle = true;
  }

  public toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  public step(dt: number): void {
    const input: InputState = {
      up: this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.up,
      down: this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.down,
      left: this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left,
      right: this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right,
      handbrake: this.keys.has('Space') || this.touchControls.handbrake,
      turbo: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchControls.turbo,
      interactPressed: this.pendingInteract,
      vehicleTogglePressed: this.pendingVehicleToggle,
      telemetryTogglePressed: this.pendingTelemetryToggle,
    };

    this.pendingInteract = false;
    this.pendingVehicleToggle = false;
    this.pendingTelemetryToggle = false;

    stepSimulation(this.state, input, dt);
    this.audio.playCues(this.state.audioEvents);
    const activeVeh = this.state.player.inVehicleId
      ? this.state.vehicles.find((v) => v.id === this.state.player.inVehicleId) ?? null
      : null;
    this.audio.updateContinuous(
      Boolean(activeVeh),
      Math.hypot(this.state.player.vx, this.state.player.vy),
      Boolean(activeVeh?.isAccelerating),
      Boolean(activeVeh?.isTurbo),
      Boolean(activeVeh?.drifting),
      dt,
    );

    if (this.state.player.cash > this.bestCash) {
      this.bestCash = this.state.player.cash;
      saveBestCash(this.bestCash);
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const { player, vehicles, contracts, activeContractId, scanner, npcs, rumorEdges, city } = this.state;
    const veh = player.inVehicleId ? vehicles.find((v) => v.id === player.inVehicleId) ?? null : null;
    const speedPx = Math.hypot(player.vx, player.vy);
    const speedKmh = Math.round(speedPx * 0.34);
    const activeContract = contracts.find((c) => c.id === activeContractId) ?? null;

    let targetPos = contracts.find((c) => c.status === 'AVAILABLE')?.pickupPos ?? city.safeHouse;
    let targetLabel = 'PIER 9 PICKUP';
    let missionStep = 'STEP 1/3 · DRIVE TO PIER 9 & PRESS [E]';
    if (activeContract) {
      if (activeContract.status === 'EXTRACTED') {
        targetPos = city.safeHouse;
        targetLabel = 'SAFE HOUSE (SW) / HELIPORT (NE)';
        missionStep = 'STEP 3/3 · ESCAPE COPS & BANK AT SAFE HOUSE';
      } else {
        targetPos = activeContract.objectivePos;
        targetLabel = `${activeContract.title} TERMINAL`;
        missionStep = 'STEP 2/3 · DRIVE TO TERMINAL & HOLD TO HACK';
      }
    }

    const dx = targetPos.x - player.x;
    const dy = targetPos.y - player.y;
    const targetDistanceM = Math.round(Math.hypot(dx, dy) * 0.25);
    const targetDirectionDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);

    const heatLabels = ['CLEAR', 'ALERT', 'PURSUIT', 'SWEEP', 'LOCKDOWN', 'MANHUNT'];
    const heatLabel = heatLabels[player.wantedHeat] ?? 'CLEAR';

    return {
      runStatus: this.state.runStatus,
      lastRunSummary: this.state.lastRunSummary,
      districtLabel: formatDistrictName(getDistrictAt(player)),
      cash: player.cash,
      carriedLoot: player.carriedLoot,
      liveWireMultiplier: Number(this.state.liveWireMultiplier.toFixed(2)),
      liveLootValue: Math.round(player.carriedLoot * this.state.liveWireMultiplier),
      farBankLootValue: Math.round(
        player.carriedLoot * this.state.liveWireMultiplier * LIVE_WIRE_CONFIG.farBankBonus,
      ),
      wantedHeat: player.wantedHeat,
      heatScore: Math.round(player.heatScore),
      heatLabel,
      speedKmh,
      gear: this.audio.getGear(),
      rpm: this.audio.getRpm(),
      inVehicle: Boolean(veh),
      turbo: veh ? Math.round(veh.turbo) : 0,
      missionStep,
      targetLabel,
      targetDistanceM,
      targetDirectionDeg,
      telemetryEnabled: this.state.telemetryEnabled,
      muted: this.audio.isMuted(),
      activeContract,
      contracts: contracts.map((c) => ({ ...c })),
      scanner: scanner.slice(0, 4),
      activePrompt: this.state.activePrompt,
      lastEventBanner: this.state.lastEventBanner,
      completedContractCount: this.state.completedContractCount,
      bestCash: this.bestCash,
      activeRumorCount: rumorEdges.length,
      pursuitCopCount: npcs.filter((n) => n.role === 'COP' && n.goap.goal !== 'PATROL').length,
    };
  }
}
