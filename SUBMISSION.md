# Starfield Labs Submission Package — SYNDICATE WIRE

- **Hackathon**: Ultimate AI Game Hackathon (Starfield Labs)
- **Team Name**: Goat
- **Registration Email**: akashgamerz6575@gmail.com
- **GitHub Repository**: https://github.com/akashgamerz6575-spec/syndicate-wire
- **Live Playable URL**: https://akashgamerz6575-spec.github.io/syndicate-wire/
- **Demo Video Release URL**: https://github.com/akashgamerz6575-spec/syndicate-wire/releases/download/v1.0.0/syndicate_wire_demo.mp4
- **Vercel Status**: Local production build verified; `vercel --prod --yes` requires interactive `vercel login` / `VERCEL_TOKEN` (live URL currently hosted on GitHub Pages).

---

## Ready-to-Paste Submission Fields

### Project Title
SYNDICATE WIRE

### Short Summary (max 280 chars)
A neon-noir GTA-inspired open-district heist & social-stealth game running at 60 FPS in-browser, powered by persistent NPC memory vectors, a live rumor-propagation graph, GOAP police pursuit AI, and a toggleable [TAB] AI Telemetry Inspector. (244 chars)

### Tracks & AI Tech Stack
- **Tracks**: AI Game Development, Characters & NPCs, Controls & Handling
- **AI & Tech Stack**:
  - Client-side Goal-Oriented Action Planning (GOAP) police pursuit AI (`Patrol`, `Investigate`, `Flank`, `Roadblock`, `Pursuit`)
  - Persistent NPC Memory Vectors (`trust`, `fear`, `suspicion`, `lastSeenPos`) with raycasted building line-of-sight
  - Live Rumor Propagation Graph (`PROXIMITY` and `RADIO` channels)
  - TypeScript, React 19, Vite, HTML5 Canvas 2D, Web Audio API procedural synth
  - AI Tooling Disclosure: Antigravity AI coding assistant (scaffolding & verification), Sarvam AI `bulbul:v3` TTS (demo video narration)

### Long Description (What It Does & How We Built It)
**Problem**: Many AI game entries bolt an LLM chatbox onto a static map while enemies still chase the player's `(x, y)` coordinates blindly.

**Solution**: **SYNDICATE WIRE** couples authentic 2D drift-physics driving and on-foot infiltration with an inspectable multi-agent AI simulation across four neon-noir districts (*Docks*, *Neon Strip*, *Financial Core*, *Precinct*).

**How We Built It**:
- **Pure TypeScript Simulation (`src/domain/`)**: Separated cleanly from React/DOM so physics, memory, rumor spread, and GOAP planning run deterministically at 60 FPS with zero API keys or setup friction.
- **Drift & On-Foot Physics (`physics.ts`)**: Decomposes vehicle velocity into forward and lateral components so handbraking (`Space`) drops lateral grip for controllable drifts, skid marks, and Web Audio tire screeches.
- **Memory Vectors & Rumor Graph (`memory.ts`, `rumor.ts`)**: Witnesses, informants, guards, and cruisers cast line-of-sight rays against buildings. Sighting a speeding or wanted player spikes suspicion and propagates rumors across nearby NPCs and police radio—unless you bribe informants (`E`) to silence their channel.
- **GOAP Police Pursuit (`goap.ts`)**: Cruisers dynamically plan `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, or `PURSUIT` based on preconditions and unit roles.
- **Live `[TAB]` AI Telemetry Inspector**: Pressing `Tab` renders NPC memory bars, active rumor edges, and GOAP intercept vectors directly on the live game canvas.

### 2-Minute Demo Script (58s Recorded)
1. **0:00–0:15**: Spawn in the Docks in the amber coupe, accelerate north (`W`) and execute a handbrake drift (`Space + D`) toward Pier 9 Ledger.
2. **0:15–0:35**: Press `Tab` to open the live **AI Telemetry Inspector**, showing J. Mercer's line-of-sight cone turning red as suspicion builds and displaying NPC memory bars and GOAP cruiser patrol vectors.
3. **0:35–0:58**: Accept the contract (`E`), extract the encrypted payload, evade intercepting cruisers, and bank loot at the Safe House.
