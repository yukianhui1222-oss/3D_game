# Neon Rush — Midnight Circuit

A single-player and multiplayer 3D arcade racer with 25 circuits and a free-roam city. The original arcade cars, towers, road markings and the sky are generated in the browser with Three.js. Rapier handles collisions at a fixed 60 Hz.

## Play

Use a WebGL 2 browser. With Node.js 22.18 or newer installed, run the following commands in the project directory.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use the arrows either side of the mode name, then press **Drive**.

Music and sound effects are on by default. If the browser blocks autoplay, click, tap or press a key to start audio. The speaker button mutes both and remembers your choice. The original synth track plays more quietly while driving and fades out when paused.

The opening uses your saved car and paint. Press **Space** or tap **Skip** during either cinematic. Starting from the garage shows a seven-second track preview before the usual countdown. Free drive goes straight from the preview to driving. Restart and Race again bypass the preview. To turn both sequences off, uncheck **Cinematics** in Controls and save. This preference stays in your browser.

- **Circuit race** — Complete two laps against four AI drivers. Resetting returns you to the last checkpoint and costs three seconds. At the finish your place and time lock in. The car keeps driving laps automatically behind the results until you choose **Race again** or **Main menu**. Disabling **Cinematics** skips the slow-motion camera sweep and keeps the post-race drive.
- **Free drive** — Find eight speed traps and beat your best speed at each one. Pause or tap the mini-map to see the district and your records in km/h. Unvisited traps are gold.
- **Neon relay** — Reach eight gates in order. Start with 12 seconds. Each intermediate gate adds 9 seconds and restores up to 32% nitro. Resetting returns you to the previous gate, costs 2 seconds and adds that penalty to your final time. The arrow points toward the next gate and the label previews the turn there.
- **Hot pursuit** — Escape two patrols for 60 seconds. Stay at least 14 metres away to reduce the bust meter. Resetting adds 20 percentage points.

## Career & Workshop

Open **Career → Tour** from the garage. Start with a Street R and 7,500 in-game credits (CR). All five cars stay available in Arcade. Career has its own active car, fixed event conditions and best results. Exiting restores your arcade track, weather and car. Handling presets, key bindings and fitted parts carry across both.

| Chapter | Total stars required | Events |
| --- | ---: | --- |
| First lights | 0 | Pier run, Street debut, Signal path, The getaway |
| After hours | 5 | Side business, Desert radio, Park express, Sodium lights |
| Apex division | 12 | Smoke trail, Blind signal, Hangar shift, Ardennes climb |
| Storm riders | 20 | Thunder chase, Waterline, Crosswind, Downpour |
| Midnight crown | 30 | Neon signature, Blackout, Last transmission, Midnight crown |

Clear three different events in a chapter to advance once you have enough stars. Clear all three support events in the last chapter to enter the Bahrain finale. The circuit rivals get faster each chapter. Win the finale for the champion title and a one-time 25,000 CR bonus. Collect all 60 stars for Legend. **Driver** shows nine milestones and your career totals.

* **Speed hunt** gives you 90 seconds to cross distinct speed traps in either direction. Pause for the map. Results lock as soon as you reach the target count.
* **Drift attack** gives you 75 seconds to bank points anywhere in the city. An unfinished slide does not count. Straighten up with at least 1.35 seconds remaining.
* **Circuit race**, **Neon relay** and **Hot pursuit** use their arcade rules plus the listed career goals. Pause to check your objectives. Leaving or restarting before the result pays nothing.

Meet the primary goal to bank stars. Each new star adds 750 CR once, and replaying a cleared event pays half the base purse. A win adds 1,200 CR, other qualifying podiums add 500 CR. Repeat runs can fill in missing stars without losing earlier ones. Times include penalties. Drift records use banked points, pursuit records use peak speed on successful escapes.

### Workshop

Browse with the arrows. **Buy & drive** selects a new career car. **Use in career** switches between owned cars for free. Open **Performance** to compare Sport, Pro and Elite with the current build. Buy each stage in order. Refit any owned stage for free or use **Fit stock** to remove all upgrades without losing them.

| Part | Effect per stage |
| --- | --- |
| Engine | +5% base acceleration and +3.5% cruising speed, with gearing adjusted |
| Turbo | Up to +8% acceleration, ramping in from 90 to 180 km/h |
| Tyres | +7% lateral grip and a tighter slide |
| Brakes | +9% braking force |
| Aero | Rear wing kit and up to +6% grip at high speed |
| Nitro | +15 capacity, +3 units per second while drifting |
| Weight | +3% base acceleration and +3% steering response |

The workshop compares unboosted top speed, full-tank duration and performance relative to the stock Street R. The driving line takes upgraded brakes, tyres and aero into account. **Style** is free on every car. Change the rim finish, underglow, vinyl and rear plate. Select a camera angle for a live preview.

Career data is saved locally in the current browser at the current site address. The offline file can have a separate save. Browsers that block storage keep progress only for the session.

### Finish cameras

After a circuit race, the camera cycles through Orbit, Front, Crane, Side and Chase while the car keeps driving. Press your camera key (**C** by default) or tap the arrows to hold a view. Tap **AUTO** to resume cycling. Winners get gold confetti and a gold rank. Disabling cinematics or requesting reduced motion starts with a steady chase view and no celebration effects. Manual camera selection remains available.

## Tracks

Choose **Circuit race** or **Hot pursuit**, then open **Track** before pressing **Drive**. The preview shows the route and start line. The game remembers your selection and keeps separate records for each track and mode. Free drive and Neon relay use the Bay City street grid.

| Track | Lap | Layout |
| --- | --- | --- |
| [Monza](https://www.formula1.com/en/racing/2025/italy) | 5.793 km | Long straights and chicanes through the park |
| [Silverstone](https://www.formula1.com/en/racing/2025/great-britain) | 5.891 km | Fast changes of direction and open airfield scenery |
| [Spa-Francorchamps](https://www.formula1.com/en/racing/2025/belgium) | 7.004 km | Forest loop with La Source and the Kemmel Straight |
| [Bahrain](https://www.formula1.com/en/racing/2025/bahrain) | 5.412 km | Desert straights, heavy braking and tight exits |
| Red Bull Ring | 4.318 km | Uphill hairpin, long acceleration zones and a downhill finish |
| Interlagos | 4.309 km | Downhill Senna S, tight infield and a climbing finish |
| Albert Park | 5.278 km | Fast lakeside bends and a technical final sector |
| [Circuit of the Americas](https://www.formula1.com/en/information/united-states-circuit-of-the-americas-austin.5RpZ6us0a3FoaoRxTMpbxI) | 5.513 km | Uphill first corner, fast esses and long back straight |
| Shanghai | 5.451 km | Unwind the long opening spiral and set up the back straight. |
| Suzuka | 5.807 km | Link the Esses, duck under the bridge and sweep through 130R. |
| Jeddah Corniche | 6.174 km | Skim the seawall and brake late at the final hairpin. |
| Miami | 5.412 km | Thread the stadium chicane before the back straight. |
| Gilles Villeneuve | 4.361 km | Chase the island hairpin and stay clear of the final wall. |
| Monaco | 3.337 km | Climb to Casino Square and dive through the harbour tunnel. |
| Barcelona-Catalunya | 4.657 km | Carry speed around Turn 3 and through the fast final curve. |
| Hungaroring | 4.381 km | Stay in rhythm through the hillside switchbacks. |
| Zandvoort | 4.259 km | Ride the dune crests and commit to the last sweeper. |
| Madring | 5.414 km | Find the right line through La Monumental and the exhibition halls. |
| Baku City | 6.003 km | Clear the castle section and go flat out along the boulevard. |
| Marina Bay | 4.927 km | Cross the river and sprint past the illuminated bay. |
| Hermanos Rodríguez | 4.304 km | Top out on the main straight and enter the stadium. |
| Las Vegas Strip | 6.201 km | Race past the Sphere into the long, neon-lit Strip. |
| Lusail | 5.419 km | Keep momentum through the triple right under the floodlights. |
| Yas Marina | 5.281 km | Use both straights before winding around the marina hotel. |
| Bay City | 1.816 km | Original waterfront circuit with a mix of turns |

The 24 Grand Prix tracks are unofficial arcade adaptations of the [original 2026 calendar](https://corp.formula1.com/formula-1-and-fia-announce-2026-calendar/). Monza is the initial selection. The layouts use [circuit coordinates by Tomislav Bacinger](https://github.com/bacinger/f1-circuits) under the [MIT license](circuits-LICENSE.txt). The game widens tight corners and scales each lap to the published length. Hand-shaped height curves use [F1's elevation ranges](https://www.formula1.com/en/latest/article/highs-and-lows-which-f1-track-has-the-most-elevation-changes-.7I9JEcBw3R2AqXbnJ6hyvc) and the [Eau Rouge and Raidillon climb](https://www.formula1.com/en/latest/article/explained-how-every-corner-at-the-circuit-de-spa-francorchamps-got-its-name.1o6cyXf5F6q9VFFcgMqTqs) as references. Heights between landmarks, widths and scenery are approximate. Grade affects speed, vehicle orientation and the chase camera. Suzuka uses separate collision layers for the overpass and the road below it. Bay City stays flat. The numbered boards mark approaches to slow corners. Each circuit has its own records.

## Garage

Use the arrows beside the car name to browse the garage. Drag across the car to orbit the camera. The game remembers your selection and each car's paint separately on this device. Existing Street R and GT3 RS saves still work.

| Car | Character |
| --- | --- |
| Porsche 911 GT3 RS | First-launch default, original handling |
| Veloce V12 | Low wedge body, stronger launch and higher speed limit |
| Strata LM | Roof scoop, dorsal fin and high rear wing, quickest steering and most lateral grip |
| Kairo GT | Long hood and quad round tail lights, loose rear for sliding |
| NR Street R | Original arcade coupe and handling |

The Veloce, Strata and Kairo are original, procedurally modelled cars. Their handling differences apply on top of the Street, Drift or Turbo preset in every mode. They also join the circuit race as rivals.

The compressed `gt3rs.glb` includes the exterior and seven textures from the supplied Porsche OBJ. It is bundled into the offline game. The original project is only needed to regenerate the asset with `node convert-gt3.mjs /path/to/Blender_Ready`. The converter expects the original 25-part OBJ and its textures directory.

## Controls

Open **Controls** in the garage or click the key hints while paused. Select a primary or alternate slot and press a key. Press Esc to cancel capture, or Delete to clear an alternate. A key already in use swaps with the old binding when both actions can keep a primary key. Esc always pauses or resumes the race. Add a second pause key if desired.

Choose **Save changes** to apply the layout across all modes in this browser. Closing the panel discards edits. **Restore defaults** resets the draft. Touch controls are independent.

The dashboard shows speed, engine RPM, shift lights and nitro. Automatic shifting is on by default. Tap the gear display or enable **Manual gearbox** in Controls to use the eight-speed manual. Watch for the red shift light. Downshifts that would exceed the redline are blocked. Touch players can use the + and − paddles. Each car has a synthesized engine with downshift blips and exhaust pops.

The optional racing line in Circuit race and Hot pursuit estimates cornering and braking speeds from the road geometry. Green means accelerate, amber means ease off, and red means brake. It does not account for traffic. Free drive and Neon relay keep their city navigation.

Default keyboard layout

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Drift while turning at speed to refill nitro |
| Shift | Hold for nitro while moving forward |
| Q / E | Shift down / up in manual mode |
| L | Toggle racing line on circuits |
| C | Cycle between three camera views |
| R | Reset vehicle |
| Esc | Pause or resume |

Link slides within 1.35 seconds to build a drift chain up to ×5. Straighten out to bank points before a heavy impact or reset breaks the chain. The pause screen shows your score and peak speed.

Touch screens have driving, camera and reset buttons. The garage offers five colours and three handling presets (Street, Drift and Turbo). Records and preferences use local browser storage where available.

## Weather

Click the current weather beside the handling preset in the garage. Select **Dynamic** for a race that starts clear and cycles through random rain and clearing spells. The first rain front arrives 8–14 seconds after the start. **Auto** keeps the original dry two-minute day/night cycle. Dusk, Day, Night, Rain, Drizzle, Heavy, Storm and Fog are fixed conditions.

The HUD reports the current sky and road state in changing or adverse weather. Pavement takes time to get wet and dry out. Wet tyres have less lateral grip and braking force. Rivals and the racing line adjust to match. Wetness is shared across the course. Puddles use local planar reflections updated every other frame. Headlights come on in darkness and low visibility. Weather sounds include wind, rainfall and thunder after lightning.

## Pit lane

The timing panel shows remaining tyre life, wear and the planned stop. Life turns amber at 30% and red at 15%. Grip falls progressively with wear. Distance, speed, steering and braking change the rate, and wet tyres last longer on a wet track. This is game balancing. The opening set is scaled to the race length, with a stop planned at half distance rounded up. A two-lap race calls you in at the end of lap one. Qualifying and one-lap sprints skip automatic stops.

Choose **PIT SOFT** or **PIT WET** before the final lap, or let the team call for softs or wets based on track moisture. The team can call earlier if life drops to 30%. **Cancel** before committing to the entry to stay out for this lap. You can still request tyres manually. There is no penalty for declining. Keep the limiter in AUTO for assisted speed control. The entry guide takes over steering 185 m before the opening for a booked stop. Distance is measured to the opening. Keep applying throttle to drive along the lane. The guide brakes to a stop at your team board, holds the car through any time penalty and tyre change, then releases it when the lane is clear. Without a request you can drive straight through. Reset only straightens the car inside the lane.

The HUD button cycles automatic, manual off and manual on. **B** engages manual limiting and toggles it on subsequent presses. Rebind it in Controls. Speed is checked at the entry stripe before automatic limiting. Limits are 80 km/h by default, 60 at Monaco, Zandvoort, Singapore and Bay City. Each of the 25 layouts in `pit-rules.ts` sets its own side, merge lengths, timing stripes and stall positions. They fit the game's widened straights and are approximate. Bay City is fictional. Yas Marina has a covered exit gallery on the right instead of a grade-separated crossover.

The external cameras blend to a service view during a stop. Press **C** to change camera or stay in T-Cam to watch from the cockpit. The mechanic rig follows service time, including after a network reconnect. The four wheel teams, two stabilisers and two jack operators use the car's own hub positions. Time penalties delay all work. Each wheel crew has a separate stroke and gun timing. The player hears synthesized stereo tool, hub and jack effects through the game sound toggle. Close-up animation is limited to four simultaneous crews within 65 metres including the player.

References include [F1's service sequence](https://www.formula1.com/en/latest/article/anatomy-of-a-pit-stop-how-do-f1-teams-service-their-cars-in-less-than-two.5p9LNdd8XJdvP4mRsXoGsB), the [Zandvoort circuit guide](https://www.circuitzandvoort.nl/en/presentation/) and FIA pit drawings for [Monaco](https://api.fia.com/system/files/decision-document/2026_monaco_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf#page=3) and [Montreal](https://www.fia.com/system/files/decision-document/2025_canadian_grand_prix_-_event_notes_-_circuit_map_pit_lane_emergency_exits_map_ers_battery_containment_area_red_zones.pdf#page=2).

[2026 FIA sporting regulations, Section B](https://api.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_b_sporting_-_iss_06_-_2026-04-28.pdf#page=15) inform the penalty types. Game settings live in `pit-rules.ts`. Entry excesses over 0, 5, 15 and 30 km/h trigger 5 seconds, 10 seconds, a drive-through or a 10-second stop-and-go respectively. Ordinary time penalties precede tyre service or count at the finish. Mandatory passes exclude service. Enter before a third crossing of the timing line. Unserved mandatory penalties issued in the last three laps convert to 20 or 30 seconds at the flag. Earlier unserved mandatory penalties cause disqualification.

Run `npm run test:online` to exercise two real sockets on loopback. Run `npm run server` with Node 22.18+ for multiplayer. The server validates the route, box occupancy, stationary time, penalties and finish. A dropped connection reserves the slot for 25 seconds. Reconnecting to the running race restores the last confirmed position and remaining service. Leaving deliberately forfeits the slot.

## Circuit scenery

The venues use original procedural models, with approximate placement and proportions for the widened road. The stands and buildings are scenery. The pit lane is driveable in circuit races. Five pairs of start lights follow the existing three-second countdown.

- [Monza](https://www.formula1.com/en/latest/article/engines-espresso-and-tifosi-passion-the-ultimate-fan-guide-to-monza.1rkB3TtIgupczEs1naB0C8) features a projecting podium, parkland and a crossing beneath the historic oval.
- [Silverstone](https://www.hilton.com/en-gb/hotels/bhxssgi-hilton-garden-inn-silverstone/) pairs the Wing with a hotel and footbridge on Hamilton Straight.
- [Spa](https://oversteer48.com/gold-4-spa-francorchamps/) has forested slopes and stepped stands on the run from La Source to Raidillon.
- [Bahrain](https://www.bahraingp.com/blog/news/f1-fans-first-to-witness-bahrains-iconic-bic-tower-in-a-whole-new-light/) features the eight-storey tower, tent roofs, palms and floodlights.
- Spielberg has an alpine ridge, chalets, orange stands and a bull sculpture in a steel arch.
- Interlagos has a scoring pylon, green and yellow kerbs, spectator bridges and São Paulo towers.
- Albert Park has a sculpted shoreline, sailboats, catch fences and a city skyline.
- Austin has a red observation tower, a concert stage and campers along the back straight.

- Shanghai features a glass bridge over the starting straight. Suzuka has a ferris wheel and a two-level crossing.
- Street courses include the Monaco tunnel, Baku castle walls, a waterfront skyline at Marina Bay and the illuminated sphere in Las Vegas.
- The remaining venues use local colours, stands, landmarks and trackside details. Tight sections are opened up to fit the arcade cars and barriers.

## Build and test

```sh
npm test
npm run build
npm run preview
```

The build generates a static web app in `dist/` and a self-contained `dist/NeonRush.html`. Open the latter directly to play offline. The tests cover track geometry, reverse driving, checkpoint resets, the two-lap finish, relay timing, speed traps and drift scoring.

The game includes Three.js and meshoptimizer (MIT), Rapier (Apache 2.0), Orbitron and Rajdhani (SIL Open Font License 1.1). The build embeds their notices in both HTML outputs.

The loading screen features [George Russell at the 2026 Dutch Grand Prix](https://commons.wikimedia.org/wiki/File:2026-08-21_Motorsport,_Formel_1,_Gro%C3%9Fer_Preis_der_Niederlande_2026_STP_2185.jpg) by Steffen Prößdorf. The [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) photograph is resized, converted to WebP and displayed with responsive gradients. See [photo credits](cover-LICENSE.txt).
