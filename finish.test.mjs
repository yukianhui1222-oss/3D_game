import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene } from 'three'
import { circuits, Progress } from './race.ts'
import { circuitResult, CooldownLap, views } from './finish.ts'
import { celebration } from './celebration.ts'

test('automatic cuts, manual hold and resuming the rotation leave the drive unchanged', () => {
  const make = (motion) => new CooldownLap(circuits[3], 0, 0, 50, 0, motion)
  const lap = make(true), reference = make(true), steady = make(false)
  const advance = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      for (const item of [lap, reference, steady]) item.tick(1 / 60, 0)
    }
  }
  advance(5)
  assert.equal(views[lap.view], 'Front')
  lap.select(-1)
  lap.select(-1)
  advance(12)
  assert.equal(views[lap.view], 'Chase')
  assert.equal(lap.automatic, false)
  assert.equal(views[steady.view], 'Chase')
  steady.select(1)
  assert.equal(views[steady.view], 'Orbit')
  lap.toggleAuto()
  advance(5)
  assert.equal(views[lap.view], 'Orbit')
  assert.equal(lap.distance, reference.distance)
  assert.equal(lap.speed, reference.speed)
})

test('trackside confetti ends and can be triggered again without adding meshes', () => {
  const scene = new Scene()
  const fx = celebration(scene)
  for (const winner of [true, false]) {
    const c = circuits[1]
    const lap = new CooldownLap(c, 2 * c.length, 0, 74, 0, true)
    fx.start(lap, winner)
    for (let i = 0; i < 540; i++) {
      lap.tick(1 / 60, 0)
      fx.render(lap, 1 / 60)
      if (i === 30) assert.ok(scene.children[0].visible && scene.children[0].count > 0)
    }
    assert.equal(scene.children.length, 1)
    assert.equal(scene.children[0].visible, false)
  }
})

test('places, penalty window and final time stay locked after rivals continue', () => {
  const c = circuits[3]
  const rivals = [1, 2, 3, 4].map((gap) => ({
    d: c.length * 2 - 40 * gap, pace: 40, finish: 0,
  }))
  const before = structuredClone(rivals)
  for (const [i, label] of ['1ST', '2ND', '3RD', '4TH', '5TH'].entries()) {
    const result = circuitResult(c, 150, i, rivals)
    assert.deepEqual(result, { total: 150 + i, place: i + 1, label })
  }
  assert.deepEqual(rivals, before)
  rivals[3].finish = 149.7
  const result = circuitResult(c, 150, 0, rivals)
  for (const bot of rivals) { bot.d += 800; bot.finish = 151 }
  assert.deepEqual(result, { total: 150, place: 2, label: '2ND' })
})

test('full grid classification uses the configured lap count for penalties', () => {
  const c = circuits[3]
  const rivals = Array.from({ length: 19 }, () => ({ d: c.length * 3 - 30, pace: 30, finish: 0 }))
  assert.equal(circuitResult(c, 150, 1, rivals, 3).place, 20)
  assert.equal(circuitResult(c, 150, 1, rivals, 4).place, 1)
})

test('turning off cinematics preserves full-speed driving after the flag', () => {
  const lap = (enabled) => new CooldownLap(circuits[3], 0, 0, 30, 0, enabled)
  const slow = lap(true), normal = lap(false)
  for (let i = 0; i < 60; i++) {
    slow.tick(1 / 60, 0)
    normal.tick(1 / 60, 0)
  }
  assert.ok(slow.distance < 9 && normal.distance > 30)
  for (let i = 0; i < 120; i++) slow.tick(1 / 60, 0)
  assert.equal(slow.tick(1 / 60, 0), 1 / 60)
})

for (const c of circuits) {
  test(c.name + ' drives another full lap without advancing the result or losing the camera', () => {
    const race = new Progress(c)
    race.high = race.distance = c.length * 2 + 0.25
    const camera = new PerspectiveCamera()
    const lap = new CooldownLap(c, race.distance, 9.8, 94, -0.17, true)
    for (let i = 0; i < 60 * 610 && lap.distance < 3 * c.length; i++) {
      lap.tick(1 / 60, 0.84)
      assert.ok(lap.speed > 0 && Math.abs(lap.side) <= 9.8)
      if (i % 30 !== 0) continue
      const position = c.point(lap.distance, lap.side)
      position.y += 0.69
      for (const aspect of [0.46, 1.78, 2.4]) {
        camera.aspect = aspect
        lap.frame(camera)
        camera.updateMatrixWorld()
        const p = position.clone().project(camera)
        assert.ok(p.z > 0 && p.z < 1 && Math.abs(p.x) < 0.6 && Math.abs(p.y) < 0.6)
        assert.ok(aspect < 1 ? p.y > 0.25 : p.x > 0.25)
        const road = c.near(camera.position.x, camera.position.z, lap.distance)
        assert.ok(Math.abs(road.offset) < 10 && camera.position.y > road.height)
      }
    }
    assert.equal(race.distance, c.length * 2 + 0.25)
    assert.ok(lap.distance > c.length * 3)
    assert.equal(lap.side, 0)
  })
}
