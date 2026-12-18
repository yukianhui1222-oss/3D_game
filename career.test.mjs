import test from 'node:test'
import assert from 'node:assert/strict'
import { Texture } from 'three'
import {
  performanceKit,
  fit,
  select,
  newCareer,
  restore,
  stars,
  goals,
  events,
  factory,
  settle,
  lock,
  runStats,
  prices,
  count,
  parts,
  purse,
  chapters,
} from './career.ts'
import { styling } from './styling.ts'
import { fleet, setup } from './garage.ts'
import { car } from './car.ts'
import { supercar } from './supercars.ts'
import { Handling } from './handling.ts'
import { Gearbox, cruiseSpeed } from './gearbox.ts'
import { circuits } from './race.ts'
import { planLine } from './line.ts'
import { skies } from './weather.ts'

const clear = (i) => ({
  ...runStats(),
  seconds: 44,
  speed: 330,
  place: events[i][1] === 'race' ? 1 : 0,
  gates: 8,
  drift: 4000,
  chain: 1600,
  traps: 6,
  escaped: true,
  metres: 1900,
})

test('every chapter is reachable, with 60 stars and one title bonus', () => {
  const p = newCareer()
  assert.equal(events.length, 20)
  assert.equal(new Set(events.map((e) => e[0])).size, 20)
  assert.ok(lock(p, 4))
  assert.equal(settle(p, 4, clear(4)), undefined)
  for (const [i, e] of events.entries()) {
    assert.ok(circuits.some((c) => c.id === e[2]) && skies[e[3]])
    assert.equal(lock(p, i), '')
    if (i === 18) assert.ok(lock(p, 19))
    const result = settle(p, i, clear(i))
    assert.equal(result.mask, 7)
    assert.equal(result.added, 3)
    assert.equal(result.bonus, 2250 + (i === 19 ? 25000 : 0))
    assert.equal(result.base, purse(i))
    if (i % 4 === 2 && i < 16) assert.equal(result.unlock, chapters[Math.floor(i / 4) + 1])
  }
  assert.equal(stars(p), 60)
  assert.equal(settle(p, 19, clear(19)).bonus, 0)
  assert.equal(p.credits, 7500 + p.earned)
  assert.deepEqual(restore(JSON.stringify(p)), p)
})
test('primary objectives gate stars, partial clears stack and cannot farm first rewards', () => {
  const p = newCareer()
  const fail = settle(p, 0, { ...clear(0), traps: 2 })
  assert.equal(fail.payout, 0)
  assert.equal(fail.mask, 0)
  const a = settle(p, 0, { ...clear(0), speed: 100 })
  assert.equal(a.mask, 5)
  const b = settle(p, 0, { ...clear(0), seconds: 55, clean: 3 })
  assert.equal(b.mask, 3)
  assert.equal(b.added, 1)
  assert.equal(b.base, purse(0) / 2)
  assert.equal(stars(p), 3)
  assert.equal(p.results[0].best, 4400)
  assert.equal(p.results[0].clears, 2)
  assert.equal(count(p.results[0].mask), 3)
  assert.equal(settle(p, 0, clear(0)).added, 0)
  assert.equal(lock(p, 4).length > 0, true)
})
test('star requirement can be met by replaying an earlier round and records use correct directions', () => {
  const p = newCareer()
  for (const i of [0, 1, 2])
    settle(p, i, { ...clear(i), place: i === 1 ? 5 : 0, clean: 10, reset: 1, speed: 0, seconds: 68 })
  assert.equal(stars(p), 3)
  assert.ok(lock(p, 4))
  settle(p, 1, clear(1))
  assert.equal(lock(p, 4), '')
  settle(p, 4, clear(4))
  settle(p, 4, { ...clear(4), drift: 3000 })
  assert.equal(p.results[4].best, 4000)
  assert.equal(goals(events[19], { ...clear(19), place: 2 })[0][1], false)
  assert.equal(goals(events[3], { ...clear(3), escaped: false })[0][1], false)
})
test('purchases require funds, ownership and sequential stages; refitting is free per vehicle', () => {
  const p = newCareer()
  assert.equal(select(p, 2), false)
  assert.equal(fit(p, 2, 1, 1), false)
  assert.equal(fit(p, 1, 0, 2), false)
  assert.equal(select(p, 5), true)
  assert.equal(p.credits, 7500 - prices[5])
  assert.equal(fit(p, 5, 0, 1), false)
  p.credits = 1e6
  for (const [i] of parts.entries()) {
    for (let n = 1; n <= 3; n++) assert.ok(fit(p, 5, i, n))
    assert.equal(fit(p, 5, i, 4), false)
    const balance = p.credits
    assert.ok(fit(p, 5, i, 0) && fit(p, 5, i, 2) && fit(p, 5, i, 3))
    select(p, 1)
    select(p, 5)
    assert.equal(p.credits, balance)
  }
  assert.deepEqual(p.cars[1].fitted, factory())
  assert.deepEqual(restore(JSON.stringify(p)), p)
})
test('malformed data cannot create negative credits, invalid cars, unowned parts or HTML', () => {
  assert.deepEqual(restore('{'), newCareer())
  const data = newCareer()
  data.driver = 2
  data.credits = -5
  data.cars[1].look = { plate: '<img ">",', decal: -2, rim: 100 }
  data.cars[1].fitted = [3, 9, -1]
  data.cars[2].purchased = [3, 3]
  data.results[0].mask = 6
  const p = restore(JSON.stringify(data))
  assert.equal(p.credits, 7500)
  assert.equal(p.driver, 1)
  assert.equal(p.cars[1].look.plate, 'IMG ')
  assert.equal(p.cars[1].look.rim, 0)
  assert.deepEqual(p.cars[1].fitted, factory())
  assert.deepEqual(p.cars[2].purchased, factory())
  assert.equal(stars(p), 0)
})
const model = fleet.find((f) => f.id === 1)
const mod = (i) =>
  performanceKit(
    model,
    0,
    factory().map((_, j) => (i === j ? 3 : 0)),
  )
function drive(cfg, v = 0, x = 0, controls = {}) {
  return new Handling().step(
    1 / 60,
    cfg,
    0,
    { x, z: -v },
    { turn: 0, throttle: true, ...controls },
    null,
    undefined,
    0.3,
  )
}
test('stock dynamics remain intact for every car and preset, max upgrades respect the gearbox', () => {
  for (const c of fleet)
    for (const t of [0, 1, 2]) {
      assert.deepEqual(drive(performanceKit(c, t, factory()), 47, 4), drive(setup(c, t), 47, 4))
      const cfg = performanceKit(c, t, factory().fill(3))
      const box = new Gearbox()
      box.reset(c.id, cfg.boost)
      assert.equal(box.limit, cruiseSpeed(cfg.boost) + 16)
      assert.ok(cfg.capacity === 145 && cfg.refill === 31)
    }
})
test('engine, turbo, tyre, brake, aero and lightening change the actual physics', () => {
  const stock = mod(-1)
  assert.ok(drive(mod(0)).along > drive(stock).along)
  assert.ok(cruiseSpeed(mod(0).boost) > cruiseSpeed(stock.boost))
  assert.equal(drive(mod(1), 12).along, drive(stock, 12).along)
  assert.ok(drive(mod(1), 46).along > drive(stock, 46).along)
  assert.ok(drive(mod(2), 22, 4).side < drive(stock, 22, 4).side)
  const stop = { throttle: false, brake: true }
  assert.ok(drive(mod(3), 52, 0, stop).along < drive(stock, 52, 0, stop).along)
  assert.equal(drive(mod(4), 14, 4).side, drive(stock, 14, 4).side)
  assert.ok(drive(mod(4), 60, 4).side < drive(stock, 60, 4).side)
  assert.ok(drive(mod(6), 18, 0, { turn: 1 }).angle > drive(stock, 18, 0, { turn: 1 }).angle)
  const base = planLine(circuits[3])
  const line = planLine(circuits[3], 1.27, 0.21, 0.18)
  assert.ok(line.speeds.some((v, i) => v > base.speeds[i] + 1))
  assert.ok(line.wetSpeeds.every((v, i) => v >= base.wetSpeeds[i]))
})
test('vinyl clips to both sides, avoids wheel hubs and reuses geometry when styling again', (t) => {
  const noop = () => {}
  globalThis.document = {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          {
            createRadialGradient: () => ({ addColorStop: noop }),
          },
          { get: (o, k) => o[k] ?? noop },
        ),
    }),
  }
  t.after(() => delete globalThis.document)
  for (const id of [1, 3, 4, 5]) {
    const c = id === 1 ? car('#ff3333') : supercar(id, '#ff3333', new Texture())
    const dress = styling(id, c.group, c.paint)
    const look = { plate: 'RUSH', glow: 1, rim: 3, decal: 1 }
    dress(look, 3)
    const vinyl = c.group.children.at(-1)
    assert.ok(vinyl.children.length >= 2)
    const geometry = vinyl.children.map((m) => m.geometry)
    for (const g of geometry) assert.ok(g.getAttribute('position').count > 0)
    dress({ ...look, decal: 2 }, 0)
    assert.ok(vinyl.children.every((m, i) => m.geometry === geometry[i]))
    dress({ ...look, decal: 0 }, 0)
    assert.equal(vinyl.visible, false)
  }
})
