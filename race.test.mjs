import test from 'node:test'
import assert from 'node:assert/strict'
import { point, near, delta, length, Progress } from './race.ts'
test('track projection across bends, both edges and starting seam', () => {
  for (let d = 0; d < length; d += 0.7)
    for (const side of [-11, 0, 11]) {
      const { x, z } = point(d, side),
        n = near(x, z)
      assert.ok(Math.abs(delta(n.d, d)) < 0.25)
      assert.ok(Math.abs(n.offset - side) < 0.08)
    }
})
test('no lap for reversing, teleport or resetting, then 2 valid laps', () => {
  const r = new Progress()
  for (let i = 0; i < 100; i++) {
    r.update(length - 1)
    r.update(1)
  }
  r.update(length * 0.4)
  assert.equal(r.lap, 1)
  assert.equal(r.distance, 1)
  for (let d = 2; d < length + 80; d++) r.update(d)
  assert.equal(r.lap, 2)
  r.reset()
  assert.equal(r.distance, r.checkpoint)
  assert.ok(!r.finished)
  for (let d = r.distance; d < length * 2 + 2; d++) r.update(d)
  assert.ok(r.finished)
})
