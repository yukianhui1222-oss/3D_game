# Neon Rush gameplay Alpha

## Repeatable checks

Use Node 22.18 or a compatible version with TypeScript stripping. Install the locked dependencies with `npm ci`.

| Command | Coverage |
| --- | --- |
| `npm test` | Physics, braking, AI, qualifying, seasons, saves, strategy, finish order and regressions |
| `npm run test:online` | Temporary loopback server, separate lobby modes, room capacity, AI fill, disconnect and resumed pit service |
| `npm run test:grid` | Seeded dynamic weather, 25 tracks, four laps, one reserved player slot and 21 AI cars per track at 60 Hz |
| `npm run build` | Type checking and web bundle |

The grid run checks finite telemetry, forward movement, at least one tyre change per AI and completion within 1,500 simulated seconds on each track. It tests server simulation without graphics or a human driver.

## Play checks

1. Start with a clean browser profile. Confirm eleven cars appear and skip reaches the menu.
2. Select Bahrain, Dynamic, four laps and 19 rivals. Check qualifying, restart, all five tyre requests, cancellation, pause and return to menu.
3. Hold throttle on a long bend with assistance enabled. Verify progressive braking and smooth reapplication. Repeat without assistance. Brake to a stop, then hold the brake for reverse.
4. Compare a normal GP and a championship round. Only the championship round should change the season. Reopen after a reset and check that an older cloud copy cannot revive the previous season.
5. Open two clients. A manually created lobby waits for its host. Quick Match starts a 22-car grid including AI. Reconnect during service and check tyre wear and penalties.

## Save behavior and scope

The career keeps one previous valid local snapshot when storage permits. Merge compares earned credits, runs and stars, in that order. Ties retain the local setup. Event awards combine without replaying payouts. Missing permanent purchases are reconciled against the selected balance. Existing saves begin at season generation zero.

Local career data is still browser-scoped. Use separate browser profiles for independent drivers. Test real cloud credentials, concurrent devices, hardware performance and WAN latency separately before a public beta. The Alpha checks do not cover commercial rights or store distribution.
