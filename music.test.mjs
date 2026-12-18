import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleRate, soundtrack, playMusic } from './music.ts'

test('synth loop has 16 bars, headroom and a smooth seam', () => {
  const data = soundtrack()
  assert.equal(data.length, sampleRate * 32)
  const peak = data.reduce((n, sample) => Math.max(n, Math.abs(sample)), 0)
  assert.ok(peak > 0.2 && peak < 1)
  assert.ok(Math.abs(data[0] - data.at(-1)) < 0.01)
})

test('one continuous loop changes level only when the mix changes', () => {
  const changes = []
  let starts = 0
  const source = { connect: (node) => node, start: () => starts++ }
  const ctx = {
    currentTime: 0,
    createBuffer: () => ({ getChannelData: () => new Float32Array(10) }),
    createBufferSource: () => source,
    createGain: () => ({ connect() {}, gain: { setTargetAtTime: (v) => changes.push(v) } }),
  }
  const mix = playMusic(ctx, new Float32Array(10))
  for (const value of [0.195, 0.195, 0.105, 0, 0, 0.105]) mix(value)
  assert.deepEqual(changes, [0.195, 0.105, 0, 0.105])
  assert.equal(source.loop, true)
  assert.equal(starts, 1)
})
