import test from 'node:test'
import assert from 'node:assert/strict'
import { circuits, Progress } from './race.ts'
import './gameplay.test.mjs'
for (const course of circuits) {
  const { point, near, delta, length } = course
  test(course.name + ' projects both edges and fits on the minimap', () => {
    assert.ok(Math.abs(course.yaw(0)) < 0.001)
    for (const p of course.samples) {
      const [x, y] = course.project(p)
      assert.ok(x >= 25 && x <= 335 && y >= 25 && y <= 275)
    }
    for (let d = 0; d < length; d += 1.3)
      for (const side of [-11, 0, 11]) {
        const { x, z } = point(d, side),
          n = near(x, z, d)
        assert.ok(Math.abs(delta(n.d, d)) < 0.25)
        assert.ok(Math.abs(n.offset - side) < 0.08)
      }
  })
  test(course.name + ' completes two projected laps at racing speed', () => {
    const r = new Progress(course)
    const speed = 110,
      hz = 60
    const finishTick = Math.ceil((2 * length * hz) / speed)
    for (let tick = 1; tick <= finishTick; tick++) {
      const d = (tick * speed) / hz
      const p = point(d, 5 * Math.sin(d / 55))
      r.update(near(p.x, p.z, r.distance).d)
      assert.ok(Math.abs(r.distance - d) < 0.25)
      assert.equal(r.finished, tick === finishTick)
    }
    assert.equal(r.lap, 2)
  })
  test(course.name + ' rejects shortcuts and finishes after two laps', () => {
    const r = new Progress(course)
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
}

test('GP layouts have a clear starting grid, distinct turns and braking zones', () => {
  const lengths = {
    monza: 5793, silverstone: 5891, spa: 7004, bahrain: 5412,
    spielberg: 4318, interlagos: 4309, melbourne: 5278, austin: 5513,
    shanghai: 5451, suzuka: 5807, jeddah: 6174, miami: 5412, montreal: 4361, monaco: 3337,
    barcelona: 4657, hungaroring: 4381, zandvoort: 4259, madrid: 5414, baku: 6003, singapore: 4927,
    mexico: 4304, vegas: 6201, lusail: 5419, yas: 5281,
  }
  for (const c of circuits.slice(1)) {
    assert.equal(c.length, lengths[c.id])
    assert.ok(c.point(0).length() < 0.01)
    assert.ok(Math.abs(c.point(-45).x) < 1)
    assert.ok(c.boards.size >= 3)
    let straight = 0,
      topPace = 0,
      longest = 0,
      changes = 0,
      last = 0
    for (let d = 0; d < c.length; d++) {
      const turn = Math.sin(c.yaw(d + 1) - c.yaw(d))
      assert.ok(Math.abs(turn) < 1 / 24, c.name + ' kerb clearance at ' + d)
      if (Math.abs(turn) < 0.002) longest = Math.max(longest, ++straight)
      else {
        if (Math.sign(turn) !== last) changes++
        last = Math.sign(turn)
        straight = 0
      }
      const speed = c.pace(d, 3)
      topPace = Math.max(topPace, speed)
      assert.ok(speed > 15 && speed <= 75)
    }
    // A continuous pit straight can straddle the timing line (Albert Park).
    for (let d = 0; d < c.length && straight; d++) {
      if (Math.abs(Math.sin(c.yaw(d + 1) - c.yaw(d))) >= 0.002) break
      longest = Math.max(longest, ++straight)
    }
    assert.ok(topPace > 70, c.name)
    assert.ok(longest >= (c.id === 'monaco' ? 350 : 450) && changes >= 10, c.name)
  }
})
import { Relay, route, extension, relayTime, DriftChain, crosses } from './challenges.ts'
test('relay requires ordered gates, adds time exactly once and stops at the finish', () => {
  const r = new Relay()
  assert.equal(r.update(1, route[1].x, route[1].z), false)
  for (const [i, g] of route.entries()) {
    assert.equal(Math.abs(g.dx) + Math.abs(g.dz), 1)
    assert.equal(g.x % 32 === 0 && g.z % 32 === 0, true)
    assert.equal(r.update(3, g.x, g.z), true)
    assert.equal(r.update(0, g.x, g.z), false)
    assert.equal(r.index, i + 1)
  }
  assert.equal(r.left, relayTime - 1 + extension * (route.length - 1) - route.length * 3)
  assert.ok(r.finished)
})
test('relay cannot be revived after timeout', () => {
  const r = new Relay()
  assert.equal(r.update(relayTime + 1, 0, -96), false)
  assert.equal(r.update(0, 0, -96), false)
  assert.equal(r.index, 0)
  assert.equal(r.left, 0)
})
test('speed trap checks line crossing and lane width in both directions', () => {
  const g = route[0]
  assert.ok(crosses(g, 0, -95, 0, -96))
  assert.ok(!crosses(g, 0, -96, 0, -97))
  assert.ok(crosses(g, 0, -97, 0, -95))
  assert.ok(!crosses(g, 10, -95, 10, -97))
  assert.ok(!crosses(g, 0, -96, 0, -96))
  assert.ok(crosses(route[2], 190, -224, 194, -224))
})
test('drift chains reward linked slides, bank once and cancel on hard impact', () => {
  const d = new DriftChain()
  for (let i = 0; i < 240; i++) d.update(1 / 60, 6, false)
  assert.equal(d.multiplier, 5)
  d.update(0.8, 0, false)
  assert.equal(d.total, 0)
  d.update(0.2, 7, false)
  const score = d.update(1.4, 0, false)
  assert.ok(score > 400)
  assert.equal(d.best, score)
  assert.equal(d.update(2, 0, false), 0)
  d.update(0.7, 5, false)
  assert.ok(d.update(0.1, 6, true) < 0)
  assert.equal(d.multiplier, 1)
  assert.equal(d.total, score)
  assert.equal(d.points, 0)
})
import { Handling } from './handling.ts'
import { tunes } from './race.ts'

function driver(cfg, speed = 35) {
  const h = new Handling()
  let motion = { x: 0, z: -speed, angle: 0 }
  function tick(turn, handbrake, road = null, throttle = true) {
    motion = h.step(
      1 / 60,
      cfg,
      motion.angle,
      motion,
      { turn, handbrake, throttle, brake: false, nitro: false },
      road,
    )
    return motion
  }
  return { h, tick }
}

for (const cfg of tunes) {
  test(cfg.name + ' enters and recovers from a slide progressively', () => {
    const { h, tick } = driver(cfg)
    const first = tick(1, true)
    assert.ok(first.slip < 1 && h.slide > 0 && h.slide < 0.15)
    for (let i = 1; i < 59; i++) tick(1, true)
    const mid = tick(1, true)
    assert.ok(mid.slip > 10 && h.cameraOffset < 0)
    const release = tick(0, false)
    assert.ok(release.slip > mid.slip * 0.8 && release.slip < mid.slip)
    assert.ok(Math.abs(release.side - mid.side) < 1 && release.along > mid.along - 1)
    for (let i = 0; i < 59; i++) tick(0, false)
    const out = tick(0, false)
    assert.ok(Math.abs(out.side) < 0.3 && Math.abs(out.angle - mid.angle) < 0.14)
    assert.ok(Math.abs(h.cameraOffset) < 0.01 && h.slide < 0.01)
  })
  test(cfg.name + ' countersteers promptly, then resets all motion state', () => {
    const { h, tick } = driver(cfg)
    for (let i = 0; i < 60; i++) tick(1, true)
    for (let i = 0; i < 7; i++) tick(-1, false)
    assert.ok(h.yawRate < 0 && h.steer < 0)
    h.reset()
    assert.deepEqual(h, new Handling())
  })
}

test('straight and reverse driving cannot farm drift points', () => {
  for (const speed of [35, 0, -10]) {
    const { tick } = driver(tunes[0], speed)
    for (let i = 0; i < 90; i++) assert.equal(tick(speed > 0 ? 0 : 1, true, null, false).slip, 0)
  }
})
test('a rail does not snap the heading, and nitro release keeps momentum', () => {
  const { tick } = driver(tunes[0], 81)
  const v = tick(0, false, { angle: 1, offset: 10.3 })
  assert.ok(v.angle > 0 && v.angle < 0.01)
  assert.ok(v.along > 79 && v.along < 81)
})

import { Group } from 'three'
import { venueGround } from './gp-venues.ts'

const relief = {
  monza: 12.8, silverstone: 11.3, spa: 102.2, bahrain: 16.9,
  spielberg: 63.3, interlagos: 43, melbourne: 2.6, austin: 30.9,
  shanghai: 7.4, suzuka: 40.4, jeddah: 5, miami: 8, montreal: 5.2, monaco: 42, barcelona: 29.6,
  hungaroring: 34.7, zandvoort: 19, madrid: 22, baku: 26.8, singapore: 5.3, mexico: 2.8,
  vegas: 10, lusail: 6, yas: 10.7,
}
for (const c of circuits.slice(1)) {
  test(c.name + ' elevation joins across laps and keeps terrain below both shoulders', () => {
    const { profile, length } = c
    assert.ok(Math.abs(profile.high - profile.low - relief[c.id]) < 1e-6)
    assert.equal(profile.grade(0), 0)
    const floor = venueGround(c, new Group())
    for (let d = -40; d < length; d += 4) {
      assert.ok(Math.abs(profile.height(d + length) - profile.height(d)) < 1e-6)
      assert.ok(Math.abs(profile.grade(d)) < 0.155)
      for (const side of [-13, 0, 13]) {
        const p = c.point(d, side),
          r = c.near(p.x, p.z, d)
        assert.ok(p.y > floor(p.x, p.z), 'terrain at ' + d)
        assert.ok(Math.abs(p.y - r.height) < 0.04, 'road at ' + d)
        assert.ok(Number.isFinite(r.grade))
      }
    }
  })
}
test('Spa falls into Eau Rouge before climbing Raidillon, while Bay City remains level', () => {
  const p = circuits.find((c) => c.id === 'spa').profile
  assert.equal(p.landmark(890), 'Eau Rouge')
  assert.equal(p.landmark(1040), 'Raidillon')
  assert.ok(p.grade(600) < -0.04)
  assert.ok(p.height(1200) - p.height(870) > 30)
  assert.ok(p.grade(990) > 0.14)
  assert.ok(circuits[0].samples.every((pt) => pt.y === 0))
})
test('slope acceleration follows the direction of travel', () => {
  const speed = (grade, heading = 0) =>
    new Handling().step(
      1 / 60,
      tunes[0],
      heading,
      { x: 0, z: -25 * Math.cos(heading) },
      { turn: 0, brake: false, nitro: false, handbrake: false, throttle: true },
      { angle: 0, offset: 0, grade },
    ).along
  assert.ok(speed(0.15) < speed(0))
  assert.ok(speed(-0.15) > speed(0))
  assert.ok(speed(0.15, Math.PI) > speed(0, Math.PI))
})
import { venue } from './venues.ts'
import { gpLocations, buildGrandPrix } from './gp-venues.ts'
import { shore } from './gp-landmarks.ts'
import { Texture, Vector3, Euler } from 'three'
test('Suzuka crossing keeps each car on its own deck and ignores the other barriers', () => {
  const c = circuits.find(c => c.id === 'suzuka')
  const collides = (a, b) => Boolean((a >>> 16) & b) && Boolean((b >>> 16) & a)
  for (const [here, other] of [[2340, 4711], [4711, 2340]]) {
    const p = c.point(here)
    const otherRoad = c.near(p.x, p.z, other)
    assert.ok(otherRoad.distance < 2 && Math.abs(otherRoad.height - p.y) > 9)
    for (let d = here - 110; d <= here + 110; d++) {
      const car = c.collisionGroups(d)
      assert.ok(collides(car, c.collisionGroups(d + 2, true)))
      assert.ok(collides(car, c.collisionGroups(d - 2)))
      if (Math.abs(here - d) <= 40) {
        assert.ok(!collides(car, c.collisionGroups(other, true)))
        assert.ok(!collides(car, c.collisionGroups(other)))
      }
    }
  }
})
test('new GP venues retain existing track IDs and keep water clear of the racing surface', () => {
  assert.equal(circuits.length, 25)
  assert.equal(new Set(circuits.map(c => c.id)).size, 25)
  assert.deepEqual(circuits.slice(0, 5).map(c => c.id), ['bay', 'bahrain', 'silverstone', 'monza', 'spa'])
  for (const c of circuits.slice(5)) {
    assert.ok(gpLocations[c.id])
    for (let d = 0; d <= 152; d += 8) assert.ok(Math.abs(c.point(d).x) < 0.1)
    for (const {x, z} of c.samples) assert.ok(shore(c.id, x, z) > 20)
  }
})
for (const c of circuits.slice(1)) {
  test(c.name + ' keeps stands and pits clear of the racing line and releases the lights at GO', () => {
    const g = new Group()
    const boxes = []
    let seed = 713
    const { signals } = (gpLocations[c.id] ? buildGrandPrix : venue)(
      c,
      g,
      (p, w, h, d, color, a = 0, material, pitch = 0) => boxes.push({ p, w, h, d, a, pitch }),
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
      () => new Texture(),
    )
    const lamps = g.children.filter((o) => o.geometry.type === 'CircleGeometry' && o.geometry.parameters.radius === 0.45)
    assert.equal(lamps.length, 10)
    for (const [clock, lit] of [
      [-3, 2],
      [-1.8, 6],
      [-0.1, 10],
      [0, 0],
      [15, 0],
    ]) {
      signals(clock)
      assert.equal(lamps.filter((m) => m.material.color.getHex() === 0xff1808).length, lit)
    }
    for (const { p, w, h, d, a, pitch } of boxes) {
      const r = c.near(p.x, p.z)
      assert.ok([p.x, p.y, p.z, w, h, d, a, pitch].every(Number.isFinite))
      if (r.distance > Math.hypot(w, h, d) / 2 + 11) continue
      const orientation = new Euler(pitch, -a, 0, 'YXZ')
      for (const x of [-w / 2, 0, w / 2])
        for (const z of [-d / 2, 0, d / 2]) {
          const v = new Vector3(x, -h / 2, z).applyEuler(orientation).add(p)
          const road = c.near(v.x, v.z)
          const crossing = c.id === 'suzuka' && Math.abs(road.d - 4711) < 75
          if (crossing && v.y + h < road.height) {
            const lower = c.near(v.x, v.z, 2340)
            assert.ok(lower.distance > 11 || v.y > lower.height + 5.95, 'blocked underpass')
          } else {
            assert.ok(
              road.distance > 11 || v.y > road.height + 5.95,
              'clearance at ' + road.d + ' near ' + p.toArray(),
            )
          }
        }
    }
  })
}
