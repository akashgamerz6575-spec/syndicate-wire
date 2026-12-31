# Starfield Labs Submission Packet — SYNDICATE WIRE (3D Three.js)

- **Hackathon**: Ultimate AI Game Hackathon (`https://starfieldlabs.ai`)
- **Team Name**: `Goat`
- **Registration Email**: `akashgamerz6575@gmail.com`
- **Track**: AI Game Development
- **License**: MIT

---

## Ready-to-Paste Submission Fields

### Project Title
SYNDICATE WIRE — 3D Neon-Noir Heist & Inspectable Multi-Agent City

### Short Summary (<= 280 chars)
GTA-inspired Three.js 3D heist game where every witness, informant, and police cruiser runs persistent memory vectors, a live rumor propagation graph, and GOAP pursuit planning at 60 FPS—plus a [TAB] 3D AI Telemetry Inspector.

### Long Description (What It Does & How We Built It)
SYNDICATE WIRE is an original, browser-playable 3D neon-noir driving and heist game built with Three.js (WebGL2), React 19, TypeScript, and Web Audio API with zero external API key paywalls.

Players drive sculpted 3D coupes (with separated braking vs. handbrake drift, chassis pitch/roll suspension, spinning/steering wheels, and dynamic turbo FOV kick) or move on foot across four distinct 3D districts (Docks with Pier 9 gantry crane, Neon Strip, Financial Core, Metro Precinct) to accept contracts, extract payloads, ride the Live Wire risk/reward multiplier (`1.0x -> 3.0x`) to either the Near Bank Safe House or Far Bank Heliport (`+35%` bonus), and manage 1–5 star police heat.

Instead of scripted waves or tacked-on LLM chatboxes, the simulation separates deterministic multi-agent AI into pure TypeScript modules (`src/domain/`):
- **Persistent NPC Memory Vectors (`memory.ts`)**: Witnesses, informants, guards, and cops track `trust`, `fear`, `suspicion`, and `lastSeenVehicleColor` with raycasted building line of sight.
- **Rumor Propagation Graph (`rumor.ts`)**: Sightings travel across nearby NPCs and precinct radio relays unless the player bribes informants (`E`) or breaks sightlines.
- **GOAP Police Planner (`goap.ts`)**: Four patrol cruisers dynamically select `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, or `PURSUIT` based on world-state preconditions.
- **Live 3D AI Telemetry Inspector (`[TAB]`)**: Renders floating 3D suspicion/trust bars, parabolic rumor propagation arcs, and police GOAP intercept lines directly in the 3D scene.

### AI Tools & Models Used (Disclosure)
- **In-Game AI Architecture**: Deterministic multi-agent GOAP planner, raycasted NPC memory vectors, and rumor-graph propagation (`src/domain/goap.ts`, `memory.ts`, `rumor.ts`).
- **Demo Voiceover**: Sarvam AI Text-to-Speech (`bulbul:v3`) used to narrate the walkthrough video.
- **Development Assistance**: AI-assisted coding and verification workflow.

### 2-Minute Demo Script
1. **0:00–0:20 — 3D Neon-Noir City**: Open SYNDICATE WIRE (`https://syndicate-wire.vercel.app`). Showcase the Three.js WebGL2 wet-asphalt reflections, Pier 9 gantry crane, sculpted amber coupe, and zero-setup 60 FPS chase camera.
2. **0:20–0:50 — Drift, Brake & Extraction**: Drive north to Pier 9, drift around corners (`Space`), press `E` to accept **PIER 9 LEDGER**, and extract the payload.
3. **0:50–1:25 — Live Wire & 3D AI Telemetry**: Toggle `[TAB]` **AI Telemetry Inspector** to expose 3D suspicion bars, glowing rumor arcs, and police cruisers switching to `PURSUIT` and `FLANK` as the Live Wire multiplier climbs (`1.0x -> 3.0x`).
4. **1:25–1:50 — Near vs. Far Bank & Result**: Choose between the SW Safe House or NE Far Bank Heliport (`+35%` bonus), bank the payout on the Win result screen, and press `R` for an instant new run.
