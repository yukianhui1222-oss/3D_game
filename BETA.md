# Neon Rush · Beta playtest

## Driving

- Open **Season** for 20 events across five chapters. Each chapter has one Daily event. Earn at least two stars in a single featured run for 2,000 extra CR. The bonus pays once per UTC day across the career. The day is taken at the start of a run. Replays and retries start a new run. **Ranked** contains the promotion ladder and achievements. **2026 WDC** keeps a separate championship.
- In timed city drift events, hold Drift while turning or press both pedals while turning. Straighten for 1.35 seconds before time expires to bank the chain.
- A valid best lap enables PB Δ for the same circuit, car, setup and weather selection. Negative means faster at the same distance. Warnings and pit service take priority. Reference laps stay on this browser.
- Press **G** during driving to cycle Auto, Performance and Quality. The selection persists. Use Controls to change the key. Auto targets a maximum of 3.69 megapixels and Performance 1.44. Both adapt to sustained frame times. Quality keeps a fixed scale up to 8.29 megapixels. UI sizing stays independent.

## Standard gamepads

Activate the controller in the browser and start a race using the menu. Driving controls use the browser's standard gamepad layout. An embedded host must permit controller input. On unsupported devices the keyboard and touch controls remain available.

| Input (Xbox labels) | Action |
| --- | --- |
| Left stick | Progressive steering |
| RT / LT | Accelerate / brake and reverse |
| A / X | Boost / city drift |
| B / Y | Camera / reset |
| LB / RB | Shift down / up in manual mode |
| D-pad up / down | Engineer / limiter |
| D-pad left / right | Request medium / wet tyres |
| Start | Pause or resume |

Disconnecting an active pad releases its inputs and pauses solo play. Online races keep running. Kerbs and impacts use brief dual-rumble effects on compatible hardware.

## Build and checks

Use Node 22.18 and the locked dependencies. Run `npm ci` on a new checkout. Run `npm test`, `npm run test:online` and `npm run test:grid`. See [Alpha](ALPHA.md) for the grid simulation and room tests.

Use `npm run build` followed by `npm run audit:beta` and `npm run preview`. The npm build stages the active public assets and notices after bundling. A direct Vite invocation omits the vehicle files. Serve the entire dist directory over HTTP. The audit checks web entries, model headers, references, music, selected notices, stray development files and a 310 MB package budget.

## Before an external playtest

- Verify a physical controller, simultaneous pedal input, rumble, hot unplug and keyboard takeover on target devices. Check steering through a wet stint, then enter the pits. Check graphics while driving on low-end mobile hardware and a high-DPI desktop.
- Test fresh downloads under mobile bandwidth limits. The 11 car models still account for about 258 MB. The package size reduction removes retired files from distribution. It does not reduce the download size of those 11 active cars.
- Test authenticated saves on two devices and interrupted WAN races against a staging server. Offline rewards use the local clock. Validate competitive scores and any paid currency on the server before monetization.
- Record asset provenance and distribution terms for cars, liveries, sponsor marks, circuit data, music, radio, cover art, fonts and libraries. Replace or license unverified assets before offering a public commercial build. The runtime audit cannot establish rights.
