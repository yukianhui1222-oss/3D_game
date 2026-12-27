import test from 'node:test'
import assert from 'node:assert/strict'
import { DriverPad } from './gamepad.ts'
import { Graphics } from './quality.ts'
import { Handling } from './handling.ts'
import { RaceControl } from './raceControl.ts'
import { circuits, tunes } from './race.ts'
import { dailyPrize, events, featuredEvent, lock, newCareer, restore, runStats, settle } from './career.ts'
import { mergeCareer } from './career-save.ts'
import { owner, readBindings } from './bindings.ts'

const controller = (index = 0) => ({
  index, axes: [0], mapping: 'standard', connected: true,
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
})

test('standard controller filters drift, applies partial pedals and releases on disconnect', () => {
  const pad = new DriverPad(), p = controller()
  const send = () => assert.fail()
  p.axes[0] = .13
  p.buttons[7].value = .05
  pad.sample([null, p], send)
  assert.equal(pad.steer, 0)
  assert.equal(pad.down('throttle'), false)
  p.axes[0] = -.6
  p.buttons[7].value = .53
  p.buttons[6].value = 1
  p.buttons[0].pressed = p.buttons[2].pressed = true
  pad.sample([p], send)
  assert.ok(pad.steer < 0 && pad.steer > -.6)
  assert.ok(Math.abs(pad.throttle - .5) < 1e-6)
  assert.equal(pad.brake, 1)
  assert.ok(pad.down('nitro') && pad.down('drift'))
  assert.ok(pad.sample([], send))
  assert.equal(pad.throttle + pad.brake + pad.steer, 0)
  assert.ok(!pad.down('nitro') && !pad.down('drift'))
  assert.equal(pad.sample([], send), false)
})

test('held commands never repeat and a nonstandard controller cannot trigger an action', () => {
  const pad = new DriverPad(), p = controller(), actions = []
  const tick = () => pad.sample([p], a => actions.push(a))
  p.buttons[3].pressed = true
  tick()
  p.buttons[3].pressed = false
  tick()
  for (const i of [1, 4, 5, 9, 12, 13, 14, 15]) {
    p.buttons[i].pressed = true
    tick(); tick()
    p.buttons[i].pressed = false
    tick()
  }
  p.mapping = ''
  p.buttons[3].pressed = true
  tick()
  assert.deepEqual(actions, ['camera','downshift','upshift','pause','engineer','limiter','boxMedium','boxWet'])
})

test('partial braking is weaker than full braking and independent of auto brake', () => {
  const speed = (brakeAmount, assistPressure = 0) => new Handling().step(
    1 / 60, tunes[0], 0, { x: 0, z: -40 },
    { turn: 0, throttle: false, brake: true, brakeAmount, assistPressure, handbrake: false, nitro: false }, null,
  ).along
  assert.ok(speed(.2) > speed(.8))
  assert.equal(speed(.2), speed(0, .2))
  assert.equal(speed(1), speed(undefined))
})

test('adaptive resolution ignores interruptions, recovers slowly and respects pixel budgets', () => {
  const g = new Graphics(99)
  const run = (frames, dt) => Array.from({length: frames}, () => g.sample(dt)).filter(Boolean).length
  assert.equal(g.mode, 0)
  assert.equal(run(50, .25), 0)
  assert.equal(run(20, .05), 1)
  assert.ok(g.scale < 1)
  assert.equal(run(100, 1/60), 0)
  assert.ok(run(200, 1/60) > 0)
  assert.ok(g.ratio(3840, 2160, 2) <= 2/3)
  assert.equal(g.cycle(), 'PERFORMANCE')
  assert.ok(g.ratio(1920, 1080, 1) < 1)
  assert.equal(g.cycle(), 'QUALITY')
  assert.equal(g.ratio(3840, 2160, 1), 1)
  assert.equal(run(200, .05), 0)
  assert.equal(g.cycle(), 'AUTO')
  assert.equal(owner(readBindings(null), 'KeyG'), 'graphics')
})

test('PB gap is signed, interpolated by distance and disappears on invalid laps', () => {
  const r = new RaceControl(), c = circuits[1]
  r.setLaps(3)
  r.begin(c, 'beta', 0, true, true)
  const sample = (sec, fraction) => {
    r.update(sec, fraction * c.length, 0, 0, 0)
    return r.snapshot().delta
  }
  assert.equal(sample(10, .1), null)
  sample(20, .2)
  sample(30, .1)
  sample(50, .3)
  sample(55, .4)
  sample(75, .7)
  sample(100, 1)
  assert.ok(Math.abs(sample(114, 1.15) + 1) < 1e-6)
  assert.ok(Math.abs(sample(147, 1.25) - 2) < 1e-6)
  r.invalidateLap()
  assert.equal(sample(150, 1.3), null)
  r.clear()
  assert.equal(r.snapshot().delta, null)
})

const perfect = { ...runStats(), speed: 350, seconds: 35, place: 1, drift: 8000,
  chain: 3000, escaped: true, traps: 8, gates: 8, metres: 4000 }

test('each chapter rotates a playable daily and a single payout survives reload and cloud merge', () => {
  const p = newCareer()
  for (let i = 0; i < events.length; i++) {
    assert.ok(circuits.some(c => c.id === events[i][2]))
    if (i % 4 === 0) {
      for (let d = 1; d <= 4; d++) assert.equal(lock(p, featuredEvent(i/4, d)), '')
    }
    settle(p, i, perfect)
  }
  const before = structuredClone(p)
  const day = 21000
  const i = featuredEvent(0, day)
  assert.equal(settle(p, i, runStats(), day).daily, 0)
  assert.equal(settle(p, i, perfect, day).daily, dailyPrize)
  assert.equal(settle(p, featuredEvent(2, day), perfect, day).daily, 0)
  const saved = restore(JSON.stringify(p))
  assert.equal(settle(saved, i, perfect, day).daily, 0)
  before.earned += 99999
  const merged = mergeCareer(before, saved)
  assert.equal(merged.dailyClaim, day)
  assert.equal(settle(merged, featuredEvent(0, day + 1), perfect, day + 1).daily, dailyPrize)
})

test('legacy keys and free showroom cars survive Beta migration', () => {
  const original = readBindings(null)
  delete original.graphics
  original.camera[0] = 'KeyG'
  const updated = readBindings(JSON.stringify(original))
  assert.equal(owner(updated, 'KeyG'), 'camera')
  assert.equal(owner(updated, 'KeyC'), undefined)
  assert.ok(updated.graphics[0])
  const a = newCareer(), b = newCareer()
  a.owned.push(6)
  b.owned.push(7)
  b.runs = 4
  const merged = mergeCareer(a, b)
  assert.equal(merged.credits, b.credits)
  assert.ok(merged.owned.includes(6) && merged.owned.includes(7))
})

test('kerb and impact feedback are rate limited and stop on disconnect', () => {
  const p = controller(), pad = new DriverPad(), effects = []
  p.axes[0] = .8
  p.vibrationActuator = { playEffect: async (type, args) => effects.push([type, args.duration]) }
  pad.sample([p], () => {})
  pad.pulse(false, 1)
  pad.pulse(false, 32)
  pad.pulse(true, 201)
  pad.clear()
  pad.pulse(true, 601)
  assert.deepEqual(effects, [['dual-rumble', 38], ['dual-rumble', 110]])
})

test('migration preserves custom bindings when every letter is taken', () => {
  const map = readBindings(null)
  delete map.graphics
  const free = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', c => 'Key' + c)
  const unused = free.filter(code => !owner({ ...map, graphics: ['', ''] }, code))
  for (const pair of Object.values(map)) {
    if (!pair[1] && unused.length) pair[1] = unused.shift()
  }
  assert.equal(unused.length, 0)
  const next = readBindings(JSON.stringify(map))
  assert.ok(next.graphics[0].startsWith('Digit'))
  delete next.graphics
  assert.deepEqual(next, map)
})
