# Product Brief: SYNDICATE WIRE

## 1. User and Moment
A hackathon judge or player opening the browser on desktop or mobile who wants to experience a GTA-inspired living-city heist game within 10 seconds—without creating an account, pasting API keys, or downloading a 2 GB binary—and immediately see how AI-driven NPCs actually think, remember, and coordinate.

## 2. Core Loop
1. **Input**: The player drives (WASD / Arrow keys with drift physics, Spacebar handbrake, Shift turbo) or exits their vehicle (`F`) to infiltrate districts on foot, interact with fixers/informants (`E`), and complete heist contracts (stealing encrypted drives, hacking relay nodes, or extracting marked vehicles).
2. **System Computation**: Every frame and tick, the deterministic engine updates:
   - 2D rigid-body & lateral-grip drift physics for player and patrol vehicles
   - Persistent **NPC Memory Vectors** (`trust`, `fear`, `suspicion`, `lastSeenPos`, `lastSeenVehicleColor`) with real-time decay and event-driven spikes
   - **Rumor Propagation Graph** edges across witnesses, informants, and precinct dispatchers via line-of-sight, proximity, and radio hops
   - **GOAP (Goal-Oriented Action Planning) Police AI** evaluating preconditions and costs to select `Patrol`, `Investigate`, `Flank`, `Roadblock`, or `Pursuit`
3. **Next Action**: The player reads live scanner callouts, adapts tactics (ditching a hot car, bribing an informant, cutting through alleys, or toggling `[TAB]` to inspect live AI telemetry), and banks contract payouts at the safe house.

## 3. The Hard Thing
Replacing scripted enemy waves and stateless LLM chatboxes with a **coupled, deterministic multi-agent simulation**:
- **Memory Vectors** that persist per NPC and decay mathematically over time.
- **Rumor Propagation Graph** where witnessing a crime in the Docks physically travels node-to-node into Financial Core or Precinct dispatch unless intercepted or outrun.
- **GOAP Planner** where each police unit dynamically plans actions (`PatrolDistrict`, `InvestigateLastSeen`, `InterceptFlank`, `DeployRoadblock`, `DirectPursuit`) from world-state preconditions rather than hardcoded `if/else` state machines.

## 4. The Obvious Version vs. SYNDICATE WIRE
The obvious AI-generated version would be a static top-down map with an OpenAI chat sidebar for talking to one NPC and random enemies chasing the player's `(x, y)` coordinates.

**SYNDICATE WIRE** differs in three concrete mechanics:
1. **Zero-LLM-Dependency Living World**: All NPC memory, rumor spread, and police GOAP planning run deterministically at 60 FPS in pure TypeScript (`src/domain/`), so the game is 100% playable offline/on-edge with zero API key walls.
2. **Information Warfare & Witness Propagation**: Police do not magically know your position. A witness must see you, build suspicion, and propagate a rumor along the graph to a patrol unit or radio relay before heat escalates.
3. **Inspectable AI Telemetry (`[TAB]`)**: Instead of hiding AI behind flavor text, pressing `TAB` (or tapping the Telemetry button) renders live memory vector bars, rumor propagation edges, and each cop's active GOAP goal/plan directly over the city canvas.

## 5. Signature Interaction
Toggling **`[TAB]` AI Telemetry Inspector** mid-chase to watch a witness's suspicion spike, see a yellow rumor edge fire across the street grid to a nearby informant or patrol cruiser, and watch that cruiser's GOAP planner instantaneously switch from `Patrol` to `Flank` with its predicted intercept vector drawn on the map.

## 6. Out of Scope
- 3D WebGL / photorealistic rendering (we use a crisp, high-framerate 2D tactical neon-noir canvas).
- Multiplayer networking or persistent cloud accounts (all state is local/session-based with optional `localStorage` career persistence).
- External paid API requirements (no mandatory OpenAI/ElevenLabs keys).
