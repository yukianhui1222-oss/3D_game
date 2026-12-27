import test from 'node:test'
import assert from 'node:assert/strict'
import { circuits, tunes, Progress } from './race.ts'
import { Handling } from './handling.ts'
import { RaceControl } from './raceControl.ts'
import { RivalField, qualifyingTimes } from './rivals.ts'
import { Overtaking, zones } from './overtaking.ts'
import { circuitResult, circuitKey, projectedFinish } from './finish.ts'
import { cruiseSpeed } from './gearbox.ts'

const track = circuits[1]
const dt = 1 / 60
const rival = (d, side, pace = 0) => ({ d, side, pace, finish: 0 })
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`)

// Run the lead car and pursuer through a detection line at 60 m/s.
function approach(course, gate, gapFrames, lap = 2) {
  const field = new Overtaking()
  const cars = [rival(0, 0, 60), rival(0, 4, 60)]
  let ticks = 0
  function drive(metres, wet = 0, gas = true) {
    cars[1].d = (lap - 1) * course.length + metres
    cars[0].d = cars[1].d + gapFrames
    field.detect(course, cars, dt, ++ticks * dt)
    field.evaluate(course, cars, 0, dt, wet, true)
    return field.evaluate(course, cars, 1, dt, wet, gas)
  }
  for (let i = gate[0] - gapFrames - 1; i <= gate[0] + 1; i++) drive(i)
  return { field, drive }
}

test('DRS opens on the second lap within a second and closes before braking on each layout', () => {
  for (const c of circuits) {
    assert.ok(zones[c.id].length)
    for (const gate of zones[c.id]) {
      const [detect, open, end] = gate
      assert.ok(detect < open && open < end && end < c.length)
      const { field, drive } = approach(c, gate, 59)
      assert.equal(field.player.drs, 'armed')
      close(drive(open), 5)
      assert.equal(field.player.drs, 'open')
      close(drive(end), 0)
      assert.equal(field.player.drs, 'off')
      assert.ok(approach(c, gate, 60).drive(open) > 0)
      assert.equal(approach(c, gate, 61).drive(open), 0)
      assert.equal(approach(c, gate, 30, 1).drive(open), 0)
    }
  }
})

test('DRS stays shut after rain, braking, reverse re-crossings or a reset', () => {
  const gate = zones.bahrain[0]
  for (const [wet, gas] of [
    [1, true],
    [0, false],
  ]) {
    const { field, drive } = approach(track, gate, 30)
    assert.ok(drive(gate[1]) > 0)
    close(drive(65, wet, gas), 0)
    close(drive(66), 0)
    drive(gate[0] - 1)
    drive(gate[0] + 1)
    assert.equal(field.player.drs, 'off')
  }
  const { field, drive } = approach(track, gate, 30)
  drive(60)
  field.resetPlayer()
  close(drive(61), 0)
  drive(gate[0] - 1)
  drive(gate[0] + 1)
  close(drive(gate[1]), 0)
})

test('a rival following the player can also use DRS, including a same-tick crossing', () => {
  const air = new Overtaking()
  const cars = [rival(0, 4, 60), rival(0, 0, 60)]
  for (let i = 0; i <= 60; i++) {
    cars[0].d = track.length + i - 0.6
    cars[1].d = track.length + i - 0.2
    air.detect(track, cars, dt, i * dt)
    const first = air.evaluate(track, cars, 0, dt, 0, true)
    const second = air.evaluate(track, cars, 1, dt, 0, true)
    if (i === 60) {
      close(first, 5)
      close(second, 0)
    }
  }
})

test('draft builds across the lap seam, fades outside the wake and has no effect on nitro limits', () => {
  const race = new RaceControl()
  race.begin(track, 'draft', 0, true, true)
  const player = rival(track.length - 8, 0, 60)
  const leader = rival(track.length + 7, 0, 60)
  const air = race.field.overtaking
  const run = () => air.evaluate(track, [leader, player], 1, dt, 0, true)
  for (let i = 0; i < 60; i++) run()
  assert.ok(race.snapshot().draft > 0.95)
  leader.side = 5
  for (let i = 0; i < 60; i++) run()
  close(race.snapshot().draft, 0)
  leader.side = 0
  leader.pace = 0
  close(run(), 0)
  const cruise = cruiseSpeed(tunes[0].boost)
  function drive(speed, gain, nitro) {
    return new Handling().step(
      dt,
      tunes[0],
      0,
      { x: 0, z: -speed },
      { turn: 0, throttle: true, brake: false, handbrake: false, nitro },
      null,
      undefined,
      0,
      1,
      gain,
    ).along
  }
  assert.ok(drive(cruise, 8, false) > drive(cruise, 0, false))
  close(drive(cruise + 16, 8, true), cruise + 16)
  race.resetCar()
  close(race.snapshot().draft, 0)
})

test('photo finish ranks both drivers at the line instead of at the end of the physics tick', () => {
  const race = new RaceControl()
  race.begin(track, 'photo', 0, true, true)
  for (let i = 1; i < 6; i++) race.update(i * 30, (i * track.length) / 3 + 0.01, 0, 0, 0)
  race.update(180 - dt, 2 * track.length - 0.25, 0, 0, 0)
  assert.equal(race.finishTime, null)
  race.update(180, 2 * track.length + 0.75, 0, 0, 0)
  close(race.finishTime, 180 - 0.75 * dt)
  const other = [{ finish: 180 - 0.5 * dt }]
  assert.equal(circuitResult(track, race.finishTime, 0, other).place, 1)
  assert.equal(circuitResult(track, race.finishTime, 3, other).place, 2)
})

test('all rival fields clear two laps, pass slower traffic and stay in bounds', () => {
  for (const course of circuits) {
    const field = new RivalField()
    field.reset(1)
    const cars = [rival(9, 3.8), rival(9, -3.8), rival(19, 3.8), rival(19, -3.8)]
    const parked = rival(0, 0)
    const wet = course.id === 'spa' ? 1 : 0
    for (let i = 1; i < 450 * 60 && cars.some((car) => !car.finish); i++) {
      field.step(course, cars, parked, dt, i * dt, wet, 1)
      for (let j = 0; j < cars.length; j++) {
        const car = cars[j]
        assert.ok(Math.abs(car.side) <= 7 && car.pace >= 0)
        for (let k = j + 1; k < cars.length; k++) {
          assert.ok(
            Math.abs(course.delta(car.d, cars[k].d)) >= 4.8 || Math.abs(car.side - cars[k].side) >= 2.5,
          )
        }
      }
    }
    assert.ok(
      cars.every((car) => car.finish > 0),
      course.id,
    )
  }
})

test('driver looks through the lap seam and goes around a slower car', () => {
  const field = new RivalField()
  const car = rival(track.length - 8, 0, 20)
  for (let i = 1; i <= 90; i++) field.step(track, [car], rival(2, 0), dt, i * dt, 0, 1)
  assert.ok(car.d > track.length + 2)
})

test('qualifying sets the grid, restart keeps it, fresh start and career clear it', () => {
  const race = new RaceControl()
  const times = qualifyingTimes(track, 0)
  const rain = qualifyingTimes(track, 1)
  assert.ok(times.every((v, i) => v > 0 && v < rain[i]))
  race.requestQualifying(true)
  race.begin(track, 'test', 0, true, true)
  assert.equal(race.qualifying, true)
  assert.equal(race.requestPit('soft'), false)
  const target = (times[1] + times[2]) / 2
  for (let i = 1; i <= 3; i++)
    assert.equal(race.update((target * i) / 3, (track.length * i) / 3 + 0.001, 0, 0, 0), i === 3)
  race.begin(track, 'test', 0, true, false)
  assert.equal(race.snapshot().gridPosition, 3)
  const cars = times.map((_, i) => {
    const car = rival(0, 0)
    race.placeRival(car, i)
    return car.d
  })
  assert.deepEqual(
    cars.sort((a, b) => a - b),
    [-16, -8, 8, 16],
  )
  race.begin(track, 'test', 0, true, false)
  assert.equal(race.snapshot().gridPosition, 3)
  race.begin(track, 'test', 0, true, true)
  assert.equal(race.snapshot().gridPosition, null)
  race.requestQualifying(true)
  race.begin(track, 'test', 0, false, true)
  assert.equal(race.snapshot().phase, 'race')
  race.clear()
  assert.equal(race.snapshot().phase, 'idle')
  assert.equal(race.requestPit('wet'), false)
})

test('sector crossings interpolate and a reverse crossing cannot trigger the same sector twice', () => {
  const race = new RaceControl()
  race.begin(track, 'timing', 0, true, true)
  const s = track.length / 3
  race.update(29, s - 1, 0, 0, 0)
  race.update(31, s + 1, 0, 0, 0)
  race.update(32, s - 1, 0, 0, 0)
  race.update(33, s + 1, 0, 0, 0)
  const snapshot = race.snapshot()
  close(snapshot.sectorTimes[0], 30)
  assert.equal(snapshot.sectorTimes[1], null)
  race.update(62, 2 * s, 0, 0, 0)
  race.update(96, track.length, 0, 0, 0)
  race.snapshot().lastSectors.forEach((v, i) => close(v, [30, 32, 34][i]))
  assert.equal(race.snapshot().lap, 2)
  close(race.snapshot().bestLap, 96)
  race.resetCar()
  for (let i = 1; i <= 3; i++) race.update(96 + i * 20, track.length + i * s, 0, 0, 0)
  assert.equal(race.snapshot().phase, 'finished')
  close(race.snapshot().bestLap, 96)
  assert.equal(race.snapshot().valid, false)
})

test('ghost wraps angles, handles corrupt / unavailable storage and isolates vehicle setup', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let data = '[null]'
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (_, raw) => {
        data = raw
      },
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  const race = new RaceControl()
  race.begin(track, 'ghost', 0, true, true)
  assert.equal(race.snapshot().ghost, null)
  race.update(1, 10, 0, 3.1, 0)
  race.update(2, 20, 2, -3.1, 0)
  for (let i = 1; i <= 3; i++) race.update(i * 30, (track.length * i) / 3, 0, 0, 0)
  const replay = new RaceControl()
  replay.begin(track, 'ghost', 0, true, true)
  replay.update(1.5, 12, 2, 0, 0)
  const ghost = replay.snapshot().ghost
  close(ghost.d, 15)
  close(ghost.offset, 1)
  close(Math.abs(ghost.angle), Math.PI)
  globalThis.localStorage.getItem = () => {
    throw new Error('blocked')
  }
  globalThis.localStorage.setItem = () => {
    throw new Error('blocked')
  }
  replay.begin(track, 'other', 0, true, true)
  assert.equal(replay.snapshot().ghost, null)
  for (let i = 1; i <= 3; i++) replay.update(i * 30, (track.length * i) / 3, 0, 0, 0)
  assert.ok(replay.snapshot().ghost)
})

test('pit request survives the timing line and only a stationary visit changes grip', () => {
  const race = new RaceControl()
  race.begin(track,'pit',0,true,true,7)
  const run = race.pits
  assert.ok(race.requestPit('soft'))
  race.cancelPit()
  assert.equal(race.snapshot().pitState,'none')
  race.requestPit('wet')
  const step = (s,side,v=10) => run.step(dt,track.length+s,side,v,{}, {wet:1})
  const l=run.layout
  step(-l.entry,5,0)
  assert.equal(run.weatherChange,'wet')
  assert.equal(run.compound,'standard')
  step(-l.splitIn-1,17)
  step(-l.splitIn+1,17)
  step(-l.limitIn+1,17)
  step(1,17)
  step(run.box,21.8,0)
  assert.ok(run.locked)
  assert.equal(run.request('soft'),false)
  for (let i=0;i<220;i++) step(run.box,21.8,0)
  assert.equal(race.snapshot().compound,'wet')
  assert.ok(race.grip(1)>1 && race.grip(0)<1)
  race.clear()
  assert.equal(race.grip(1),1)
})

test('suspension settles, grip responds to aero, compound and lateral load', () => {
  const h = new Handling()
  const controls = { turn: 1, throttle: true, brake: false, handbrake: false, nitro: false }
  const sample = (aero, grip) =>
    new Handling().step(
      dt,
      { ...tunes[0], aero },
      0,
      { x: 4, z: -72 },
      controls,
      null,
      undefined,
      0,
      grip,
    )
  assert.ok(sample(0.12, 1).side < sample(0, 1).side)
  assert.ok(sample(0, 1.09).side < sample(0, 1).side)
  for (let i = 0; i < 60; i++) h.step(dt, tunes[0], 0, { x: 0, z: -35 }, controls, null)
  assert.ok(h.roll > 0 && h.pitch > 0)
  for (let i = 0; i < 120; i++)
    h.step(dt, tunes[0], 0, { x: 0, z: 0 }, { ...controls, turn: 0, throttle: false }, null)
  close(h.roll, 0)
  close(h.pitch, 0)
})

test('DRS detects each lap independently through lap 20, including the last car in a 22-car field', () => {
  const gate = zones[track.id][0]
  const field = new RivalField()
  const cars = Array.from({length: 21}, () => rival(450, 6, 0))
  const player = rival(0, -2, 60)
  const leader = cars[20]
  leader.pace = 60
  let tick = 0
  for (const lap of [2, 3, 4, 20]) {
    const delta = lap === 3 ? 65 : 30
    let gain
    for (let m = gate[0] - 70; m <= gate[1]; m++) {
      player.d = (lap - 1) * track.length + m
      leader.d = player.d + delta
      gain = field.step(track, cars.slice(0, 4), player, dt, ++tick * dt, 0, 1, true, 20, [], [], [], cars.slice(4))
    }
    close(gain, lap === 3 ? 0 : 5)
  }
  const air = new Overtaking()
  leader.side = player.side
  assert.ok(air.evaluate(track, [leader, player], 1, dt, 0, true) > 0)
  air.reset()
  leader.finish = 500
  close(air.evaluate(track, [leader, player], 1, dt, 0, true), 0)
})

test('qualifying includes every entrant, with one unique grid box per driver', () => {
  for (const count of [0, 1, 4, 19, 21]) {
    const race = new RaceControl()
    race.requestQualifying(true)
    race.begin(track, 'grid', 0, true, true, 0, count)
    race.invalidateLap()
    for (let i = 1; i <= 3; i++) race.update(i * 25, i * track.length / 3 + 0.001, 0, 0, 0)
    race.begin(track, 'grid', 0, true, false, 0, count)
    assert.equal(race.snapshot().gridPosition, count + 1)
    const slots = Array.from({length: count + 1}, (_, i) => race.gridSlot(i))
    assert.deepEqual(slots.sort((a,b) => a-b), Array.from({length: count+1}, (_, i) => i))
  }
})

test('results keep session laps separate from the historical ghost and ignore cuts at the line', () => {
  const race = new RaceControl()
  race.setLaps(1)
  for (const seconds of [90, 110, 80]) {
    race.begin(track, 'best', 0, true, true)
    assert.equal(race.snapshot().sessionBest, null)
    for (let i = 1; i <= 3; i++) {
      if (seconds === 80 && i === 3) race.invalidateLap()
      race.update(seconds*i/3, i*track.length/3 + 0.000001, 0, 0, 0)
    }
    if (seconds === 80) assert.equal(race.snapshot().sessionBest, null)
    else close(race.snapshot().sessionBest, seconds)
    close(race.snapshot().bestLap, 90)
  }
  assert.notEqual(circuitKey(track.id, 2), circuitKey(track.id, 4))
  assert.notEqual(circuitKey('spa', 4), circuitKey('monza', 4))
})

test('reset cannot skip the starting grid and classified times survive the run-out', () => {
  const p = new Progress(track, 4)
  p.high = p.distance = -165
  p.reset()
  assert.equal(p.distance, -165)
  const finish = track.length * 4
  const cars = Array.from({length: 21}, () => ({d:finish+500, pace:20, finish:99}))
  assert.equal(projectedFinish(finish, 100, cars[0]), 99)
  assert.equal(projectedFinish(finish, 100, rival(finish-30, 0, 15)), 102)
  for (const [n, label] of [[10,'11TH'], [11,'12TH'], [12,'13TH'], [20,'21ST'], [21,'22ND']])
    assert.equal(circuitResult(track, 100, 0, cars.slice(0,n), 4).label, label)
})

test('Formula qualifying uses race performance and slows in the wet across all tracks', () => {
  for (const c of circuits) {
    const dry = qualifyingTimes(c, 0, 19, true)
    const wet = qualifyingTimes(c, 1, 19, true)
    assert.equal(dry.length, 19)
    assert.ok(dry.every((t, i) => t > 0 && t < wet[i] && Number.isFinite(wet[i])))
    assert.ok(dry[0] < dry[18])
  }
})
