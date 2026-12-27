import test from 'node:test'
import assert from 'node:assert/strict'
import { circuits, tunes } from './race.ts'
import { BrakeAssist } from './driving-assist.ts'
import { Handling } from './handling.ts'
import { RivalField } from './rivals.ts'
import { defaultChampionship, recordChampionshipRound, computeStandings,
  mergeChampionship, resetChampionship, loadChampionship, calendar2026 } from './championship.ts'
import { newCareer, fit, events } from './career.ts'
import { ProfileSync, mergeCareer, readCareer, writeCareer } from './career-save.ts'

const dt = 1 / 120
const trackId = calendar2026[0].trackId

test('assist sees a wet hairpin across the timing line, with no straight-line speed cap', () => {
  const straight = { length: 1500, yaw: () => 0 }
  const corner = { length: 1500, yaw: d => Math.min(2, ((d + 1500) % 1500) / 24) }
  const assist = new BrakeAssist()
  for (const wet of [0, 1]) {
    assert.equal(assist.step(dt, straight, 305, 115, true, wet, .7, 0), 0)
  }
  assert.equal(assist.step(dt, corner, -200, 95, true, 0, 1, 0), 0)
  const first = assist.step(dt, corner, 1300, 95, true, 1, .72, .3)
  assert.ok(first > 0 && first < .1)
  assert.ok(assist.step(dt, corner, -200, 95, true, 1, .72, .3) > first)
  assert.equal(assist.step(dt, corner, 0, -10, true, 1, 1, 0), 0)
})

test('all tracks have finite assist outputs across the lap seam and multiple surface states', () => {
  const assist = new BrakeAssist()
  for (const course of circuits) {
    for (const wet of [0, .5, 1]) {
      assist.reset()
      let brakes = 0, free = 0
      for (let d = -20; d < course.length + 25; d += 15) {
        const p = assist.step(.1, course, d, 65, true, wet, 1, 0)
        assert.ok(p >= 0 && p <= 1, course.id)
        if (p > 0) brakes++
        else free++
      }
      assert.ok(brakes && free, course.id + ' wet=' + wet)
    }
  }
})

for (const formula of [true, false]) {
  test('brakes beat boost and stop before reversing, formula=' + formula, () => {
    const handling = new Handling()
    let velocity = { x: 0, z: -4 }
    function tick(assistPressure = 0) {
      velocity = handling.step(dt, { ...tunes[0], formula }, 0, velocity, {
        brake: true, throttle: true, turn: 0, handbrake: false, nitro: true, assistPressure,
      }, null)
      assert.equal(velocity.boost, false)
      return velocity.along
    }
    assert.ok(tick() < 4)
    for (let i = 0; i < 35; i++) assert.ok(tick() >= 0)
    assert.equal(velocity.along, 0)
    for (let i = 0; i < 40; i++) tick()
    assert.ok(velocity.along < 0)
    handling.reset()
    velocity = { x: 0, z: 0 }
    for (let i = 0; i < 90; i++) assert.equal(tick(.5), 0)
  })
}

test('first pack uses local water, obeys pit control and adds penalties exactly once', () => {
  const course = circuits[1]
  const field = new RivalField()
  const player = { d: 320, side: 0, pace: 10 }
  const car = { d: course.length - .05, pace: 104, side: 0, finish: 0 }
  let calls = 0
  const tick = (water, held = false) => field.step(course, [car], player, dt, 80, 0, 1,
    false, 1, [held], [], [], [], { formula: true, water: [water], penalty: () => { calls++; return 5 } })
  tick(0, true)
  assert.equal(car.pace, 104)
  tick(1)
  const wetPace = car.pace
  assert.ok(car.finish > 84.98 && car.finish <= 85)
  car.pace = 104
  tick(0)
  assert.ok(car.pace < wetPace)
  assert.equal(calls, 1)
})

function weekend() {
  const state = defaultChampionship('Mercedes-AMG W17', 'VER')
  return recordChampionshipRound(state, {
    ...state, trackId, bestLap: 85,
    board: ['RUS','VER','VER','???','YOU','LEC'].map(code => ({ code, you: code === 'YOU' })),
  })
}

test('replaced, duplicate and unknown driver codes retain all finishing slots', () => {
  const { result, state } = weekend()
  assert.equal(result.playerPos, 5)
  assert.equal(result.playerPts, 10)
  assert.equal(result.order.length, 22)
  assert.equal(result.order[5].code, 'LEC')
  assert.equal(new Set(result.order.filter(d => !d.you).map(d => d.code)).size, 21)
  const { drivers } = computeStandings(state)
  assert.equal(drivers.find(d => d.you).points, 10)
  assert.equal(drivers.find(d => !d.you && d.code === 'VER').points, 18)
})

test('partial season corruption cannot erase valid races or inflate points', () => {
  const { state } = weekend()
  state.rounds[trackId].playerPts = 999
  state.rounds[calendar2026[1].trackId] = { order: [null] }
  state.rounds[calendar2026[2].trackId] = { order: {} }
  state.rounds.fake = state.rounds[trackId]
  const merged = mergeChampionship(defaultChampionship(), state)
  assert.equal(merged.rounds[trackId].playerPts, 10)
  assert.equal(computeStandings(merged).completed, 1)
  assert.equal(state.rounds[trackId].playerPts, 999)
})

test('an old cloud save cannot refund or remove upgrades and repeated sync is idempotent', () => {
  const local = newCareer(), stale = newCareer()
  assert.equal(fit(local, 1, 0, 1), true)
  assert.equal(mergeCareer(local, { credits: 123 }), local)
  assert.deepEqual(mergeCareer(local, stale), local)
  assert.deepEqual(mergeCareer(stale, local), local)
  stale.runs = 4
  stale.credits += 4000
  stale.earned = 4000
  const combined = mergeCareer(local, stale)
  assert.equal(combined.credits, local.credits + 4000)
  assert.deepEqual(mergeCareer(combined, stale), combined)
  assert.equal(combined.cars[1].fitted[0], 1)
})

test('career keeps lower times and higher drift/speed records, without stacking rewards', () => {
  const a = newCareer(), b = newCareer()
  events.forEach((_, i) => {
    a.results[i] = { mask: 3, best: 500, clears: 1 }
    b.results[i] = { mask: 5, best: 650, clears: 2 }
  })
  const result = mergeCareer(a, b)
  events.forEach((e, i) => {
    assert.equal(result.results[i].best, ['drift','escape'].includes(e[1]) ? 650 : 500)
    assert.equal(result.results[i].mask, 7)
  })
  assert.equal(result.credits, a.credits)
})

test('torn career save recovers the previous snapshot, quota errors preserve current progress', () => {
  const data = new Map()
  const store = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }
  const p = newCareer()
  p.runs = 2
  writeCareer(store, p)
  p.runs++
  writeCareer(store, p)
  const key = 'nr.career.v1'
  data.set(key, '{')
  assert.equal(readCareer(store).runs, 2)
  writeCareer(store, p)
  store.setItem = () => { throw Error('quota') }
  p.runs++
  assert.throws(() => writeCareer(store, p))
  assert.equal(readCareer(store).runs, 3)
})

test('held throttle settles in a long bend without cycling between full gas and braking', () => {
  const ring = { length: 780, yaw: d => 2 * Math.PI * d / 780 }
  for (const hz of [60, 120]) {
    const assist = new BrakeAssist(), handling = new Handling()
    const tune = { ...tunes[0], formula: true, boost: 1.33 }
    let v = 75, d = 0, cycles = 0
    for (let n = 0; n < hz * 10; n++) {
      const last = assist.pressure
      const pressure = assist.step(1/hz, ring, d, v, true, 0, 1, 0)
      if (!last && pressure) cycles++
      v = handling.step(1/hz, tune, 0, { x: 0, z: -v }, {
        turn: 0, throttle: assist.throttleScale > 0, brake: pressure > 0,
        assistPressure: pressure, nitro: false, handbrake: false,
      }, null, undefined, 0, 1, 0, 0, assist.throttleScale).along
      d += v / hz
    }
    assert.equal(cycles, 1)
    assert.ok(v > 60 && v < 65)
    assist.reset()
    assert.equal(assist.throttleScale, 1)
  }
})

test('season reset survives a stale cloud response, reload and the first new weekend', t => {
  const { state: old } = weekend()
  const data = new Map()
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => data.get(k), setItem: (k, v) => data.set(k, v),
  } })
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else delete globalThis.localStorage
  })
  const reset = resetChampionship('Mercedes-AMG W17', 'ME')
  assert.deepEqual(mergeChampionship(loadChampionship(), old).rounds, {})
  assert.deepEqual(mergeChampionship(old, reset).rounds, {})
  const next = recordChampionshipRound(reset, {
    ...reset, trackId: calendar2026[1].trackId, bestLap: 91, board: [{ code: 'ME', you: true }],
  }).state
  assert.equal(mergeChampionship(next, old).rounds[trackId], undefined)
  assert.equal(mergeChampionship(old, next).rounds[calendar2026[1].trackId].playerPts, 25)
  assert.equal(resetChampionship('Mercedes-AMG W17', 'ME').generation, 2)
})

test('profile writes wait for reads, survive failed writes and stop after sign-out', async () => {
  const sync = new ProfileSync()
  const calls = []
  const loading = sync.begin(async () => { calls.push('load'); return true })
  const first = sync.save(async () => { calls.push('first'); throw Error('offline') })
  const last = sync.save(async () => { calls.push('last') })
  await assert.rejects(first, /offline/)
  await Promise.all([loading, last])
  assert.deepEqual(calls, ['load', 'first', 'last'])
  const cancelled = sync.save(async () => { calls.push('cancelled') })
  sync.begin()
  await cancelled
  await sync.begin(async () => false)
  await assert.rejects(sync.save(async () => { calls.push('unsafe') }), /unavailable/)
  assert.deepEqual(calls, ['load', 'first', 'last'])
})

test('a delayed cloud response loses access to the active profile after an account switch', async () => {
  const sync = new ProfileSync()
  const started = Promise.withResolvers()
  const response = Promise.withResolvers()
  const old = sync.begin(async active => {
    started.resolve()
    await response.promise
    assert.equal(active(), false)
    return true
  })
  await started.promise
  const current = sync.begin(async active => active())
  response.resolve()
  await Promise.all([old, current])
})
