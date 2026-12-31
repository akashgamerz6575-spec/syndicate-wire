export type DistrictId = 'DOCKS' | 'NEON_STRIP' | 'FINANCIAL_CORE' | 'PRECINCT';

export interface Vec2 {
  x: number;
  y: number;
}

export type LandmarkKind =
  | 'PIER_9'
  | 'CLUB_HELIOS'
  | 'RESERVE_VAULT'
  | 'METRO_PRECINCT'
  | 'APEX_TOWER'
  | 'CRANE_DEPOT'
  | 'DRY_DOCKS'
  | 'RELAY_EXCHANGE';

export interface Building {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  district: DistrictId;
  label?: string;
  neonColor?: string;
  landmarkKind?: LandmarkKind;
  heightScale?: number;
}

export interface StreetLamp {
  x: number;
  y: number;
}

export interface SafeHouse {
  x: number;
  y: number;
  radius: number;
}

export interface CityMap {
  width: number;
  height: number;
  roadWidth: number;
  roadXs: number[];
  roadYs: number[];
  buildings: Building[];
  lamps: StreetLamp[];
  safeHouse: SafeHouse;
  farBank: SafeHouse;
}

export type VehicleColor = 'OBSIDIAN' | 'AMBER' | 'CRIMSON' | 'COBALT';

export interface Vehicle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVelocity: number;
  color: VehicleColor;
  kind: 'PLAYER_CAR' | 'CIVIC' | 'PATROL';
  drifting: boolean;
  steerInput: number;
  steerAngle: number;
  isBraking: boolean;
  isTurbo: boolean;
  isAccelerating: boolean;
  turbo: number; // 0..100
  health: number; // 0..100
  occupiedByPlayer: boolean;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  inVehicleId: string | null;
  cash: number;
  carriedLoot: number;
  wantedHeat: number; // 0..5
  heatScore: number; // 0..500 continuous
  lastKnownPlayerPos: Vec2 | null;
  lastKnownVehicleColor: VehicleColor | null;
  health: number; // 0..100
  bustedTimer: number;
}

export type NPCRole = 'WITNESS' | 'INFORMANT' | 'GUARD' | 'COP';

export interface MemoryVector {
  trust: number; // 0..1
  fear: number; // 0..1
  suspicion: number; // 0..1
  lastSeenPos: Vec2 | null;
  lastSeenVehicleColor: VehicleColor | null;
  lastSeenAt: number; // simTime
  bribedUntil: number; // simTime
}

export type GOAPGoal = 'PATROL' | 'INVESTIGATE' | 'FLANK' | 'ROADBLOCK' | 'PURSUIT';

export interface GOAPState {
  goal: GOAPGoal;
  targetPos: Vec2;
  planSteps: string[];
  cost: number;
  hasLineOfSight: boolean;
}

export interface NPC {
  id: string;
  name: string;
  role: NPCRole;
  district: DistrictId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  visionRange: number;
  visionFovRad: number;
  patrolWaypoints: Vec2[];
  patrolIndex: number;
  vehicleId: string | null;
  memory: MemoryVector;
  goap: GOAPState;
  dialoguePrompt: string;
}

export interface RumorEdge {
  id: string;
  fromNpcId: string;
  toNpcId: string;
  channel: 'LOS' | 'PROXIMITY' | 'RADIO';
  intensity: number; // 0..1
  ttl: number; // seconds remaining for visual pulse
  payload: {
    suspicionBoost: number;
    reportedPos: Vec2;
    reportedVehicleColor: VehicleColor | null;
  };
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export type ContractStatus = 'AVAILABLE' | 'ACTIVE' | 'EXTRACTED' | 'COMPLETED';

export interface Contract {
  id: string;
  title: string;
  fixerName: string;
  district: DistrictId;
  pickupPos: Vec2;
  objectivePos: Vec2;
  payout: number;
  heatImpact: number;
  description: string;
  status: ContractStatus;
  hackProgress: number; // 0..1
}

export interface ScannerMessage {
  id: string;
  time: number;
  unit: string;
  text: string;
  severity: 'INFO' | 'WARN' | 'ALERT';
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  turbo: boolean;
  interactPressed: boolean;
  vehicleTogglePressed: boolean;
  telemetryTogglePressed: boolean;
}

export interface InteractionPrompt {
  kind: 'NPC' | 'CONTRACT_START' | 'CONTRACT_HACK' | 'SAFEHOUSE' | 'VEHICLE';
  targetId: string;
  label: string;
  sublabel: string;
  canAffordBribe?: boolean;
  bribeCost?: number;
}

export type RunStatus = 'PLAYING' | 'WON' | 'BUSTED';

export interface RunSummary {
  outcome: 'WON' | 'BUSTED';
  contractTitle: string;
  payout: number;
  multiplier: number;
  bankKind?: 'NEAR' | 'FAR';
  elapsedSec: number;
  peakHeat: number;
}

export interface GameState {
  simTime: number;
  runStatus: RunStatus;
  peakHeat: number;
  liveWireElapsed: number;
  liveWireMultiplier: number;
  lastRunSummary: RunSummary | null;
  city: CityMap;
  player: Player;
  vehicles: Vehicle[];
  npcs: NPC[];
  rumorEdges: RumorEdge[];
  skidMarks: SkidMark[];
  contracts: Contract[];
  activeContractId: string | null;
  scanner: ScannerMessage[];
  telemetryEnabled: boolean;
  activePrompt: InteractionPrompt | null;
  lastEventBanner: string | null;
  lastEventTimer: number;
  completedContractCount: number;
  audioEvents: AudioCue[];
}

export type AudioCue = 'DRIFT' | 'IMPACT' | 'SIREN_PULSE' | 'SCANNER_CHIRP' | 'CONTRACT_OK' | 'BRIBE_OK' | 'BUSTED' | 'HACK_TICK';
