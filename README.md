# Neon Rush — Midnight Circuit

A single-player 3D arcade racer with five circuits and a free-roam city. The original arcade cars, towers, road markings and the sky are generated in the browser with Three.js. Rapier handles collisions at a fixed 60 Hz.

## Play

Use a WebGL 2 browser. With Node.js 22.18 or newer installed, run the following commands in the project directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use the arrows either side of the mode name, then press **Drive**.

- **Circuit race** — Complete two laps against four AI drivers. Resetting returns you to the last checkpoint and costs three seconds.
- **Free drive** — Find eight speed traps and beat your best speed at each one. Pause or tap the mini-map to see the district and your records in km/h. Unvisited traps are gold.
- **Neon relay** — Reach eight gates in order. Start with 12 seconds. Each intermediate gate adds 9 seconds and restores up to 32% nitro. Resetting returns you to the previous gate, costs 2 seconds and adds that penalty to your final time. The arrow points toward the next gate and the label previews the turn there.
- **Hot pursuit** — Escape two patrols for 60 seconds. Stay at least 14 metres away to reduce the bust meter. Resetting adds 20 percentage points.

## Tracks

Choose **Circuit race** or **Hot pursuit**, then open **Track** before pressing **Drive**. The preview shows the route and start line. The game remembers your selection and keeps separate records for each track and mode. Free drive and Neon relay use the Bay City street grid.

| Track | Lap | Layout |
| --- | --- | --- |
| Bay City | 1.82 km | Original waterfront circuit with a mix of turns |
| Ember Ridge | 4.88 km | Nine successive hairpins between sandstone cliffs |
| Jade Forest | 2.70 km | Alternating S-bends through the pines |
| Solar Speedway | 3.73 km | Two 1.3 km straights joined by sweeping bends |
| Port Express | 4.68 km | Six straights around the container docks |

## Garage

The 2023 Porsche 911 GT3 RS is selected on first launch. Press the model name to switch to the original NR Street R. Drag across the car to orbit the camera. Paint and vehicle selections are saved locally. Both cars use the same arcade handling presets in all four modes.

The compressed `gt3rs.glb` includes the exterior and seven textures from the supplied Porsche OBJ. It is bundled into the offline game. The original project is only needed to regenerate the asset with `node convert-gt3.mjs /path/to/Blender_Ready`. The converter expects the original 25-part OBJ and its textures directory.

## Controls

Open **Keys** in the garage or click the key hints while paused. Select a primary or alternate slot and press a key. Press Esc to cancel capture, or Delete to clear an alternate. A key already in use swaps with the old binding when both actions can keep a primary key. Esc always pauses or resumes the race. Add a second pause key if desired.

Choose **Save changes** to apply the layout across all modes in this browser. Closing the panel discards edits. **Restore defaults** resets the draft. Touch controls are independent.

Default keyboard layout

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Drift while turning at speed to refill nitro |
| Shift | Hold for nitro while moving forward |
| C | Cycle between three camera views |
| R | Reset vehicle |
| Esc | Pause or resume |

Link slides within 1.35 seconds to build a drift chain up to ×5. Straighten out to bank points before a heavy impact or reset breaks the chain. The pause screen shows your score and peak speed.

Touch screens have driving, camera and reset buttons. The garage offers five colours, three handling presets (Street, Drift and Turbo) and five visual settings (Dusk, Rain, Day, Night and Auto). Auto cycles over two minutes. Rain is a visual effect. Records and preferences use local browser storage where available.

## Build and test

```sh
npm test
npm run build
npm run preview
```

The build generates a static web app in `dist/` and a self-contained `dist/NeonRush.html`. Open the latter directly to play offline. The tests cover track geometry, reverse driving, checkpoint resets, the two-lap finish, relay timing, speed traps and drift scoring.

The game includes Three.js and meshoptimizer (MIT), Rapier (Apache 2.0), Orbitron and Rajdhani (SIL Open Font License 1.1). The build embeds their notices in both HTML outputs.
