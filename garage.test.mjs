import test from 'node:test'
import assert from 'node:assert/strict'
import { Texture } from 'three'
import { fleet, savedPaint, setup } from './garage.ts'
import { tunes } from './race.ts'
import { Handling } from './handling.ts'
import { paints } from './car.ts'
import { supercar } from './supercars.ts'
import { formula } from './formula.ts'
import { newCareer, select, prices, restore, fit, performanceKit } from './career.ts'
import { styling } from './styling.ts'

const spec = (id) => fleet.find((car) => car.id === id)

test('Formula 01 works in existing careers and retains chassis upgrades after reload', () => {
  const old = newCareer()
  delete old.cars[6]
  const p = restore(JSON.stringify(old))
  assert.equal(select(p, 6), false)
  p.credits = prices[6] + 9000
  assert.ok(select(p, 6))
  assert.ok(fit(p, 6, 4, 1))
  const saved = restore(JSON.stringify(p))
  assert.equal(saved.driver, 6)
  const kit = performanceKit(spec(6), 0, saved.cars[6].fitted)
  assert.ok(kit.aero > setup(spec(6), 0).aero && kit.brakes > 1)
})

test('Formula 01 has steerable wheels, a single exhaust, animated DRS and workshop decals', (t) => {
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
  const model = formula(paints[1], new Texture())
  model.group.traverse((part) => {
    if (part.isMesh) assert.ok(part.geometry.attributes.position.array.every(Number.isFinite))
  })
  assert.equal(model.wheels.length, 4)
  model.steerFront(1)
  for (const [i, wheel] of model.wheels.entries())
    assert.equal(wheel.parent.rotation.y, i < 2 ? -0.29 : 0)
  assert.equal(model.exhaust.length, 1)
  assert.equal(model.exhaust[0].position.x, model.points.pipe)
  const flap = model.group.getObjectByName('DRS')
  const closed = flap.rotation.x
  model.wing(true, 1 / 60)
  assert.ok(flap.rotation.x > closed && flap.rotation.x < -0.055)
  model.wing(false)
  assert.ok(Math.abs(flap.rotation.x - closed) < 1e-6)
  styling(6, model.group, model.paint)({ plate: 'NEON', decal: 2, glow: 1, rim: 3 }, 2)
  assert.ok(model.group.children.at(-1).children.length >= 2)
})

test('thirteen unique cars with independent paint preferences and legacy save keys', () => {
  assert.equal(fleet.length, 13)
  assert.equal(new Set(fleet.map((m) => m.id)).size, fleet.length)
  assert.equal(new Set(fleet.map((m) => m.key)).size, fleet.length)
  assert.equal(spec(1).key, 'paint')
  assert.equal(spec(2).key, 'gt3paint')
  for (const car of fleet) {
    assert.equal(savedPaint(car, 0, paints.length), car.paint)
    assert.equal(savedPaint(car, 99, paints.length), car.paint)
    for (let i = 0; i < paints.length; i++)
      assert.equal(savedPaint(car, car.id === 1 ? i : i + 1, paints.length), i)
  }
})

test('every preset retains legacy handling and gives each new model distinct driving behaviour', () => {
  tunes.forEach((tune, index) => {
    assert.deepEqual(setup(spec(1), index), tune)
    assert.deepEqual(setup(spec(2), index), tune)
    const drive = (id) =>
      new Handling().step(
        1 / 60,
        setup(spec(id), index),
        0,
        { x: 4, z: -19 },
        { turn: 1, throttle: true, brake: false, nitro: false, handbrake: false },
        null,
      )
    const stock = drive(2),
      sprint = drive(3),
      grip = drive(4),
      slide = drive(5)
    assert.ok(sprint.along > slide.along && sprint.along > stock.along)
    assert.ok(grip.angle > stock.angle && grip.side < stock.side)
    assert.ok(slide.side > stock.side && slide.side > sprint.side)
  })
})

function straight(cfg, start, seconds, inputs = {}) {
  const h = new Handling()
  const controls = { turn: 0, throttle: true, handbrake: false, nitro: false, brake: false, ...inputs }
  let motion = { x: 0, z: -start, angle: 0 }
  for (let i = 0; i < 60 * seconds; i++) motion = h.step(1 / 60, cfg, 0, motion, controls, null)
  return motion.along
}

test('all models pull beyond 260 km/h and carry nitro speed under power', () => {
  for (const car of fleet)
    for (const index of tunes.keys()) {
      const cfg = setup(car, index)
      const cruise = straight(cfg, 0, 20)
      const peak = straight(cfg, cruise, 3.5, { nitro: true })
      assert.ok(straight(cfg, 0, 10) * 3.6 > 260)
      assert.ok(peak - cruise > 12 && peak < 110)
      const first = straight(cfg, peak, 1)
      const third = straight(cfg, first, 2)
      assert.ok(first < peak && first > peak * 0.95)
      assert.ok(third < first && third > cruise + 5)
      assert.ok(Math.abs(straight(cfg, third, 20) - cruise) < 0.2)
    }
})

test('lifting off after nitro coasts, while braking still slows the car for a corner', () => {
  const cfg = setup(spec(2), 0)
  const peak = straight(cfg, 65, 3.5, { nitro: true })
  const coast = straight(cfg, peak, 1, { throttle: false })
  assert.ok(coast > peak * 0.8 && coast < straight(cfg, peak, 1))
  assert.ok(straight(cfg, peak, 1, { throttle: false, brake: true }) < peak * 0.55)
})

test('supercar geometry, front steering and trail anchors match the models', (t) => {
  // Node has no canvas. Only the sprite and underbody textures need a 2D context.
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    }),
  }
  t.after(() => {
    delete globalThis.document
  })
  for (const id of [3, 4, 5]) {
    const model = supercar(id, paints[spec(id).paint], new Texture())
    model.group.traverse((part) => {
      if (part.isMesh) assert.ok(part.geometry.attributes.position.array.every(Number.isFinite))
    })
    assert.equal(model.wheels.length, 4)
    model.steerFront(1)
    for (const [i, wheel] of model.wheels.entries()) {
      const axle = wheel.parent
      assert.equal(axle.rotation.y, i < 2 ? -0.29 : 0)
      if (i >= 2) {
        assert.equal(axle.position.z, model.points.axle)
        assert.equal(Math.abs(axle.position.x), model.points.track)
      }
    }
    assert.equal(model.exhaust.length, 2)
    for (const jet of model.exhaust) {
      assert.equal(Math.abs(jet.position.x), model.points.pipe)
      assert.equal(jet.position.y, model.points.jetHeight)
      assert.ok(Math.abs(jet.position.z - model.points.tail) < 0.1)
      assert.equal(jet.visible, false)
    }
  }
})
