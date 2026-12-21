import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { duration, opening, grid, filmCamera } from './cinematics.ts'
import { circuits, modes } from './race.ts'
import { openingComposite, openingTitle, shotBlendSeconds, titleHold } from './opening-composite.ts'
import { openingRev, packSound, passSpacing, passSpeed, passStart, cameraD } from './opening-audio.ts'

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
  assert.deepEqual(packSound(-2.2, 11), idle)
})

test('the last car recedes before the title without a second volume surge', () => {
  const last = (cameraD - passStart + 10 * passSpacing) / passSpeed
  const passing = packSound(last, 11)
  let previous = packSound(last + 0.25, 11)
  for (let t = last + 0.26; t <= 2.65; t += 0.01) {
    const sample = packSound(t, 11)
    assert.ok(sample.distance >= previous.distance && sample.rev <= previous.rev)
    previous = sample
  }
  assert.ok(previous.rev < passing.rev * 0.8 && previous.distance > passing.distance * 2)
})

test('Neon Rush and team marks hold three seconds longer without extending the flyby', () => {
  assert.equal(titleHold, 3)
  for (const shots of [1, 6, 11]) {
    const originalEnd = shots * 2.2 + 2.2 + 3.2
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
