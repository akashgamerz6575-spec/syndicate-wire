# Hackathon Brief: Ultimate AI Game Hackathon (Starfield Labs)

- **Slug**: `ultimate-ai-game-hackathon-2026`
- **Event**: Ultimate AI Game Hackathon
- **Organizer**: Starfield Labs (evolution of lablab.ai)
- **Platform & URL**: Starfield Labs — `https://starfieldlabs.ai`
- **Registration Email**: `akashgamerz6575@gmail.com`
- **Team Name**: `Goat` (Solo entry; 1–6 members allowed)

---

## 1. Core Problem Statement & Tracks

- **Theme / Prompt**: Inspired by *GTA VI*, build and ship an **original, playable video game** using AI tools and technologies to design worlds, write/generate characters, drive gameplay mechanics, and create living NPCs.
- **Tracks & Focus Areas**:
  - **AI Game Development** (primary open track)
  - **Focus Areas**:
    - **Characters & NPCs**: Living, memory-driven non-player characters with dynamic dialogue and reactive behavior.
    - **Controls & Handling**: Smooth, responsive player input, camera handling, and game physics.
    - **AI-Assisted Game Design**: Procedural/agentic systems and transparent AI stack disclosure.
- **Mandatory Technology**: Any game engine or AI stack is permitted, provided the AI models/tools/APIs used are explicitly disclosed in the `README.md` and submission form.

*(Note: Higher-ranked `cloud9-jetbrains-skys-the-limit-2026` was evaluated first and skipped because its official rules require building in a JetBrains IDE/tool such as IntelliJ, PyCharm, WebStorm, Rider, or Junie; `twilio-voice-ai-hackathon-2026` and `nebius-ai-builder-hackathon-2026` require paid/gated external API accounts; `forge-2027-great-lakes-hackerearth` is currently in Phase 1 ideation only with an in-person Chennai finale; `developerweek-2027-hackathon` does not launch until Jan 25, 2027.)*

---

## 2. Judging Criteria & Weights

Starfield Labs evaluates submissions on a **1-to-5 scale** across four core pillars:

1. **Application of Technology**: How effectively and creatively AI models, agentic architectures, and AI tooling are integrated into gameplay (not just tacked-on chatboxes).
2. **Gameplay & Controls**: Smoothness of movement, driving/camera handling, responsiveness, and overall fun/playability.
3. **Characters & World / Technical Execution**: Responsive AI behaviors (living NPCs with memory/rumor propagation, smart pursuit/pathfinding) and clean, reliable software architecture.
4. **Originality & Overall Polish**: Inventiveness, visual craft, audio feedback, and completeness relative to the GTA-inspired living-city theme.

---

## 3. Previous Winners & Winning Patterns

Analysis of past Starfield Labs / lablab.ai game hackathon finalists and winners (e.g., *NPCVerse AI*, *Affekt Engine*, *VIRAL*, *Pasar Malam — Night Courier*):
- **Memory-Driven NPCs beat stateless chatbots**: Winning projects separate deterministic game-state/emotion/memory logic from dialogue generation, so NPCs remember past player actions, spread rumors, and change behavior over time.
- **Browser-playable, zero-setup demos win judges**: Judges test dozens of entries; an instant-load Vercel web build with smooth 60 FPS controls and zero API-key paywalls dramatically outperforms downloadable binaries.
- **Systemic world reactivity**: Living-world mechanics (witnesses, rumors, dynamic dispatch, adaptive difficulty) create emergent moments that shine in a <5 minute demo video.

---

## 4. Rules & Constraints

- **Eligibility**: Global, free to join, ages 18+.
- **Team Size**: 1 to 6 members (solo allowed; Team `Goat`).
- **Originality & Fresh Code**: Must be an original, playable game built within the hackathon window; authentic attribution of all AI tools/models required in `README.md`.
- **Submission Deliverables**:
  - **Project Title** + **Short Summary** (max 280 chars) + **Long Description** (min 100 words: problem, solution, mechanics).
  - **Tracks & Tech Stack**: Explicit list of AI tools/models/APIs used.
  - **Public GitHub Repository** (open-source, clear setup instructions).
  - **Live Playable URL** (Vercel deployment).
  - **Video Demo**: Gameplay + pitch video (under 5 minutes, MP4/WebM; our pipeline targets <2 min).

---

## 5. Time Limit & Milestones

- **Build Period**: November 30, 2026 – January 31, 2027
- **Submission Deadline**: January 31, 2027 / February 1, 2027 (04:29 AM IST)
- **Recommended Build Budget**: Complete full build, Playwright + Axe verification, Vercel deployment, GitHub release with Sarvam AI demo video, and submission package today (2026-12-31).

---

## 6. Resources Provided

- **Prizes**: PS5 Pro + GTA VI for every winning team member, plus partner credits (e.g., ElevenLabs creator perks) and Starfield Labs XP.
- **Recommended Stack**: Open web stack (Next.js / React + HTML5 Canvas 2D/WebGL + Web Audio API) deployed to Vercel so anyone can play immediately in-browser without gated API keys.

---

## 7. Deployment Target & Instructions

- **Target**: Vercel (production web app) + GitHub public repo under `akashgamerz6575-spec`.
- **Build & Health Check**: `npm run build`, unit/engine tests (`vitest` / `node --test`), Playwright end-to-end + `@axe-core/playwright` accessibility audit, zero console/page errors.
- **Environment Variables**: None required for core gameplay (100% playable out-of-the-box via deterministic GOAP + Rumor-Graph + Semantic Dialogue Engine; optional `OPENAI_API_KEY` / `SARVAM_API_KEY` enhancement if present).

---

## 8. Recommended Project Concept: **SYNDICATE WIRE**

A **GTA-inspired neon-noir open-district heist & social-stealth action game** playable at 60 FPS in the browser:

- **Core Gameplay**: Drive (with real drift physics, headlights, and turbo) or move on foot across a multi-district coastal city (Docks, Neon Strip, Financial Core, Precinct). Accept dynamic contracts from fixers, evade 1–5 star police heat, and manage your reputation.
- **Differentiating AI Architecture**:
  1. **Memory-Driven NPCs & Rumor Graph**: Fixers, informants, and patrol captains maintain persistent **Trust / Fear / Suspicion** vectors. Actions in one district propagate as rumors across connected NPCs, altering contract payouts, bribes, and ambushes.
  2. **Deterministic GOAP Pursuit & Patrol AI**: Police units coordinate via flank/intercept vectors and live scanner callouts based on your last-seen vehicle, color, and speed.
  3. **Live AI Telemetry Inspector (`[TAB]`)**: Judges can toggle a real-time overlay inspecting NPC memory vectors, active GOAP goals, and rumor propagation edges as they play.
  4. **Procedural Web Audio Synth & Police Scanner**: Real-time engine hum, tire screech, siren Doppler, and synthesized dispatch cues with zero external asset failures.
