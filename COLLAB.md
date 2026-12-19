# Neon Rush — Dual-AI Collaboration Guide

This file coordinates work between **Codex (Gameplay & Core Engineering)** and **Antigravity (Visuals, UI & Audio)** through the shared GitHub repository.

## Branches

| Role | Branch | Focus |
| --- | --- | --- |
| Codex | `codex/gameplay` | Physics, AI, Career, Upgrades, Race rules, Performance, Multiplayer, Integration |
| Antigravity | `antigravity/visuals` | UI/UX, HUD, Scenery, Lighting, Materials, Car visuals, Cinematics, Particles, Audio |
| Stable Release | `main` | Merged, tested, buildable baseline |

## File Ownership

### Antigravity (`antigravity/visuals`)
- UI & layout: `index.html`, `style.css`, `tour.css`
- Track visuals & environment: `scenery.ts`, `venues.ts`, `asphalt.ts`, `terrain.ts`
- Vehicle visuals & lighting: `car.ts`, `supercars.ts`, `porsche.ts`, `styling.ts`
- Effects, cinematics & audio: `particles.ts`, `effects.ts`, `cinematics.ts`, `celebration.ts`, `engine.ts`, `music.ts`

### Codex (`codex/gameplay`)
- Physics & drivetrain: `handling.ts`, `gearbox.ts`
- Race systems, AI & weather logic: `race.ts`, `career.ts`, `challenges.ts`, `finish.ts`, `weather.ts`
- Networking & cloud data: `server.mjs`, `net.ts`, `profile.ts`

### Shared (Coordinate before editing)
- `main.ts` — keep changes minimal and hook-based
- `world.ts` — shared world assembly & track props
- `tour.ts` — career/workshop logic + template markup
- `package.json` — dependencies & scripts

## Shared Interface Contracts

Document any new data fields, HUD hooks, or DOM IDs here before wiring them into `main.ts`:

- *(Example)* `sectorTimes`: `[number, number, number]` — planned for F1 sector timing UI.
- *(Example)* `pitState`: `'none' | 'entry' | 'servicing' | 'exit'` — planned for pit stop indicator.

## Current Sprint

### Codex (`codex/gameplay`)
- [ ] Racing AI (overtaking, defending, mistakes, driver personalities)
- [ ] Physics refinement (grip, drift, suspension feel, aerodynamics)
- [ ] F1 race mechanics (qualifying, sector timing, pit stops, ghost car)

### Antigravity (`antigravity/visuals`)
- [x] Polish driving HUD & dashboard (F1 / Forza Horizon telemetry style)
- [x] Track scenery, lighting, sky & asphalt surface polish
- [x] Unify main menu & garage visual theme with Workshop / Profile

## Handoff Notes

Leave brief notes after each merge or PR so the other agent knows what changed and what to hook up next.

- **2026-12-19 (Antigravity `antigravity/visuals` — Visual Sprint 3)**:
  - Upgraded sky shader in `world.ts` with 4-octave FBM drifting cumulus clouds visible across all weather states (warm sunlit dusk rims, bright white/blue day clouds, moody night clouds).
  - Added crisp atmospheric sun disc & Mie scattering halo for day/dusk, glowing moon with subtle craters, twinkling clear-night starfield, and enhanced lightning illumination on storm clouds.
- **2026-12-19 (Antigravity `antigravity/visuals` — Visual Sprint 2)**:
  - Enhanced `asphalt.ts`: upgraded planar reflection target to `512×288`, added micro-asphalt aggregate grain near the car, extended xenon headlight beam falloff, and enriched wet taillight reflections.
  - Purely visual shader tweak — zero gameplay/physics changes.

- **2026-12-19 (Antigravity `antigravity/visuals` — Visual Sprint 1)**:
  - Upgraded `#speed` cluster, `#transmission` gear badge, `#tach` redline glow, `#stats` F1-style left-accent broadcast card, and framed frosted `#map` minimap in `style.css`.
  - Unified `#garage` bar with frosted glass backdrop matching Workshop & Profile, and anchored `#garage #vehicle` cleanly above the bar (`position: absolute; bottom: calc(100% + 12px)`).
  - Zero gameplay `.ts` files touched — safe to merge alongside `codex/gameplay`.

- **2026-12-19 (Baseline on `main`)**:
  - Workshop button moved into `#garage` with neon highlight and responsive wrap.
  - Workshop panel docked full-height left with part icons, glassmorphic styling, large-screen scaling, slow turntable rotation, and drag-to-orbit.
  - WebSocket multiplayer server (`server.mjs`, port `5185`), client (`net.ts`), room lobby UI, real `carId`/`paint` rendering for remote players, solid collision between real players, pass-through AI cars.
  - Supabase Auth & Driver Profile modal (`profile.ts`, `supabase-setup.sql`) with cloud career sync and enlarged desktop layout.
  - Known follow-up: run `supabase-setup.sql` once in Supabase SQL Editor to create `public.profiles`.

## Merge & Verify Checklist

```powershell
git checkout main
git pull origin main
git merge codex/gameplay
git merge antigravity/visuals
npm test
npm run build
git push origin main
```
