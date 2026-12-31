# SYNDICATE WIRE: Neon-Noir Heist & Inspectable Multi-Agent City

SYNDICATE WIRE is a browser-playable, GTA-inspired driving and heist game where witnesses, informants, guards, and police cruisers run persistent memory vectors, a live rumor propagation graph, and GOAP pursuit planning at 60 FPS. Press `[TAB]` mid-chase to inspect every NPC's suspicion, rumor edges, and police intercept vectors directly on the canvas.

**[Live demo](https://syndicate-wire.vercel.app)** · **[Demo video](https://github.com/akashgamerz6575-spec/syndicate-wire/releases/download/v1.0.0/syndicate_wire_demo.mp4)**

![SYNDICATE WIRE with AI Telemetry Inspector active](demo/screenshots/ai-telemetry.png)

## Architecture

```mermaid
flowchart LR
  user([Player Input]) -->|"WASD / Space / E / Tab"| store["GameStore<br/>src/state/gameStore.ts"]
  store -->|"InputState + dt"| engine["Simulation Engine<br/>src/domain/engine.ts"]
  engine -->|"stepVehiclePhysics"| phys["Drift & Brake Physics<br/>src/domain/physics.ts"]
  engine -->|"raycast LOS"| mem["NPC Memory Vectors<br/>src/domain/memory.ts"]
  mem -->|"suspicion + vehicle color"| rumor["Rumor Graph<br/>src/domain/rumor.ts"]
  rumor -->|"world state"| goap["GOAP Police Planner<br/>src/domain/goap.ts"]
  engine -->|"AudioCue[]"| audio["Web Audio Synth<br/>src/services/audioSynth.ts"]
  engine -->|"GameState"| ui["Canvas + MDT HUD<br/>src/ui/GameCanvas.tsx"]
```

## How it works

1. **Drift, brake, and on-foot physics.** `stepVehiclePhysics` decomposes velocity into forward and lateral vectors using tuning values in `src/domain/config.ts`, applying `920 px/s²` normal braking vs. `1.85` lateral grip on handbrake drift (`Space`), and resolving AABB building collisions. See `src/domain/physics.ts`.
2. **Memory-driven NPCs & rumor propagation.** `updateNpcMemory` raycasts line of sight against city buildings to update each NPC's `trust`, `fear`, `suspicion`, and `lastSeenVehicleColor`. `propagateRumors` passes sightings across nearby NPCs and Precinct radio relays unless the player bribes informants (`E`) or breaks sightlines. See `src/domain/memory.ts` and `src/domain/rumor.ts`.
3. **GOAP police pursuit & inspectable telemetry.** `planCopGoal` evaluates preconditions for four patrol cruisers to switch between `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, and `PURSUIT`, while `HudOverlay` and `GameCanvas` render the MDT bar, target compass, Win/Bust result modal, and `[TAB]` telemetry overlay. See `src/domain/goap.ts` and `src/ui/HudOverlay.tsx`.

## AI stack disclosure

- **In-game AI**: Deterministic multi-agent GOAP planner (`src/domain/goap.ts`), raycasted NPC memory vectors (`src/domain/memory.ts`), and rumor-graph propagation (`src/domain/rumor.ts`) running locally in TypeScript with zero API key requirements.
- **Demo narration**: Sarvam AI Text-to-Speech (`bulbul:v3`) used to generate the walkthrough voiceover.

## Quick start

Requires Node.js 20+.

```bash
git clone https://github.com/akashgamerz6575-spec/syndicate-wire.git
cd syndicate-wire
npm install
npm run dev   # http://localhost:5173
```

Run tests and full verification:

```bash
npm run verify
```

## License and team

MIT, see [LICENSE](LICENSE).
Built by **Team Goat** · [akashgamerz6575@gmail.com](mailto:akashgamerz6575@gmail.com)
