import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { duration, opening, grid, filmCamera } from './cinematics.ts'
import { circuits, modes } from './race.ts'
import { openingComposite, openingTitle, shotBlendSeconds, titleHold } from './opening-composite.ts'
import { openingRev, packSound } from './opening-audio.ts'
import { aerialDur, burnoutDur, launchDur, launchCamera, launchPose, passTime, passCamera, gridD, gridLane } from './opening-launch.ts'

test('opening throttle varies by shot and runs continuously into the approaching pack', () => {
  const rhythms = new Set()
  for (let i = 0; i < 11; i++) {
    const samples = Array.from({ length: 101 }, (_, k) => openingRev(i, k / 100))
    rhythms.add(samples.map(s => s.rev).join())
    assert.deepEqual(samples[0], samples.at(-1))
    assert.ok(samples.every(s => s.rev >= 0 && s.rev <= 1 && s.throttle >= 0 && s.throttle <= 1))
  }
  assert.ok(rhythms.size >= 3)
  const { pop, ...idle } = openingRev(0, 1)
  assert.deepEqual(packSound(-aerialDur - burnoutDur, 11), idle)
  let previous = idle
  for (let t = -aerialDur - burnoutDur; t < launchDur; t += .01) {
    const sample = packSound(t, 11)
    assert.ok(sample.throttle >= 0 && sample.throttle <= 1 && sample.rev >= 0 && sample.rev <= 1)
    assert.ok(Math.abs(sample.rev - previous.rev) < .03)
    assert.ok(Math.abs(sample.throttle - previous.throttle) < .05)
    assert.ok(Math.abs((4 + sample.distance) / (4 + previous.distance) - 1) < .04)
    previous = sample
  }
})

test('the last car recedes before the title without a second volume surge', () => {
  const last = passTime(10)
  assert.ok(last < launchDur - 1.15)
  const passing = packSound(last, 11)
  let previous = packSound(last + 0.25, 11)
  for (let t = last + 0.26; t <= launchDur - .55; t += 0.01) {
    const sample = packSound(t, 11)
    assert.ok(sample.distance >= previous.distance && sample.rev <= previous.rev)
    previous = sample
  }
  assert.ok(previous.rev < passing.rev * 0.8 && previous.distance > passing.distance * 2)
})

test('burnout releases the same staggered grid, with continuous travel through the camera cut', () => {
  for (let i = 0; i < 11; i++) {
    const start = launchPose(0, i)
    assert.equal(start.d, gridD(i))
    assert.equal(start.rollAngle, 0)
    assert.ok(start.extraSpin > 0)
    assert.ok(Math.abs(launchPose(passTime(i), i).d - passCamera) < 1e-8)
    if (i) assert.ok(passTime(i) > passTime(i-1))
    let previous = start
    for (let t = .01; t <= launchDur; t += .01) {
      const car = launchPose(t, i)
      assert.equal(car.lane, gridLane(i))
      assert.ok(car.d >= previous.d && car.d - previous.d < .7)
      assert.ok(car.extraSpin >= previous.extraSpin - 1e-8)
      if (t >= 1) assert.equal(car.slip, 0)
      previous = car
    }
  }
})

test('the launch keeps a car in frame across tracks and aspect ratios through the final pan', () => {
  for (const aspect of [.48, 1, 1.78, 2.39]) {
    const camera = new PerspectiveCamera(50, aspect, .1, 500)
    for (const course of circuits) {
      for (let frame = -75; frame <= 120; frame++) {
        const t = frame / 30
        launchCamera(camera, course, t, 11)
        camera.updateMatrixWorld()
        let seen = false
        for (let i = 0; i < 11 && !seen; i++) {
          const {d, lane} = launchPose(t, i)
          const p = course.point(d, lane)
          p.y += .55
          p.project(camera)
          seen = Math.abs(p.x) < 1 && Math.abs(p.y) < .8 && p.z > 0 && p.z < 1
        }
        assert.ok(seen, course.id + ' / ' + aspect + ' at ' + t)
      }
    }
  }
})

test('Neon Rush and team marks hold three seconds longer without extending the flyby', () => {
  assert.equal(titleHold, 3)
  for (const shots of [1, 6, 11]) {
    const originalEnd = shots * 2.2 + aerialDur + burnoutDur + launchDur
    const total = originalEnd + titleHold
    assert.equal(openingTitle(originalEnd - 1.1, total).alpha, 0)
    assert.equal(openingTitle(originalEnd - 0.6, total).covered, false)
    for (let t = originalEnd - 0.55; t <= total - 0.35; t += 0.025) {
      assert.deepEqual(openingTitle(t, total), { covered: true, fade: 1, alpha: 1 })
    }
    assert.equal(openingTitle(total, total).alpha, 0)
  }
})

test('showcase blends from the complete previous shot without clearing either view', () => {
  const layers = []
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: v => v.set(640, 360),
    copyFramebufferToTexture(texture) {
      texture.sourceFrame = layers.slice()
    },
    render(quad) {
      assert.equal(this.autoClear, false)
      const { frame, opacity, split } = quad.material.uniforms
      layers.push({ source: frame.value.sourceFrame, alpha: opacity.value, split: split.value })
    },
  }
  const film = openingComposite(renderer)
  layers.push('A')
  film.captureLeft()
  layers.splice(0, 1, 'B')
  film.present(true, 0, 2.17, 0.03)
  assert.deepEqual(layers, ['B', { source: ['A'], alpha: 1, split: true }])
  const pair = layers.slice()
  for (const fraction of [0, 0.5, 1]) {
    layers.splice(0, layers.length, 'C')
    film.present(false, 1, fraction * shotBlendSeconds, 2)
    if (fraction < 1) assert.deepEqual(layers[1], { source: pair, alpha: 1 - fraction, split: false })
    else assert.deepEqual(layers, ['C'])
    assert.equal(renderer.autoClear, true)
  }
  film.present(false, 3, 0, 2)
  assert.deepEqual(layers, ['C'], 'returning from a hidden tab must not replay an old shot')
  film.dispose()
})

test('opening lights ignite in order and car accelerates past the camera before the logo', () => {
  assert.deepEqual(opening(0).lights, [0, 0])
  assert.deepEqual(opening(0.47).lights, [1, 0])
  assert.deepEqual(opening(0.8).lights, [1, 1])
  assert.equal(opening(3).travel, 0)
  assert.ok(opening(4.5).travel > 12)
  assert.equal(opening(5).logo, 1)
  assert.equal(opening(duration.opening).logo, 0)
  for (const c of circuits) {
    assert.ok(c.point(0).length() < 0.001)
    assert.ok(Math.abs(c.yaw(0)) < 0.001)
    assert.ok(Math.abs(c.point(12).x) < 0.5)
  }
})

test('grid caption clears before the low pass and blends completely by countdown', () => {
  assert.equal(grid(1).caption, 1)
  assert.equal(grid(2.85).caption, 0)
  assert.equal(grid(5).blend, 0)
  assert.equal(grid(duration.grid).blend, 1)
  assert.equal(grid(duration.grid).rev, 0)
})

test('cinematic cameras stay above the road and outside the cars for all modes', () => {
  const camera = new PerspectiveCamera()
  for (const aspect of [0.48, 1.78, 2.4]) {
    camera.aspect = aspect
    for (const [mode] of modes.entries()) {
      const positions = [new Vector3()]
      if (mode === 0) {
        for (const x of [-3.8, 3.8]) for (const z of [-9, -19]) positions.push(new Vector3(x, 0, z))
      } else if (mode === 2) positions.push(new Vector3(3.8, 0, 22), new Vector3(-3.8, 0, 33))
      for (const film of ['opening', 'grid']) {
        for (let t = 0; t <= duration[film]; t += 1 / 60) {
          filmCamera(camera, film, t, mode)
          const { x, y, z } = camera.position
          assert.ok(y > 0.2 && Number.isFinite(camera.quaternion.w))
          if (film === 'opening') positions[0].z = -opening(t).travel
          else positions[0].z = 0
          // Rivals are only spawned for the pre-race sequence.
          for (const p of film === 'grid' ? positions : [positions[0]])
            assert.ok(y > 1.65 || Math.abs(x - p.x) > 1.25 || Math.abs(z - p.z) > 2.55)
        }
      }
    }
  }
})
