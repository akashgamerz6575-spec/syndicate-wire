# SYNDICATE WIRE: 3D Neon-Noir Heist & Inspectable Multi-Agent City

SYNDICATE WIRE is a Three.js WebGL2 driving and heist game where witnesses, informants, guards, and police cruisers run persistent memory vectors, a live rumor propagation graph, and GOAP pursuit planning at 60 FPS. Press `[TAB]` mid-chase to inspect NPC suspicion bars, 3D rumor arcs, and police intercept vectors directly in the 3D city.

**[Live demo](https://syndicate-wire.vercel.app)** · **[Demo video](https://github.com/akashgamerz6575-spec/syndicate-wire/releases/download/v1.0.0/syndicate_wire_demo.mp4)**

![SYNDICATE WIRE 3D city with Pier 9 beacon and sculpted coupe](demo/screenshots/district-overview.png)

![SYNDICATE WIRE 3D AI Telemetry Inspector mid-turn](demo/screenshots/ai-telemetry.png)

## Architecture

```mermaid
flowchart LR
  user([Player Input]) -->|"WASD / Space / Shift / E / Tab"| store["GameStore (60Hz Fixed Step)<br/>src/state/gameStore.ts"]
  store -->|"InputState + 1/60s dt"| engine["Simulation Engine<br/>src/domain/engine.ts"]
  engine -->|"stepVehiclePhysics"| phys["Drift & Brake Physics<br/>src/domain/physics.ts"]
  engine -->|"raycast LOS"| mem["NPC Memory Vectors<br/>src/domain/memory.ts"]
  mem -->|"suspicion + vehicle color"| rumor["Rumor Graph<br/>src/domain/rumor.ts"]
  rumor -->|"world state"| goap["GOAP Police Planner<br/>src/domain/goap.ts"]
  engine -->|"AudioCue[]"| audio["Web Audio Synth<br/>src/services/audioSynth.ts"]
  engine -->|"GameState"| render3d["Three.js WebGL2 + Bloom<br/>src/ui/GameCanvas.tsx"]
  render3d -->|"HudSnapshot"| hud["MDT HUD Overlay<br/>src/ui/HudOverlay.tsx"]
```

## How it works

1. **Fixed-timestep physics & Live Wire escalation.** `GameStore.advanceFrame` steps `stepSimulation` in deterministic `1/60s` increments using tuning constants in `src/domain/config.ts` (`920 px/s²` normal braking vs. `Space` handbrake drift). Extracting a payload activates the Live Wire multiplier (`1.0x` to `3.0x` over 60s) with rising police trace and a choice between the SW Safe House (Near Bank) or NE Harbor Heliport (Far Bank, `+35%` bonus). See `src/domain/engine.ts` and `src/domain/physics.ts`.
2. **Memory-driven NPCs, rumor graph & GOAP pursuit.** `updateNpcMemory` raycasts building line of sight to update `trust`, `fear`, `suspicion`, and `lastSeenVehicleColor`. `propagateRumors` passes sightings across witnesses and Precinct radio relays, while `planCopGoal` switches patrol cruisers between `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, and `PURSUIT`. See `src/domain/memory.ts`, `src/domain/rumor.ts`, and `src/domain/goap.ts`.
3. **Procedural Three.js 3D world & selective bloom.** `src/render3d/` builds beveled `ExtrudeGeometry` coupes with `LatheGeometry` wheels and chassis suspension lean, procedural PBR wet-asphalt/facade maps, a Rayleigh/Mie sky dome baked into `PMREMGenerator` IBL, `InstancedMesh` district buildings and landmarks (Pier 9 gantry crane, Club Helios marquee, Apex Tower spire, Precinct radar), a damped chase camera with dynamic FOV kick, and `EffectComposer` (`HalfFloatType` + `UnrealBloomPass` + `OutputPass`). See `src/render3d/cityWorld.ts` and `src/ui/GameCanvas.tsx`.

## AI stack disclosure

- **In-game AI**: Deterministic multi-agent GOAP planner (`src/domain/goap.ts`), raycasted NPC memory vectors (`src/domain/memory.ts`), and rumor-graph propagation (`src/domain/rumor.ts`) running locally in TypeScript with zero API keys required.
- **Demo narration**: Sarvam AI Text-to-Speech (`bulbul:v3`) used for the walkthrough voiceover.

## Quick start

Requires Node.js 20+.

```bash
git clone https://github.com/akashgamerz6575-spec/syndicate-wire.git
cd syndicate-wire
npm install
npm run dev   # http://localhost:5173
```

Run full typecheck, lint, unit tests, build, and Playwright WebGL + Axe suite:

```bash
npm run verify
```

## License and team

MIT, see [LICENSE](LICENSE).
Built by **Team Goat** · [akashgamerz6575@gmail.com](mailto:akashgamerz6575@gmail.com)
