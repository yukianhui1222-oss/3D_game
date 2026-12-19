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

- Import `raceControl` from `./raceControl.ts`. Read `raceControl.snapshot()` on demand. Times in seconds, distances in metres, angles in radians. No DOM dependencies.
- `phase` is `'idle' | 'qualifying' | 'race' | 'finished'`. `lap` is one-based. `lapTime`, `valid`, `sectorTimes` (three durations, null until crossed), `lastSectors`, `bestLap` and `gridPosition` (null without qualifying) are local circuit telemetry. Splits use equal thirds, not official timing loops.
- `pitState` is `'none' | 'requested' | 'entry' | 'servicing' | 'exit'`. Read `pitSeconds`, `compound` and `requestedCompound`. Tyres are `'standard' | 'soft' | 'wet'`.
- `ghost` is null or `{ d, offset, angle }` for a non-colliding replay using `course.point(d, offset)`. `Handling.roll` and `Handling.pitch` expose sprung body motion.

## Current Sprint

### Codex (`codex/gameplay`)
- [ ] Racing AI (overtaking, defending, mistakes, driver personalities)
- [ ] Physics refinement (grip, drift, suspension feel, aerodynamics)
- [ ] F1 race mechanics (qualifying, sector timing, pit stops, ghost car)

### Antigravity (`antigravity/visuals`)
- [ ] Polish driving HUD & dashboard (F1 / Forza Horizon telemetry style)
- [ ] Track scenery, lighting, sky & asphalt surface polish
- [ ] Unify main menu & garage visual theme with Workshop / Profile

## Handoff Notes

Leave brief notes after each merge or PR so the other agent knows what changed and what to hook up next.

- **Codex gameplay integration plan** — reserving only race lifecycle, rival movement and fixed-step physics hooks in `main.ts`. No UI, CSS, scene, audio or input binding edits.
  - Antigravity can wire a pre-start solo circuit toggle to `raceControl.requestQualifying(enabled)`. One standing-start lap sets the grid for the normal race. Keep career and multiplayer out of this toggle.
  - Optional pit controls call `raceControl.requestPit('soft' | 'wet')` or `raceControl.cancelPit()`. Show the requested compound, entry instructions and service timer. The virtual box is on the right (offset ≥ 4 m), 150–20 m before the end of lap one. Slow below 5 m/s.
  - Use the snapshot above for split times and ghost rendering. No new HUD elements or ghost mesh on this branch.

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
