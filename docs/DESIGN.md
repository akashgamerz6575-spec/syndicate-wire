# Design Direction: SYNDICATE WIRE

## Aesthetic Direction
**Map / Canvas-First Tactical Noir** — justified because the core gameplay is spatial navigation, line-of-sight stealth, and real-time pursuit across a multi-district city grid, modeled after a police cruiser Mobile Data Terminal (MDT) and night-ops street radar. Dark mode (`#0B0E14` asphalt canvas) is required by the night-noir district setting and ensures high-contrast readability for vector roads, vehicle headlights, rumor edges, and GOAP intercept lines.

## Typography (Self-Hosted)
1. **Display / HUD Callouts**: `Barlow Condensed` (weights 600, 700) — condensed, high-legibility tactical headers, district names, and contract titles.
2. **Telemetry / Monospace Data**: `IBM Plex Mono` (weights 400, 500, 600) — scanner dispatches, speed/heat readouts, NPC memory vectors, and GOAP state labels.

## Color System
- **Neutral Ramp**:
  - `--bg-void: #0B0E14` (canvas asphalt & deep background)
  - `--bg-panel: #121722` (MDT HUD panels)
  - `--bg-elevated: #1A2130` (active controls / hover)
  - `--border-subtle: #263044` (1px hairline structural dividers)
  - `--text-primary: #F1F5F9`
  - `--text-muted: #8B9BB4`
- **Primary & Accent**:
  - `--primary: #F59E0B` (Signal Amber — primary actions, contract markers, active selection)
  - `--accent: #38BDF8` (Tactical Sky — player vehicle, telemetry grid, safe-house beacon)
- **Status Colors (Real State Only)**:
  - `--status-ok: #10B981` (Emerald — high trust, completed objective, clear status)
  - `--status-warn: #F59E0B` (Amber — suspicion rising, rumor propagating, heat 1–2)
  - `--status-danger: #EF4444` (Crimson — active pursuit, heat 3–5, hostile witness)

## Tokens (4px base)
- Spacing: `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-6: 24px`
- Radius: `--radius-sm: 2px`, `--radius-md: 4px` (sharp tactical hardware corners, no pill bloat)
- Borders: `1px solid var(--border-subtle)` (no heavy drop shadows, no glassmorphism blur)

## Domain Visual Artifact
**Cruiser Mobile Data Terminal (MDT) & Dispatch Wire**: Crisp 1px-bordered telemetry strips along the edges of the full-viewport canvas, showing live Heat Stars, District Name, Active Contract Objective, and a scrolling Police Scanner wire—never obscuring the central driving/stealth playfield.

## Wireframes

### Desktop (1440x900)
```
+-----------------------------------------------------------------------+
| [SYNDICATE WIRE]  DISTRICT: DOCKS   HEAT: **---   CASH: $4,200  [TAB] |
+-----------------------------------------------------------------------+
|                                                                       |
|                                                                       |
|                   FULL-VIEWPORT 2D GAMEPLAY CANVAS                    |
|                   (data-testid="workspace")                           |
|                   - Roads, buildings, neon signage,                   |
|                     vehicles, NPCs, headlights                        |
|                   - [TAB] toggles live Rumor Graph &                  |
|                     GOAP Intercept Vectors on canvas                  |
|                                                                       |
+---------------------------------------+-------------------------------+
| CONTRACT: Extract Relay Drive (Docks) | SCANNER: Unit-2 -> FLANK      |
| [WASD] Drive [Space] Drift [F] Exit   | [E] Interact [M] Audio        |
+---------------------------------------+-------------------------------+
```

### Mobile (390x844)
```
+-----------------------------------+
| SYNDICATE WIRE   HEAT:**  $4,200  |
| [CONTRACT: Extract Relay Drive]   |
+-----------------------------------+
|                                   |
|      PLAYABLE CANVAS (70% vh)     |
|      (data-testid="workspace")    |
|                                   |
+-----------------------------------+
| [D-PAD / STEER]   [DRIFT] [EXIT]  |
| [INTERACT (E)]    [AI TELEMETRY]  |
+-----------------------------------+
```
