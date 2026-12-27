import { fleet, setup, type Spec } from './garage.ts'
import { cruiseSpeed } from './gearbox.ts'

export const chapters = ['First lights', 'After hours', 'Apex division', 'Storm riders', 'Midnight crown']
export const thresholds = [0, 5, 12, 20, 30]
export const events = [
  // Each event has a primary objective and two independent, bankable bonus stars.
  [
    'Pier run',
    'traps',
    'bay',
    2,
    3,
    'speed',
    150,
    'clean',
    2,
    'Head north for two gates. Turn east at the second junction marker.',
  ],
  [
    'Street debut',
    'race',
    'bay',
    0,
    5,
    'place',
    3,
    'speed',
    195,
    'Keep right on the first straight and brake before the waterfront.',
  ],
  [
    'Signal path',
    'relay',
    'bay',
    0,
    8,
    'time',
    62,
    'reset',
    0,
    'Save a boost for the long run south from gate four.',
  ],
  [
    'The getaway',
    'escape',
    'bay',
    3,
    60,
    'speed',
    210,
    'clean',
    3,
    'Build a gap early. The patrols close fastest when you slide.',
  ],

  [
    'Side business',
    'drift',
    'bay',
    3,
    650,
    'chain',
    500,
    'clean',
    2,
    'Use a wide junction. Release the handbrake and let your line settle to bank points.',
  ],
  [
    'Desert radio',
    'race',
    'bahrain',
    3,
    5,
    'place',
    3,
    'reset',
    0,
    'Brake in a straight line for turns one and ten.',
  ],
  [
    'Park express',
    'race',
    'monza',
    2,
    4,
    'place',
    2,
    'speed',
    280,
    'Use nitro out of the last bend. Watch the first chicane.',
  ],
  [
    'Sodium lights',
    'traps',
    'bay',
    5,
    5,
    'speed',
    200,
    'reset',
    0,
    'Only new gates count. Check the pause map for the next gold dot.',
  ],

  [
    'Smoke trail',
    'drift',
    'bay',
    4,
    1550,
    'chain',
    850,
    'clean',
    1,
    'Link two turns within 1.35 seconds to build a multiplier.',
  ],
  [
    'Blind signal',
    'relay',
    'bay',
    8,
    8,
    'time',
    54,
    'clean',
    1,
    'Use the turn hint before you see each pair of markers.',
  ],
  [
    'Hangar shift',
    'race',
    'silverstone',
    5,
    4,
    'place',
    2,
    'speed',
    265,
    'Keep your line smooth through Becketts for a fast exit.',
  ],
  [
    'Ardennes climb',
    'race',
    'spa',
    2,
    4,
    'place',
    2,
    'reset',
    0,
    'Save nitro for the climb through Eau Rouge and Raidillon.',
  ],

  [
    'Thunder chase',
    'escape',
    'bahrain',
    7,
    60,
    'speed',
    245,
    'reset',
    0,
    'Watch the bust meter on wet exits. Accelerate as you unwind the wheel.',
  ],
  [
    'Waterline',
    'traps',
    'bay',
    1,
    6,
    'speed',
    215,
    'clean',
    2,
    'Plan a clockwise route. Brake earlier on wet streets.',
  ],
  [
    'Crosswind',
    'race',
    'silverstone',
    9,
    3,
    'place',
    1,
    'clean',
    3,
    'Grip changes with the weather. Look for new braking cues.',
  ],
  [
    'Downpour',
    'race',
    'monza',
    6,
    3,
    'place',
    1,
    'speed',
    290,
    'Shorten each boost before the wet chicanes.',
  ],

  [
    'Neon signature',
    'drift',
    'bay',
    1,
    3000,
    'chain',
    1500,
    'clean',
    1,
    'Use the wet surface to hold a long arc, then straighten before the timer ends.',
  ],
  [
    'Blackout',
    'escape',
    'spa',
    8,
    60,
    'speed',
    260,
    'clean',
    1,
    'Trust the racing line in the fog and protect your exit speed.',
  ],
  [
    'Last transmission',
    'relay',
    'bay',
    7,
    8,
    'time',
    52,
    'reset',
    0,
    'Brake early and use the gate refills to power out of corners.',
  ],
  [
    'Midnight crown',
    'race',
    'bahrain',
    4,
    1,
    'reset',
    0,
    'speed',
    310,
    'Two laps for the title. Stay close, then attack on the pit straight.',
  ],
] as const
export type Round = (typeof events)[number]
export const formats = {
  race: 'Circuit race',
  drift: 'Drift attack',
  traps: 'Speed hunt',
  escape: 'Hot pursuit',
  relay: 'Neon relay',
}
export const modeFor = { race: 0, drift: 1, traps: 1, escape: 2, relay: 3 }
export const durationFor = { drift: 75, traps: 90 }
export const prices = {
  1: 0,
  2: 26000,
  3: 18500,
  4: 22000,
  5: 7000,
  6: 32000,
  7: 32000,
  8: 32000,
  9: 32000,
  10: 32000,
  11: 32000,
  12: 32000,
  13: 32000,
  14: 32000,
  15: 32000,
  16: 32000,
}
export const parts = [
  ['Engine', 'ECU map', 'High-lift cams', 'Forged internals', 1800, 'Acceleration +5% · top speed +3.5%'],
  ['Turbo', 'Boost control', 'Twin scroll', 'Competition turbo', 1500, 'Up to +8% thrust above 90 km/h'],
  ['Tyres', 'Sport', 'Semi-slick', 'Race compound', 1100, 'Lateral grip +7% · tighter drift line'],
  ['Brakes', 'Sport pads', 'Slotted discs', 'Carbon ceramic', 950, 'Braking force +9%'],
  ['Aero', 'Gurney flap', 'Wing extension', 'Race wing kit', 1300, 'Up to +6% high-speed grip'],
  ['Nitro', 'Reserve tank', 'Dual tanks', 'Endurance pack', 1200, 'Capacity +15 · faster drift refill'],
  ['Weight', 'Light seats', 'Composite panels', 'Carbon shell', 1600, 'Acceleration +3% · steering +3%'],
] as const
export const stages = ['Stock', 'Sport', 'Pro', 'Elite']
export const upgradeCost = (part: number, stage: number) => parts[part][4] * [1, 2, 4][stage]
export const factory = () => parts.map(() => 0)
export const stockLook = () => ({ rim: 0, glow: 0, decal: 0, plate: '' })
export type Look = ReturnType<typeof stockLook>
const build = () => ({ purchased: factory(), fitted: factory(), look: stockLook() })
const record = () => ({ mask: 0, best: 0, clears: 0 })
export function newCareer() {
  return {
    credits: 7500,
    driver: 1,
    owned: [1],
    dailyClaim: 0,
    earned: 0,
    wins: 0,
    podiums: 0,
    km: 0,
    peak: 0,
    drift: 0,
    runs: 0,
    cars: Object.fromEntries(fleet.map(({ id }) => [id, build()])),
    results: events.map(record),
  }
}
export type Career = ReturnType<typeof newCareer>
export const plateText = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .slice(0, 8)
const safe = (v: unknown, max = 1e9, fallback = 0) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : fallback
export function restore(raw: string | null) {
  const p = newCareer()
  try {
    const data = JSON.parse(raw || 'null')
    if (!data || !Array.isArray(data.results) || !Array.isArray(data.owned)) return p
    for (const key of ['dailyClaim', 'earned', 'wins', 'podiums', 'km', 'peak', 'drift', 'runs', 'credits'] as const)
      p[key] = safe(data[key], Number.MAX_SAFE_INTEGER, p[key])
    for (const { id } of fleet) {
      if (id !== 1 && data.owned.includes(id)) p.owned.push(id)
      const src = data.cars?.[id],
        dest = p.cars[id]
      if (!src) continue
      if (p.owned.includes(id))
        parts.forEach((_, i) => {
          dest.purchased[i] = safe(src.purchased?.[i], 3)
          dest.fitted[i] = safe(src.fitted?.[i], dest.purchased[i])
        })
      const l = src.look
      if (l)
        dest.look = {
          rim: safe(l.rim, 5),
          glow: safe(l.glow, 5),
          decal: safe(l.decal, 3),
          plate: typeof l.plate === 'string' ? plateText(l.plate) : '',
        }
    }
    if (p.owned.includes(data.driver)) p.driver = data.driver
    p.results.forEach((r, i) => {
      const prev = data.results[i]
      if (!prev || !(safe(prev.mask, 7) & 1)) return
      r.mask = prev.mask
      r.best = safe(prev.best)
      r.clears = Math.max(1, safe(prev.clears))
    })
  } catch {
    return newCareer()
  }
  return p
}
export const count = (mask: number) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1)
export const stars = (p: Career) => p.results.reduce((n, r) => n + count(r.mask), 0)
export const clears = (p: Career, chapter: number) =>
  p.results.slice(chapter * 4, chapter * 4 + 4).filter((r) => r.mask).length
export function lock(p: Career, i: number): string {
  const c = Math.floor(i / 4)
  if (c && (clears(p, c - 1) < 3 || stars(p) < thresholds[c]))
    return 'Clear 3 in chapter ' + c + ' and collect ' + thresholds[c] + ' stars'
  if (i === events.length - 1 && clears(p, c) < 3 && !p.results[i].mask)
    return 'Clear the first 3 events in chapter 5'
  return ''
}
export const paceFor = (i: number) => [0.76, 0.83, 0.9, 0.95, 1][Math.floor(i / 4)]
export const purse = (i: number) => (events[i][1] === 'race' ? 4200 : 2500) + Math.floor(i / 4) * 1350
export function select(p: Career, id: Spec['id']) {
  if (!p.owned.includes(id)) {
    if (p.credits < prices[id]) return false
    p.credits -= prices[id]
    p.owned.push(id)
  }
  p.driver = id
  return true
}
export function fit(p: Career, id: Spec['id'], part: number, level: number) {
  const car = p.cars[id]
  if (
    !p.owned.includes(id) ||
    !parts[part] ||
    !Number.isInteger(level) ||
    level < 0 ||
    level > 3 ||
    level > car.purchased[part] + 1
  )
    return false
  if (level > car.purchased[part]) {
    const price = upgradeCost(part, level - 1)
    if (p.credits < price) return false
    p.credits -= price
    car.purchased[part] = level
  }
  car.fitted[part] = level
  return true
}
export function performanceKit(model: Spec, tune: number, levels: number[]) {
  const base = setup(model, tune)
  const [engine, turbo, tyres, brakes, aero, nitro, weight] = levels
  return {
    ...base,
    acc: base.acc * (1 + engine * 0.05 + weight * 0.03),
    boost: base.boost + (cruiseSpeed(base.boost) * engine * 0.035) / (78 * 0.7),
    grip: base.grip * (1 + tyres * 0.07),
    turn: base.turn * (1 + weight * 0.03),
    turbo: turbo * 0.08,
    brakes: (base.brakes ?? 1) + brakes * 0.09,
    aero: (base.aero ?? 0) + aero * 0.06,
    capacity: 100 + nitro * 15,
    refill: 22 + nitro * 3,
    tyres: tyres * 0.07,
  }
}
export const runStats = () => ({
  place: 0,
  seconds: 0,
  speed: 0,
  drift: 0,
  chain: 0,
  traps: 0,
  gates: 0,
  clean: 0,
  reset: 0,
  metres: 0,
  escaped: false,
})
export type Run = ReturnType<typeof runStats>
function bonus(key: Round[5] | Round[7], value: number, r: Run): [string, boolean] {
  switch (key) {
    case 'place':
      return [value === 1 ? 'Win the race' : 'Finish top ' + value, r.place > 0 && r.place <= value]
    case 'speed':
      return ['Reach ' + value + ' km/h', r.speed >= value]
    case 'time':
      return ['Finish in ' + value + 's or less', r.seconds <= value]
    case 'chain':
      return ['Bank a ' + value + ' pt chain', r.chain >= value]
    case 'clean':
      return ['At most ' + value + ' heavy impact' + (value === 1 ? '' : 's'), r.clean <= value]
    case 'reset':
      return ['No resets', !r.reset]
  }
}
export function goals(e: Round, r = runStats()): [string, boolean][] {
  const n = e[4]
  const primary: [string, boolean] =
    e[1] === 'race'
      ? [
          n === 5 ? 'Finish both laps' : n === 1 ? 'Win the race' : 'Finish top ' + n,
          r.place > 0 && r.place <= n,
        ]
      : e[1] === 'escape'
        ? ['Escape for 60s', r.escaped]
        : e[1] === 'relay'
          ? ['Clear all 8 gates', r.gates === n]
          : e[1] === 'traps'
            ? ['Cross ' + n + ' different traps in 90s', r.traps >= n]
            : ['Bank ' + n + ' drift pts in 75s', r.drift >= n]
  return [primary, bonus(e[5], e[6], r), bonus(e[7], e[8], r)]
}
// Best time in centiseconds, except drift (points) and pursuit (peak speed).
export function score(e: Round, r: Run) {
  return e[1] === 'drift' ? r.drift : e[1] === 'escape' ? r.speed : Math.round(r.seconds * 100)
}
export const utcDay = () => Math.floor(Date.now() / 86400000)
export const dailyPrize = 2000
export function featuredEvent(chapter: number, day: number) {
  // Never send a player to a final that needs three earlier clears.
  const size = chapter === chapters.length - 1 ? 3 : 4
  return chapter * 4 + (day + chapter) % size
}

export function settle(p: Career, i: number, r: Run, day = 0) {
  const event = events[i]
  if (!event || lock(p, i)) return
  const tasks = goals(event, r)
  const completed = tasks[0][1]
  const result = p.results[i]
  const mask = completed ? tasks.reduce((n, [, ok], j) => n | (Number(ok) << j), 0) : 0
  const added = count(mask & ~result.mask)
  const first = completed && !result.mask
  const mark = score(event, r)
  const pb =
    completed &&
    (first || (['drift', 'escape'].includes(event[1]) ? mark > result.best : mark < result.best))
  const chapter = Math.floor(i / 4)
  const next = (chapter + 1) * 4
  const before = next < events.length && lock(p, next)
  const base = completed ? (first ? purse(i) : Math.round(purse(i) * 0.5)) : 0
  const prize = r.place === 1 ? 1200 : r.place > 0 && r.place <= 3 && completed ? 500 : 0
  const bonus = added * 750 + (first && i === events.length - 1 ? 25000 : 0)
  const daily = day > p.dailyClaim && i === featuredEvent(chapter, day) && count(mask) >= 2 ? dailyPrize : 0
  if (daily) p.dailyClaim = day
  const payout = base + prize + bonus + daily
  if (pb) result.best = mark
  result.mask |= mask
  if (completed) result.clears++
  p.credits += payout
  p.earned += payout
  p.runs++
  p.km += Math.round(r.metres)
  p.peak = Math.max(p.peak, r.speed)
  p.drift += r.drift
  if (r.place === 1) p.wins++
  if (r.place && r.place <= 3) p.podiums++
  return {
    mask,
    added,
    payout,
    daily,
    pb,
    completed,
    first,
    base,
    bonus,
    prize,
    unlock: before && !lock(p, next) ? chapters[chapter + 1] : '',
  }
}
