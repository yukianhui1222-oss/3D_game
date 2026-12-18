import test from 'node:test'
import assert from 'node:assert/strict'
import { Weather, skies } from './weather.ts'
import { circuits, tunes } from './race.ts'
import { Handling } from './handling.ts'
import { planLine } from './line.ts'
import { Group, PerspectiveCamera, Scene } from 'three'
import { carEffects } from './particles.ts'
const dt = 1 / 60
test('saved presets and dry day/night remain compatible', () => {
  assert.deepEqual(
    skies.slice(0, 5).map((p) => p[0]),
    ['Dusk', 'Rain', 'Day', 'Night', 'Auto'],
  )
  const w = new Weather()
  w.reset(4)
  w.advance(30)
  assert.equal(w.lamps, 0)
  assert.equal(w.condition, 'Day')
  w.advance(60)
  assert.equal(w.lamps, 1)
  assert.equal(w.condition, 'Night')
  assert.equal(w.wet, 0)
  w.reset(8)
  assert.equal(w.air.mist, 1)
  assert.equal(w.surface, 'Dry')
  assert.equal(w.lamps, 1)
})
test('a storm flashes before thunder and clearing removes pending thunder', () => {
  const w = new Weather(() => 0)
  w.reset(7)
  let flash = 0,
    thunder = 0
  for (let i = 1; i < 300; i++) {
    if (w.advance(dt)) thunder = i
    if (w.flash && !flash) flash = i
  }
  assert.ok(flash > 0 && thunder - flash >= 46 && thunder - flash <= 50)
  w.reset(7)
  for (let i = 0; i < flash; i++) w.advance(dt)
  assert.ok(w.flash > 0)
  w.reset(0)
  assert.equal(w.flash, 0)
  for (let i = 0; i < 180; i++) assert.equal(w.advance(dt), false)
})
test('dynamic weather ramps up, leaves residual wetness and subsequently dries', () => {
  const w = new Weather(() => 0.58)
  w.reset(9)
  let wetted = false,
    drying = false,
    dry = false
  for (let i = 0; i < 60 * 68; i++) {
    const prev = w.wet
    w.advance(dt)
    assert.ok(Math.abs(prev - w.wet) < 0.005 && w.wet >= 0 && w.wet <= 1)
    if (w.wet > 0.85) wetted = true
    if (wetted && w.air.rain < 0.08 && w.wet > 0.18) drying = true
    if (drying && w.surface === 'Dry') dry = true
  }
  assert.ok(wetted && drying && dry)
})
function brake(wet) {
  const h = new Handling()
  let v = { x: 0, z: -200 / 3.6 },
    metres = 0
  for (let i = 0; i < 300 && v.z < 0; i++) {
    v = h.step(
      dt,
      tunes[0],
      0,
      v,
      { brake: true, turn: 0, handbrake: false, nitro: false, throttle: false },
      null,
      undefined,
      wet,
    )
    metres += Math.max(0, -v.z) * dt
  }
  assert.ok(v.z >= 0)
  return metres
}
test('from 200 km/h wet asphalt increases braking distance and reduces lateral grip', () => {
  const dry = brake(0),
    damp = brake(0.25),
    wet = brake(1)
  console.log('200 km/h braking in metres', dry, damp, wet)
  assert.ok(dry < damp && damp < wet && wet > 1.2 * dry)
  const side = (rain) =>
    new Handling().step(
      dt,
      tunes[0],
      0,
      { x: 5, z: -32 },
      { turn: 0, throttle: true, handbrake: false, brake: false, nitro: false },
      null,
      undefined,
      rain,
    ).side
  assert.ok(side(1) > side(0))
  for (const c of circuits) {
    const { speeds, wetSpeeds } = planLine(c)
    assert.ok(speeds.every((speed, i) => wetSpeeds[i] <= speed))
    assert.ok(speeds.some((speed, i) => speed - wetSpeeds[i] > 4))
  }
})
test('straight-line spray needs water and speed and stops on reset', (t) => {
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  }
  t.after(() => {
    delete globalThis.document
  })
  const scene = new Scene(),
    fx = carEffects(scene),
    body = new Group(),
    cam = new PerspectiveCamera()
  const tick = (wet, speed) => {
    fx.tick(dt, body, { track: 1, axle: 1.4 }, 0, 0, wet, speed)
    fx.render(cam)
    return scene.children[0].count
  }
  assert.equal(tick(0, 40), 0)
  assert.equal(tick(1, 0), 0)
  assert.equal(tick(1, 40), 2)
  fx.clear()
  assert.equal(tick(0, 0), 0)
})
