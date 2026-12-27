// Deterministic headless soak. One player slot and 21 server-controlled cars.
// Run independently of the fast suite so regular development stays responsive.
import assert from 'node:assert/strict'
import { circuits } from './race.ts'
import { backfill } from './pit-grid.ts'

const laps = 4, count = 21, hz = 60
let finishers = 0, changes = 0
for (const course of circuits) {
  let seed = 2026
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const grid = backfill(course, laps, 1, count, 9, random)
  let frame = 0
  for (; frame < hz * 1500 && grid.cars.some(c => !c.finish); frame++) {
    grid.tick(1/hz, (frame + 1)/hz, [])
    if (frame % hz === 0) {
      for (const car of grid.cars) {
        assert.ok(Number.isFinite(car.d + car.side + car.pace + car.driver.run.wear), course.id)
        assert.ok(car.pace >= 0, course.id)
      }
    }
  }
  for (const car of grid.cars) {
    const run = car.driver.run
    const label = course.id + ' at ' + Math.round(car.d) + 'm in ' + run.stage
    assert.ok(car.finish > 0 && car.d >= course.length * laps, label)
    assert.ok(run.changes > 0, 'No tyre change on ' + label)
    changes += run.changes
    finishers++
  }
  console.log(course.id, 'last finish', Math.round(frame / hz), 's')
}
console.log({ circuits: circuits.length, laps, finishers, changes })
