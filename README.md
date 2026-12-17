# Neon Rush — Midnight Circuit

A single-player 3D arcade racer set in Bay City. Cars, towers, road markings and the sky are generated in the browser with Three.js. Rapier handles collisions at a fixed 60 Hz.

## Play

Use a WebGL 2 browser. With Node.js 22.18 or newer installed, run the following commands in the project directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use the arrows either side of the mode name, then press **Drive**.

- **Circuit race** — Complete two laps against four AI drivers. Resetting returns you to the last checkpoint and costs three seconds.
- **Free drive** — Explore the city streets without a timer. The personal record tracks top speed.
- **Hot pursuit** — Escape two patrols for 60 seconds. Stay at least 14 metres away to reduce the bust meter. Resetting adds 20 percentage points.

## Controls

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

Touch screens have on-screen driving controls. The garage offers five colours, three handling presets (Street, Drift and Turbo) and five visual settings (Dusk, Rain, Day, Night and Auto). Auto cycles over two minutes. Rain is a visual effect. Records and preferences use local browser storage where available.

## Build and test

```sh
npm test
npm run build
npm run preview
```

The build generates a static web app in `dist/` and a self-contained `dist/NeonRush.html`. Open the latter directly to play offline. The tests cover track geometry, reverse driving, checkpoint resets and the two-lap finish.

The game includes Three.js (MIT), Rapier (Apache 2.0), Orbitron and Rajdhani (SIL Open Font License 1.1). The build embeds their notices in both HTML outputs.
