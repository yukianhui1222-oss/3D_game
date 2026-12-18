import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { circuits, Progress } from './race.ts'
import { circuitResult, CooldownLap } from './finish.ts'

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
        const road = c.near(camera.position.x, camera.position.z)
        assert.ok(Math.abs(road.offset) < 10 && camera.position.y > road.height)
      }
    }
    assert.equal(race.distance, c.length * 2 + 0.25)
    assert.ok(lap.distance > c.length * 3)
    assert.equal(lap.side, 0)
  })
}
