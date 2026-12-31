# Starfield Labs Submission Packet — SYNDICATE WIRE

- **Hackathon**: Ultimate AI Game Hackathon (`https://starfieldlabs.ai`)
- **Team Name**: `Goat`
- **Registration Email**: `akashgamerz6575@gmail.com`
- **Track**: AI Game Development
- **License**: MIT

---

## Ready-to-Paste Submission Fields

### Project Title
SYNDICATE WIRE — Neon-Noir Heist & Inspectable Multi-Agent City

### Short Summary (<= 280 chars)
GTA-inspired browser heist game where every witness, informant, and police unit runs persistent memory vectors, a live rumor propagation graph, and GOAP pursuit planning at 60 FPS—plus a [TAB] AI Telemetry Inspector.

### Long Description (What It Does & How We Built It)
SYNDICATE WIRE is an original, browser-playable neon-noir driving and heist game built in React 19, TypeScript, HTML5 Canvas 2D, and Web Audio API with zero external API key paywalls.

Players drive (with lateral-grip drift physics, dedicated braking, and turbo) or move on foot across four city sectors (Docks, Neon Strip, Financial Core, Precinct) to accept fixer contracts, extract payloads, evade 1–5 star police heat, and bank loot at the Safe House.

Instead of scripted enemy waves or tacked-on LLM chatboxes, the simulation separates deterministic multi-agent AI into pure TypeScript modules (`src/domain/`):
- **Persistent NPC Memory Vectors (`memory.ts`)**: Witnesses, informants, guards, and cops track `trust`, `fear`, `suspicion`, and `lastSeenVehicleColor` with raycasted building line-of-sight.
- **Rumor Propagation Graph (`rumor.ts`)**: Sightings travel across nearby NPCs and precinct radio relays unless the player bribes informants (`E`) or breaks line of sight.
- **GOAP Police Planner (`goap.ts`)**: Four patrol units dynamically select `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, or `PURSUIT` based on world-state preconditions and unit roles.
- **Live AI Telemetry Inspector (`[TAB]`)**: Toggles real-time memory bars, rumor edges, and GOAP intercept vectors directly over the city canvas.

### AI Tools & Models Used (Disclosure)
- **In-Game AI Architecture**: Deterministic multi-agent GOAP planner, raycasted NPC memory vectors, and rumor-graph propagation (`src/domain/goap.ts`, `memory.ts`, `rumor.ts`).
- **Demo Voiceover**: Sarvam AI Text-to-Speech (`bulbul:v3`) used to narrate the walkthrough video (`scripts/make_demo_video.py`).
- **Development Assistance**: AI-assisted coding and verification workflow.

### 2-Minute Demo Script
1. **0:00–0:20 — Instant Playable City**: Open SYNDICATE WIRE in the browser. Highlight the zero-setup 60 FPS canvas, top MDT telemetry bar, and directional compass to Pier 9.
2. **0:20–0:50 — Contract & Drift Physics**: Drive north into Docks, drift around Pier 9 Warehouse (`Space`), and press `E` to accept **PIER 9 LEDGER**. Hold position at the terminal to extract the payload.
3. **0:50–1:25 — Rumor Graph & GOAP Police**: Toggle `[TAB]` **AI Telemetry Inspector** to expose live NPC suspicion bars, amber/red rumor propagation edges, and patrol cruisers switching from `PATROL` to `PURSUIT` and `FLANK`.
4. **1:25–1:50 — Escape, Bank & Result**: Outrun units back to the Financial Core Safe House, press `E` to bank the payout on the result screen, and press `R` for an instant new run.
