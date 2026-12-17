import test from 'node:test'
import assert from 'node:assert/strict'
import { actions, assign, defaults, keyName, owner, readBindings } from './bindings.ts'

test('driving keys and alternates survive saving, including both shifts', () => {
  const map = readBindings(null)
  assert.deepEqual(map, defaults)
  for (const action of actions) {
    for (const code of map[action].filter(Boolean)) {
      assert.equal(owner(map, code), action)
      assert.ok(keyName(code))
    }
  }
  assert.ok(assign(map, 'throttle', 0, 'KeyI').ok)
  assert.ok(assign(map, 'pause', 1, 'KeyP').ok)
  const loaded = readBindings(JSON.stringify(map))
  assert.deepEqual(loaded, map)
  assert.equal(owner(loaded, 'KeyI'), 'throttle')
  assert.equal(owner(loaded, 'KeyW'), undefined)
  assert.equal(owner(loaded, 'ArrowUp'), 'throttle')
  assert.equal(owner(loaded, 'KeyP'), 'pause')
  assert.equal(owner(loaded, 'Escape'), 'pause')
  assert.equal(defaults.throttle[0], 'KeyW')
})
test('reassignments swap keys without binding a key to multiple actions', () => {
  const map = readBindings(null)
  assert.ok(assign(map, 'camera', 0, 'KeyR').ok)
  assert.equal(owner(map, 'KeyC'), 'reset')
  assert.equal(owner(map, 'KeyR'), 'camera')
  assert.ok(assign(map, 'left', 0, 'ArrowLeft').ok)
  assert.deepEqual(map.left, ['ArrowLeft', 'KeyA'])
  assert.ok(assign(map, 'right', 1, '').ok)
  assert.equal(owner(map, 'ArrowRight'), undefined)
  assert.ok(assign(map, 'drift', 1, 'ArrowUp').ok)
  assert.deepEqual(map.throttle, ['KeyW', ''])
  assert.deepEqual(readBindings(JSON.stringify(map)), map)
})
test('empty alternates cannot take away primary keys and Esc remains available', () => {
  const map = readBindings(null)
  for (const [action, slot, key] of [
    ['drift', 1, 'KeyW'],
    ['drift', 0, ''],
    ['camera', 0, 'Escape'],
    ['pause', 0, 'KeyP'],
    ['brake', 1, 'Tab'],
    ['drift', 1, 'Space'],
  ]) {
    assert.equal(assign(map, action, slot, key).ok, false)
    assert.deepEqual(map, defaults)
  }
})
test('malformed, duplicate, missing and unsupported bindings fall back to defaults', () => {
  for (const json of [
    '{',
    '{}',
    ...[
      { pause: ['KeyP', ''] },
      { left: ['KeyW', ''] },
      { brake: ['', ''] },
      { reset: ['MetaLeft', ''] },
      { nitro: ['KeyN', 12] },
    ].map((change) => JSON.stringify({ ...defaults, ...change })),
  ]) {
    assert.deepEqual(readBindings(json), defaults)
  }
})
