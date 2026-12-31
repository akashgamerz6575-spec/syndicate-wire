# SYNDICATE WIRE: Neon-Noir Heist & AI Telemetry Game

A browser-playable, GTA-inspired open-district heist and social-stealth game built for the Ultimate AI Game Hackathon. Instead of a static map with a tacked-on chatbox, it runs a deterministic 60 FPS simulation coupling drift physics, persistent NPC memory vectors, a live rumor-propagation graph, and GOAP police pursuit AI.

**[Live demo](https://akashgamerz6575-spec.github.io/syndicate-wire/)** · **[Demo video](https://github.com/akashgamerz6575-spec/syndicate-wire/releases/download/v1.0.0/syndicate_wire_demo.mp4)**

![SYNDICATE WIRE AI Telemetry Inspector showing live NPC suspicion cones and memory bars](demo/screenshots/ai-telemetry.png)

## Architecture

```mermaid
flowchart LR
  user([Player]) -->|"WASD / Space / E / Tab"| ui["UI & Canvas<br/>src/ui/GameCanvas.tsx"]
  ui -->|"InputState"| store["State Store<br/>src/state/gameStore.ts"]
  store -->|"stepSimulation(dt)"| engine["Simulation Engine<br/>src/domain/engine.ts"]
  engine --> physics["Drift & Collision<br/>src/domain/physics.ts"]
  engine --> memory["NPC Memory & LOS<br/>src/domain/memory.ts"]
  memory --> rumor["Rumor Graph<br/>src/domain/rumor.ts"]
  rumor --> goap["GOAP Police AI<br/>src/domain/goap.ts"]
  engine -->|"AudioCue[]"| audio["Web Audio Synth<br/>src/services/audioSynth.ts"]
  engine -->|"GameState"| ui
```

## How it works

1. **Drift physics & on-foot stealth.** Lateral-grip velocity decomposition lets vehicles break traction on handbrake (`Space`) while leaving decaying skid marks and colliding cleanly against district buildings. See `src/domain/physics.ts`.
2. **Persistent NPC memory vectors.** Witnesses, informants, guards, and police cruisers cast line-of-sight rays against buildings and maintain decaying `trust`, `fear`, and `suspicion` vectors plus `lastSeenPos`. See `src/domain/memory.ts`.
3. **Rumor propagation graph.** Suspicious witnesses and guards propagate alerts across proximity and radio edges to police units, unless an informant's trust is raised via a bribe (`E`). See `src/domain/rumor.ts`.
4. **GOAP police pursuit.** Each cruiser evaluates world-state preconditions to plan `PATROL`, `INVESTIGATE`, `FLANK`, `ROADBLOCK`, or `PURSUIT`, inspectable live with `[TAB]`. See `src/domain/goap.ts`.

## Quick start

Requires Node.js 22+ (tested on Node 24.13.0). No API keys or environment variables are required.

```bash
git clone https://github.com/akashgamerz6575-spec/syndicate-wire.git
cd syndicate-wire
npm install
npm run dev   # http://localhost:5173
```

Run tests and full verification:

```bash
npm run test       # Vitest unit tests (src/domain/__tests__/engine.test.ts)
npm run test:e2e   # Playwright E2E + Axe accessibility checks
npm run build      # TypeScript check + Vite production bundle
```

## AI tooling disclosure

- **Development & architecture**: Built with Antigravity AI coding assistant for TypeScript engine scaffolding, Playwright verification, and documentation.
- **Demo narration**: Voiceover in the [v1.0.0 release demo video](https://github.com/akashgamerz6575-spec/syndicate-wire/releases/download/v1.0.0/syndicate_wire_demo.mp4) synthesized using Sarvam AI Text-to-Speech (`bulbul:v3`).
- **In-game AI**: 100% deterministic client-side GOAP planner, raycasted line-of-sight memory vectors, and rumor-propagation graph (zero external LLM calls required at runtime).

## License and team

MIT License, see [LICENSE](LICENSE).
Built by **Team Goat** · [akashgamerz6575@gmail.com](mailto:akashgamerz6575@gmail.com)
