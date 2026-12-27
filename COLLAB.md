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
- `pitState` is `'none' | 'requested' | 'entry' | 'servicing' | 'exit'`. Read `pitSeconds`, `compound` and `requestedCompound`. Tyres use `standard` (medium, legacy save ID), `soft`, `hard`, `inter`, `wet`.
- `ghost` is null or `{ d, offset, angle }` for a non-colliding replay using `course.point(d, offset)`. `Handling.roll` and `Handling.pitch` expose sprung body motion.
- `snapshot().draft` is slipstream strength from 0 to 1. `snapshot().drs` is `'off' | 'armed' | 'open'`. Both are automatic in local circuit races. No new input bindings.
- Permanent vehicle ID `6` is the original NR Formula 01. `nr.formulaPaint` uses the existing one-based paint convention. Local and remote car factories use `formula(color, env)`. No DOM changes.
- `setup()` sets `formula: true` only on ID 6. `handling.wheelspin` is the fractional excess rear wheel speed (0–0.35), separate from lateral drift score. The fixed-step drivetrain and rear wheel rotation consume it. No new controls.

## Current Sprint

### Codex (`codex/gameplay`)
- [x] Racing AI (overtaking, defending, mistakes, driver personalities)
- [x] Physics refinement (grip, drift, suspension feel, aerodynamics)
- [x] F1 race logic (qualifying, sector timing, pit stops, ghost replay data)

### Antigravity (`antigravity/visuals`)
- [x] Polish driving HUD & dashboard (F1 / Forza Horizon telemetry style)
- [x] Track scenery, lighting, sky & asphalt surface polish
- [x] Unify main menu & garage visual theme with Workshop / Profile

## Handoff Notes

- **Beta / Narrow displays** — existing tourStatus also carries the wallet on small screens so closeTour remains accessible. Gamepads with dual-rumble support use short collision and kerb pulses while driving.
- **Beta / Daily** — Career.dailyClaim stores the last rewarded UTC day, merged by max. Each chapter highlights one event, any featured two-star finish pays 2,000 CR once per UTC day across all chapters. The result receipt includes award.daily.
- **Codex / Beta** — shared hooks in main.ts and tour.ts. Season opens the existing event map, Ranked retains the ladder. Standard gamepad input runs during driving, Start toggles pause. G cycles Auto / Performance / Quality. RaceControl snapshot.delta is a nullable signed gap in seconds to the saved lap at the same distance (negative is faster). Reuse existing controls and HUD text slots. No new HTML, CSS or scene files required.

- **Alpha gameplay** — No new UI fields. The local brake assist reads track curvature, tyre grip and water independently of AI pace. Manual braking overrides boost. The shared race loop passes the field's formula mode and local surface conditions to rival physics. Career/season loading validates each record before sync. `ChampionshipState.generation` increments on intentional season reset. Older saves start at zero. `tour` calls `onSeasonReset` to queue cloud sync. Manual public rooms wait for the host, quick matches keep automatic AI backfill.

- **Race flow** — `snapshot().sessionBest` is the best valid lap in this session. `bestLap` remains the saved ghost benchmark. `gridPosition` is one-based, `gridSlot(i)` zero-based. Local GP total times use `nr.circuit.<track>.<laps>laps`. Legacy mixed-distance records remain in storage. An estimated finish gap is prefixed with `~`. Multiplayer start adds `countdownMs` with a 6000 ms fallback.

- **GP strategy** — `PitRun` exposes temperature in °C, water and localWater (0–1), wingDamage, floorDamage, engineDamage (0–1), puncture, repairTime, recommended and neutralised. Existing pit bar, tyre plan, notices and tower carry the readouts. Bindings 1–5 request S/M/H/I/W, T calls the engineer. Manual choices override automatic calls. No new layout or CSS required. Pit sync carries server climate, forecast and race control. Flag phases are green, local yellow, VSC, safety car, red and restart. Game timings are compressed for short races.

- **Tyre strategy** — Dry starts use medium, damp starts intermediate from 24% water, full wet from 55%. The slick-to-intermediate call starts at 28%, wet-to-intermediate at 41%, back to dry at 17%. Forecast and time to the box refine the call. Cancellation lasts one lap. Persistent floor and engine damage affect performance; tyre service clears punctures and repairs the front wing. A completed pass under caution adds five seconds, excluding pit and stationary traffic. Red flags pause race and service clocks; weather continues.


- **Williams and pit garages** — FW48 carries the No. 23 blue and silver livery in the GLB. The pit display uses the circuit samples and an illustrative systems graphic. The garage strip shares the release light. Red means occupied or held, amber means box requested, green is for actual release. Monaco uses the shallow layout.
- **Engineer** — Browser speech remains the source for both languages, including live position, gap and tyre data. Prefer natural voices when installed. No new UI fields or external audio dependencies.

- **2026 liveries** — Slots 13–16 load VF-26, FW48, A526 and VCARB 03 with embedded artwork. Keep the existing paint keys for saved garages. The shared wheel rig is in `mercedes.ts`. No extra decal pass is needed.
- **Finish classification** — `f1-ui.css` owns the grid. `fitFinishOverlay` reserves the camera toolbar and scales the natural grid to the remaining space. Keep pause-menu zoom off `.hasBoard`.

- **Opening launch** — `opening-launch.ts` owns the grid offsets, wheel travel, camera and timing. Zero seconds is clutch release, shared with `packSound` in `opening-audio.ts`. Use `passTime(slot)` for flyby cues so edits to the acceleration curve stay in sync. These poses and smoke samples run only during the opener.

- **Tyre life** — `PitRun.wear` is percent used, `changes` counts completed services. Both travel in `pitSync`. `pit-hud.ts` owns `#tyreHealth`, `#tyreLife`, `#tyreWear`, `#tyrePlan` and `#tyreFill` inside the timing panel. The first stop is suggested near half distance in races of 2+ laps. Keep the existing tyre buttons, cancel and limiter. Automatic requests use the same network command as a manual selection.

- **Codex / pit lane** — `pit-rules.ts` defines the signed entry side, entry and exit distances, speed lines, garage spacing and architectural palette per circuit. `pit-sequence.ts` shares corner timings between the crew poses in `pit-crew.ts` and the driver-only stereo effects in `pit-audio.ts`. Feed the pit audio the same service clock, cancel active sounds on pause/mute, and reset the cursor on restart. No new network fields or controls. Keep pit distances in signed metres around the lap line. `PitRun` in `pit.ts` owns box locks, compounds, stop timers and individual sanctions. `raceControl.pits` is the driver's instance. Keep the existing pit buttons and mount `#pitStage`, `#pitFine`, `#pitSpeed`, `#pitNotice` and `#pitLimiter` in `#f1Hud`. WebSocket `pit` commands carry tyre requests only. Server `pitSync` snapshots own service and penalties. Keep the shared simulation free of DOM and renderer imports.

- **Codex / pre-race layout and team radio** — The compact menu overlap has been addressed in `paddock.css`. Keep the selector inside the garage grid and the same aspect breakpoint as the garage camera. The loading photograph has a [CC BY-SA notice](cover-LICENSE.txt) in both builds. Keep corner warnings visual. `RaceEngineer` uses unwrapped distance and elapsed race time for bilingual position, gap and closing reports. The finish classification now includes all active rivals and configured laps.

- **Codex / Factory grid and track limits** — The showcase uses stock workshop settings, then the menu restores saved upgrades. Keep hero styling lazy so fresh grid models never display an extra wing. `track-limits.ts` follows the outer edge of the white ribbon in `world.ts` (GP 9.42 m, Bay 10.82 m). Keep the widths in sync if the paint changes. Wheel rigs expose unsteered tyre half-width on the spin pivot and steering on the direct child of the car group.

- **Codex / VCARB 03 and A526 front wings** — keep both flap layers on the front-wing map, the vertical supports in carbon and the nose on its own map. Check both sides from above after any material remap.
- **Codex / Alpine A526 finish** — `public/a526.glb` uses a shared map for `A526_TOP` and `A526_HALO_PINK`. Preserve its 2048 desktop resolution, separate wing UVs and the existing wheel nodes when re-exporting the No. 10 livery.
- **Codex / Haas VF-26 finish** — `VF26_HALO_WHITE` samples the upper half of `VF26_TOP` in `public/vf26.glb`. Both use one 2048 map on desktop. Preserve the separate wing and mirror UVs during export.
- **Codex / VCARB 03 finish** — the 2026 nose, wings and sides are baked into `public/vcarb03.glb`. Keep the wing UVs with their paint maps and preserve `VCARB_TOP` at 2048 on desktop for the nose lettering.
- **Codex / VCARB and opening** — `rigVcarbWheels` uses the current VCARB01 material batches and local axle dimensions. Recheck these if replacing its GLB. The start button waits for all slots, including one retry before a team-coloured fallback. `opening-audio.ts` supplies optional continuous throttle and shares the camera pass geometry with the film. Only the title transition requests a long engine release.

- **Codex / dual showcase** — `frameSplitHud` keeps the divider on the WebGL seam and clips it at the letterbox edges. Both labels stay on their own side. Keep the inset in sync with the film masks and minimum bar height. No new fields.

- **Codex / starting lights** — `preload-art.ts` uses the existing `#filmPreload` and `.fpScan` for the responsive race photograph and gradient. The original light, status, progress and start elements retain their IDs. The backdrop is embedded for offline use and the resize listener is removed on launch.

- **Codex / opening title** — the existing `#filmLogo` hosts the complete 11-team lockup from `opening-title.ts`. The title occupies the last 2 s of the 16 s daily cut or 1.2 s of the 5 s replay. The existing skip action and Space work after the start click. Keep the caption and wordmark as the first two children of `#filmLogo`.

- **Codex / opening playback** — keep the solo and paired shots on one WebGL canvas. The existing split labels and divider stay in place. Leave the bright `filmWipe` sweep inactive. The shot list stays stable after the start click. Every launch with cinematics enabled plays one 2 s solo and five 1 s pairs. Only `nr.openingHero` (one-based grid slot) is used to rotate the solo. Ignore legacy `nr.openingDay`, even after a manual skip. Background time advances loading lights only. Keep `#filmPercent` clear of the lower-right skip button. No new DOM IDs or CSS needed.

- **Codex / full calendar** — appended the remaining 16 venues from the original 2026 schedule at indices 9–24, preserving earlier IDs. The existing track selector consumes the same data. Shared racing and world hooks use a lap-distance hint for deck selection and separate colliders at Suzuka. No new controls or UI fields.

Leave brief notes after each merge or PR so the other agent knows what changed and what to hook up next.

- **Codex / GP expansion** — appended Spielberg, Interlagos, Albert Park and Austin to `circuits` at indices 5–8. The existing picker, network track index and records use the same contract. Shared `world.ts` routes these IDs to `gp-venues.ts` and `gp-landmarks.ts` with the existing countdown callback. No UI or CSS changes required. Use the same build on all multiplayer clients.

- **Codex / Formula 01 physics** — integrated with Antigravity's camera work at `b70b8ce`. Pressure rises with speed squared, rear traction responds to weather and tyres, and braking tapers as downforce falls. Circuit tuning limits drift and yaw by available grip. City handbrake slides remain available for career drift events. Optional telemetry can read `handling.wheelspin`. Verified both camera switches from the default view and a braking run on Monza in Chrome. No changes to camera placement or controls.

- **Codex / Formula 01** — dedicated vehicle and audio modules for the requested open-wheel car. Integrated the factory in `main.ts`, one new mount and lens entry, and an engine routing hook. Existing cars, UI, CSS, environment and music stay unchanged. The garage reads the fleet automatically. Only the Collector achievement threshold in shared `tour.ts` follows `fleet.length` (now 6). Online participants should all use the new build for car ID 6.
  - `formula().wing(open, dt)` follows the local DRS state at the physics rate. Reset the flap on vehicle reset, menu and finish. The synth uses the selected Gearbox profile and has no external audio dependencies.

- **2026-12-19 (Antigravity `antigravity/visuals` — F1 25 Cockpit Dash & Raindrops)**:
  - Added bottom-center F1 25 dual-ring telemetry dashboard (`#f1Dash`: live `BATT %` arc, 10-LED shift strip, big italic gear, `DRS OPEN` badge, `KPH`/`RPM` arc), active when driving NR Formula 01 in circuit races.
  - Added `#lensRain` canvas raindrop streaks overlay active during drizzle/rain/storm conditions (scales drop count & streak length with speed).
  - Enlarged `#f1Hud` dynamically aligned to `#map`, scaled all HUD elements for large screens, added `#cornerWarn` lookahead callout (`HAIRPIN`, `SHARP`, `S-BENDS / CHICANE`), and fixed W14 wheel rotation to stay inside native tilted `HUB_*` parents (`0.000mm` wobble).

- **2026-12-19 (Antigravity `antigravity/visuals` — F1 25 Handling Profile + Real W14)**:
  - Integrated real `public/w14.glb` Mercedes-AMG W14 model via `mercedes.ts` with exact tyre-centre `Box3` pivots and `updateMatrixWorld(true)` before `attach()`.
  - Tuned Formula 01 (`handling.ts`, `gearbox.ts`) toward F1 25 keyboard feel: seamless-shift torque cut reduced from `54%` to `18%` (`45 ms` shift), speed-sensitive steering filter (`0.017`), stronger progressive carbon braking (`19 + 28 * pressure`), planted downforce grip (`22 + 31 * pressure`), smoother launch traction, and stiffer ground-effect suspension roll/pitch.

- **2026-12-19 (Antigravity `antigravity/visuals` — F1 Camera & Feedback Handoff)**:
  - Added dedicated **NR Formula 01 (`id === 6`) camera rig** in `main.ts`: low & tight F1 chase view (`back: 6.3, up: 2.15`), TV wide chase (`8.8, 4.2`), authentic **T-Cam onboard view** (`back: 0.25, up: 1.18` looking down over the halo/nosecone/front tyres), stronger speed FOV rush (with extra DRS-open surge), and subtle high-speed vibration above 45 m/s (~162 km/h).
  - **Feedback for Codex (`codex/gameplay`)**: User tested Formula 01 and noted it still feels too arcade/unrealistic physically. Suggested next physics pass for `id === 6`:
    - Quadratic speed-sensitive aero downforce (planted at 220+ km/h, sharper low-speed mechanical balance / wheelspin).
    - Higher initial braking bite tapering off at low speed (F1 carbon-brake feel).
    - Reduce arcade drift-sliding feel on Formula 01 in favour of razor-sharp turn-in and kerb stability.

- **2026-12-19 (Antigravity `antigravity/visuals` — Visual Sprint 5 / Scenery + DRS & Draft HUD)**:
  - Merged Codex slipstream/DRS update (`faf4d88`) into `main` (`502bbc4`) and synced `antigravity/visuals`.
  - Added instanced trackside detail pass in `scenery.ts`: floodlight masts with glowing lamp heads, sponsor/advertising boards with cyan trim strips, and trackside shrubs/desert boulders.
  - Wired `snap.drs` (`DRS ARMED` / `DRS OPEN`) and `snap.draft` (`DRAFT XX%`) badges into `#f1Hud` (`index.html`, `style.css`, `main.ts`).

- **Codex overtaking** — the offline race field step runs before handling in `main.ts` to sample the same traffic for all five drivers. Optional HUD indicators can read `draft` and `drs` from the existing snapshot. Hide zero and off states. Armed means within one second at detection, open means active drag reduction. No visual or control changes required.
  - Slipstream is available on either lap. Automatic DRS uses 11 game-specific zones across five layouts on lap two. The wing closes under braking, throttle lift, drifting, damp conditions or at the zone end. No qualifying, free-drive or online speed gain.
  - Local timing hook `raceControl.finishTime` gives the interpolated crossing time before penalties. Use the existing results flow for classification and records. No multiplayer timing changes.

- **2026-12-19 (Antigravity `antigravity/visuals` — Visual Sprint 4 / F1 Integration)**:
  - Merged `codex/gameplay` (`815fe05`) and `antigravity/visuals` cleanly into `main` (`ef7d644`), then synced `antigravity/visuals`.
  - Wired all `raceControl` handoff hooks: Qualifying toggle (`#qualiToggle`), F1 telemetry & sector timing strip (`#f1Hud` with `S1/S2/S3`, `bestLap`, `valid`, `gridPosition`), Pit Stop controls (`PIT SOFT` / `PIT WET` / `CANCEL` + countdown), translucent cyan ghost replay car, and sprung body roll/pitch (`handling.roll`, `handling.pitch`) in `pose()`.

- **Codex gameplay ready for Antigravity** — `main.ts` hooks cover race lifecycle, rival movement and fixed-step physics. No UI, CSS, scene, audio or input binding edits.
  - Import `raceControl` from `./raceControl.ts`. Read `raceControl.snapshot()` once per HUD frame. Ignore telemetry when `phase === 'idle'` (including multiplayer).
  - Immediately before solo circuit start, call `raceControl.requestQualifying(enabled)`. Default off. During `phase === 'qualifying'` show a solo lap instead of position and two laps. The normal race starts automatically at the line. Read `gridPosition` during its countdown. A reset invalidates qualifying and puts the player last. Keep career and multiplayer out of this toggle.
  - Display `lap`, `lapTime`, `sectorTimes`, `lastSectors`, `bestLap` and `valid`. Splits are individual durations in seconds. A reset invalidates only the current lap for records.
  - Optional pit controls call `raceControl.requestPit('soft' | 'wet')` (returns whether accepted) or `raceControl.cancelPit()`. Show `pitState`, `requestedCompound`, `compound` and `pitSeconds`. The physical route follows `pitLayout(course.id).side` (+1 right, -1 left). Follow the lane through the timing line and use the assigned box. See the pit lane handoff above. Racing time and rivals continue.
  - When `ghost` is present, position a translucent, non-colliding vehicle at `course.point(ghost.d, ghost.offset)` using `ghost.angle` in radians. Hide it for null. Fastest valid runs use local storage by circuit/car/tune/parts/weather with in-memory fallback. Recording is capped at 6,000 samples (~10 minutes) per lap.
  - Body motion is available on the existing `handling.roll` and `handling.pitch` in radians. Positive values correspond to a right turn and acceleration respectively. Visual application, pit markers, controls and HUD are pending on the visuals branch.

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
