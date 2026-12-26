import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene, PerspectiveCamera, Texture, Vector3 } from 'three'
import { Gearbox, engines } from './gearbox.ts'
import { combustion } from './formulaSound.ts'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { loadVCARB01, loadA526, loadVF26, loadFW48, cloneF1 } from './mercedes.ts'
import { Handling } from './handling.ts'
import { TrackLimits } from './track-limits.ts'
import { RaceEngineer, engineerLine } from './engineer.ts'
import { clearRadio, radioSpeak } from './radio.ts'
import { DriftChain } from './challenges.ts'
import { fleet, setup } from './garage.ts'
import { circuits, tunes } from './race.ts'
import { planLine, cue, racingLine } from './line.ts'
import { carEffects } from './particles.ts'
import { defaults, readBindings, owner } from './bindings.ts'

for (const [fileName, load] of [
  ['vcarb03', loadVCARB01],
  ['a526', loadA526],
  ['vf26', loadVF26],
  ['fw48', loadFW48],
]) {
  test(`${fileName} 2026 chassis and clone have four working wheels, steering and track limits`, async t => {
    const file = readFileSync(new URL(`./public/${fileName}.glb`, import.meta.url))
    const loader = new GLTFLoader()
    loader.register(() => ({ name: 'geometryOnly', loadTexture: async () => new Texture() }))
    loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new Texture() }))
    const gltf = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf)
    globalThis.self = globalThis
    globalThis.document = { createElement: () => ({
      getContext: () => ({ fillRect() {}, createRadialGradient: () => ({ addColorStop() {} }) }),
    }) }
    t.after(() => { delete globalThis.document; delete globalThis.self })
    const car = await load(new Texture())
    for (const model of [car, cloneF1(car)]) {
      assert.equal(model.wheels.length, 4)
      const limits = new TrackLimits()
      const track = circuits.find(c => c.id === 'suzuka')
      for (const off of [10.20, 10.40]) {
        const p = track.point(0, off)
        assert.equal(limits.crossed(track, track.near(p.x, p.z, 0), p, track.yaw(0), model), off === 10.40)
      }
      const sw = model.group.getObjectByName('F1_REAL_SW')
      assert.ok(sw)
      for (const turn of [-1, 0, 1]) {
        model.steerFront(turn)
        assert.ok(Math.abs(sw.rotation.z - (-turn * 0.38)) < 1e-6)
        for (const [i, wheel] of model.wheels.entries()) {
          assert.ok(Math.abs(wheel.parent.parent.rotation.y - (i < 2 ? -turn * 0.28 : 0)) < 1e-6)
        }
      }
    }
  })
}

function trackLimitFixture() {
  const group = new Group(), wheels = []
  for (const z of [-1.6, 1.6]) for (const x of [-0.8, 0.8]) {
    const wheel = new Group()
    group.add(wheel)
    wheel.position.set(x, 0.37, z)
    wheel.userData.tyreHalfWidth = 0.2
    wheels.push(wheel)
  }
  const limits = new TrackLimits()
  const car = { group, wheels }
  function check(offset, yaw = 0, id = 'suzuka', d = 0) {
    const course = circuits.find(c => c.id === id)
    const p = course.point(d, offset)
    return limits.crossed(course, course.near(p.x, p.z, d), p, course.yaw(d) + yaw, car)
  }
  return { check, limits, wheels }
}

test('track limits count once when the last tyre fully clears the paint on either side', () => {
  for (const side of [-1, 1]) {
    const { check, limits } = trackLimitFixture()
    assert.equal(check(side * 9.8), false)
    assert.equal(check(side * 10.42), false) // Inside edge of the tread touches the line.
    assert.equal(check(side * 10.421), true)
    for (let i = 0; i < 600; i++) assert.equal(check(side * 10.75), false)
    assert.equal(check(side * 10.41), false)
    assert.equal(check(side * 10.45), true)
    limits.reset()
    assert.equal(check(side * 10.45), true)
  }
})

test('three tyres out is legal even when the car is at an angle or steering', () => {
  const { check, wheels } = trackLimitFixture()
  for (const yaw of [-0.45, 0.45]) {
    assert.equal(check(10.85, yaw), false)
    assert.equal(check(11.1, yaw), true)
  }
  wheels[0].rotation.y = -0.28
  assert.equal(check(10.425), false)
  wheels[0].rotation.y = 0
  assert.equal(check(10.425), true)
})

test('track limits follow local painted edges through bends, crossings and wider Bay City', () => {
  const { check } = trackLimitFixture()
  assert.equal(check(-10.45, 0, 'monza', 660), false)
  assert.equal(check(10.40, 0, 'monza', 660), true)
  for (const d of [2340, 4711]) {
    assert.equal(check(10.38, 0, 'suzuka', d), false)
    assert.equal(check(10.46, 0, 'suzuka', d), true)
  }
  assert.equal(check(11.80, 0, 'bay'), false)
  assert.equal(check(11.84, 0, 'bay'), true)
})

test('radio measures crossing times and only forecasts a sustained gain by the same rival', () => {
  const engineer = new RaceEngineer()
  const reports = []
  for (let t = 0; t <= 8; t += 0.25) {
    const report = engineer.update(t, 50 * t, [
      { id: 'leader', d: 50 * t + 120 },
      { id: 'far', d: 50 * t - 220 },
      { id: 'close', d: 55 * t - 80 },
    ], 5000)
    if (report) reports.push(report)
  }
  assert.equal(reports.length, 1)
  const [report] = reports
  assert.equal(report.place, 2)
  assert.ok(Math.abs(report.behind - 0.9) < 1e-6)
  assert.equal(report.catchIn, 9)
  assert.match(engineerLine('zh', report), /第2名.*0.9秒.*9秒后/)
  assert.match(engineerLine('en', report), /P 2.*0.9 seconds.*9 seconds/)
  engineer.reset()
  assert.equal(engineer.update(0, 0, [], 5000), undefined)
})

test('team radio respects changing opponents, final position, stable gaps and lapped cars', () => {
  for (const scenario of ['steady', 'swap', 'last', 'lapped', 'alone']) {
    const engineer = new RaceEngineer()
    const calls = []
    for (let t = 0; t <= 20; t += 0.25) {
      const d = 40 * t
      const car = { id: scenario === 'swap' && t > 5 ? 'new' : 'first',
        d: scenario === 'last' ? d + 60 : scenario === 'lapped' ? d - 5500 :
          scenario === 'swap' ? d - 110 + 4 * t : d - 60 }
      const result = engineer.update(t, d, scenario === 'alone' ? [] : [car], 5000)
      if (result) calls.push(result)
    }
    if (scenario === 'alone') { assert.equal(calls.length, 0); continue }
    assert.equal(calls[0].catchIn, undefined)
    if (scenario === 'last') {
      assert.equal(calls[0].ahead, 1.5)
      assert.equal(calls[0].behind, undefined)
    }
    if (scenario === 'steady') {
      assert.equal(calls.length, 1)
      assert.equal(calls[0].behind, 1.5)
    }
    if (scenario === 'lapped') assert.equal(calls[0].behind, undefined)
  }
})

test('radio skips busy or muted updates and allows an urgent pit call', t => {
  const messages = []
  const synth = { speaking: false, speak(u) { messages.push(u.text); this.speaking = true },
    cancel() { this.speaking = false }, getVoices() { return [] } }
  globalThis.window = { speechSynthesis: synth }
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  globalThis.document = { hidden: false }
  t.after(() => {
    clearRadio()
    delete globalThis.window
    delete globalThis.SpeechSynthesisUtterance
    delete globalThis.document
  })
  assert.equal(radioSpeak('position', 'en', false, null, 0, 'Muted'), false)
  assert.equal(radioSpeak('position', 'en', true, null, 0, 'P 2.'), true)
  assert.equal(radioSpeak('drs', 'en', true, null), false)
  assert.equal(radioSpeak('pitSoft', 'en', true, null), true)
  assert.equal(messages.length, 2)
  clearRadio()
  assert.equal(synth.speaking, false)
  assert.equal(radioSpeak('hairpinL', 'en', true, null), false)
})

test('radio prefers natural voices by language and shortens urgent instructions', t => {
  const calls = []
  const voices = [
    { lang: 'zh-CN', name: 'Microsoft Kangkang' },
    { lang: 'en-US', name: 'David' },
    { lang: 'en-GB', name: 'Ryan Natural' },
    { lang: 'zh-CN', name: 'Yunxi Natural' },
  ]
  globalThis.window = { speechSynthesis: {
    speak(u) { calls.push(u) }, cancel() {}, getVoices: () => voices,
  } }
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  globalThis.document = { hidden: false }
  t.after(() => {
    clearRadio()
    delete globalThis.window
    delete globalThis.SpeechSynthesisUtterance
    delete globalThis.document
  })
  radioSpeak('position','zh',true,null,0,engineerLine('zh',{place:3,behind:1.7}))
  radioSpeak('pitSoft','zh',true,null)
  radioSpeak('pitCancel','en',true,null)
  assert.equal(calls[0].voice.name,'Yunxi Natural')
  assert.match(calls[0].text,/第3名.*1.7秒/)
  assert.ok(calls[1].rate > calls[0].rate)
  assert.equal(calls[2].voice.name,'Ryan Natural')
  voices.pop()
  radioSpeak('pitWet','zh',true,null)
  assert.equal(calls[3].voice.name,'Microsoft Kangkang')
  document.hidden = true
  assert.equal(radioSpeak('finish','zh',true,null),false)
})

const dt = 1 / 60

const formulaCfg = setup(
  fleet.find((m) => m.id === 6),
  0,
)
function formulaRun(speed, wet = 0, offset = 0, compound = 1) {
  const h = new Handling()
  const box = new Gearbox()
  box.reset(6, formulaCfg.boost)
  let car = { x: 0, z: -speed, angle: 0, along: speed }
  function step(input = {}) {
    const controls = { throttle: false, brake: false, handbrake: false, nitro: false, turn: 0, ...input }
    box.tick(dt, car.along, controls.throttle, controls.nitro, h.wheelspin)
    const road = offset === null ? null : { angle: car.angle, offset }
    car = h.step(dt, formulaCfg, car.angle, car, controls, road, box, wet, compound)
    return car
  }
  return { h, box, step }
}

test('Formula launch is traction limited and wheelspin raises revs without shifting early', () => {
  const dry = formulaRun(0),
    rain = formulaRun(0, 1),
    rainTyres = formulaRun(0, 1, 0, 1.2)
  let dryV, wetV, tyreV
  for (let i = 0; i < 60; i++) {
    dryV = dry.step({ throttle: true }).along
    wetV = rain.step({ throttle: true }).along
    tyreV = rainTyres.step({ throttle: true }).along
  }
  assert.ok(wetV < tyreV && tyreV < dryV)
  assert.ok(rain.h.wheelspin > dry.h.wheelspin && dry.h.wheelspin > 0)
  const clean = new Gearbox(),
    slip = new Gearbox()
  for (const box of [clean, slip]) box.reset(6, formulaCfg.boost)
  clean.tick(dt, 25, true, false, 0)
  slip.tick(dt, 25, true, false, 0.3)
  assert.ok(slip.rpm > clean.rpm && slip.gear === 1)
  rain.h.reset()
  assert.deepEqual(rain.h, new Handling())
})

test('Formula brakes taper with speed, share load with cornering and take priority over boost', () => {
  const bite = (speed, wet = 0) => {
    const motion = formulaRun(speed, wet).step({ brake: true, throttle: true, nitro: true })
    assert.equal(motion.boost, false)
    return (speed - motion.along) / dt
  }
  assert.ok(bite(80) > 2 * bite(20) && bite(80, 1) < bite(80))
  const straight = formulaRun(60),
    turn = formulaRun(60)
  let a, b
  for (let i = 0; i < 20; i++) {
    a = straight.step({ brake: true })
    b = turn.step({ brake: true, turn: 1 })
  }
  assert.ok(a.along < b.along)
  assert.ok(formulaRun(0).step({ brake: true }).along < 0)
})

test('Formula loads the tyres with speed and stays composed on either kerb', () => {
  function decay(speed) {
    const v = new Handling().step(
      dt,
      formulaCfg,
      0,
      { x: 3, z: -speed },
      { turn: 0, throttle: false, brake: false, nitro: false, handbrake: false },
      null,
    )
    return -Math.log(v.side / 3) / dt
  }
  const rise = decay(36) - decay(18)
  assert.ok(Math.abs((decay(72) - decay(36)) / rise - 4) < 1e-6)
  assert.equal(decay(85), decay(100)) // Aero load saturates before nitro top speed.
  for (const dir of [-1, 1]) {
    const kerb = formulaRun(62, 0, dir * 9.6)
    for (let i = 0; i < 30; i++) {
      const m = kerb.step({ turn: dir, throttle: true, handbrake: true })
      assert.ok(Math.abs(m.side) < 4 && m.slip < 3)
    }
    assert.ok(dir * kerb.h.yawRate > 0.45 && Math.abs(kerb.h.roll) < 0.05)
    for (let i = 0; i < 30; i++) kerb.step()
    assert.ok(Math.abs(kerb.h.yawRate) < 0.01 && kerb.h.slide < 0.01)
  }
})

test('Formula still banks handbrake drift chains for city events', () => {
  const city = formulaRun(35, 0.58, null)
  const chain = new DriftChain()
  for (let i = 0; i < 480; i++) {
    const m = city.step({ throttle: true, turn: i < 360 ? 1 : 0, handbrake: i < 360 })
    chain.update(dt, m.slip, false)
  }
  assert.ok(chain.total >= 3000 && chain.best >= 1500)
})

test('V6 firing order dominates, with brighter exhaust harmonics under load', () => {
  const harmonic = (wave, n) => Math.hypot(wave.real[n], wave.imag[n])
  const open = combustion(1),
    closed = combustion(0)
  assert.ok(harmonic(open, 6) > harmonic(open, 3))
  assert.ok(harmonic(open, 18) / harmonic(open, 6) > harmonic(closed, 18) / harmonic(closed, 6))
  assert.ok(open.real.every(Number.isFinite) && open.imag.every(Number.isFinite))
})

test('Formula transmission cuts on upshift, rejects over-revs and blips through each downshift', () => {
  const { box, run } = launch(6, 0, true)
  assert.equal(box.engine.cylinders, 6)
  run(150)
  const red = box.rpm
  assert.ok(red > 12000)
  box.shift(1)
  run(1)
  assert.ok(box.cut > 0 && box.rpm < red)
  run(6)
  assert.equal(box.cut, 0)
  box.shift(-1)
  run(1)
  assert.equal(box.gear, 2)
  box.shift(-1)
  box.tick(dt, 22, false, false)
  assert.equal(box.gear, 1)
  assert.ok(box.blip > 0)
  box.reset(1, 1)
  assert.equal(box.formula, false)
  assert.equal(box.blip, 0)
  assert.equal(box.rpm, engines[1].idle)
})
function launch(id, tune, manual = false) {
  const box = new Gearbox(),
    h = new Handling()
  const cfg = setup(
    fleet.find((m) => m.id === id),
    tune,
  )
  box.reset(id, cfg.boost)
  box.manual = manual
  let v = { x: 0, z: 0 }
  function run(frames, nitro = false) {
    for (let i = 0; i < frames; i++) {
      box.tick(dt, -v.z, true, nitro)
      v = h.step(
        dt,
        cfg,
        0,
        v,
        { throttle: true, brake: false, handbrake: false, turn: 0, nitro },
        null,
        box,
      )
      assert.ok(box.rpm >= box.engine.idle && box.rpm <= box.engine.red)
    }
    return -v.z
  }
  return { box, run }
}
test('all cars and presets reach eighth under nitro and retain the previous high-speed coast', () => {
  assert.equal(new Set(Object.values(engines).map((e) => e.tone.join())).size, fleet.length)
  for (const m of fleet)
    for (const i of tunes.keys()) {
      const { box, run } = launch(m.id, i)
      assert.ok(run(720) * 3.6 > 260)
      const top = run(200, true)
      assert.equal(box.gear, 8)
      assert.ok(Math.abs(top - box.limit) < 0.01)
      const after = run(60)
      assert.ok(after < top && after > top * 0.95)
    }
})
test('manual limiter, upshift torque cut, overrun, protected downshift and reverse', () => {
  const { box, run } = launch(2, 0, true)
  const first = run(240)
  assert.equal(box.gear, 1)
  assert.equal(first, box.ceiling)
  box.shift(1)
  run(1)
  assert.ok(box.cut > 0 && box.flash > 0 && box.torque < 1)
  assert.ok(run(120) > first)
  box.shift(-1)
  run(1)
  assert.equal(box.gear, 2)
  assert.ok(box.tick(dt, 30, false, false))
  box.shift(-1)
  box.tick(dt, 17, false, false)
  assert.equal(box.gear, 1)
  assert.ok(box.blip > 0)
  box.tick(dt, -4, false, false)
  assert.ok(box.reverse)
  box.reset(4, 1)
  assert.ok(box.manual && !box.reverse && !box.cut && !box.flash && !box.blip)
  assert.equal(box.rpm, engines[4].idle)
})
test('legacy key maps retain custom E/Q/L assignments without conflicts', () => {
  const { upshift, downshift, racingLine, ...map } = structuredClone(defaults)
  map.camera = ['KeyE', 'KeyQ']
  map.reset[0] = 'KeyL'
  const saved = readBindings(JSON.stringify(map))
  for (const [action, pair] of Object.entries(map)) assert.deepEqual(saved[action], pair)
  for (const action of ['upshift', 'downshift', 'racingLine'])
    assert.equal(owner(saved, saved[action][0]), action)
  assert.deepEqual(readBindings(JSON.stringify(saved)), saved)
})
test('racing lines stay on track, smoothly cross the lap seam and anticipate corners', () => {
  assert.deepEqual(
    [10, 46, 60].map((v) => cue(50, v)),
    [0, 1, 2],
  )
  const scene = new Scene(),
    line = racingLine(scene)
  for (const c of circuits) {
    const { path, step, at, speeds } = planLine(c)
    let last = c.near(path.at(-1).x, path.at(-1).z).offset
    for (const [i, p] of path.entries()) {
      const offset = c.near(p.x, p.z, i * step).offset
      assert.ok(Math.abs(offset) < 6.6 && Math.abs(offset - last) < step * 0.36, c.name + ' at ' + i)
      assert.ok(Math.abs(p.y - c.profile.height(i * step)) < 0.01)
      assert.ok(speeds[i] >= 16 && speeds[i] <= 112)
      assert.ok(speeds[i] ** 2 - speeds[at(i + 1)] ** 2 <= 55 * p.distanceTo(path[at(i + 1)]))
      last = offset
    }
    assert.ok(Math.min(...speeds) < 40 && Math.max(...speeds) > 65)
    line.show(c, -3, 68)
    line.show(c, c.length * 2, 55)
    const mesh = scene.children[0]
    assert.ok(mesh.visible && mesh.geometry.attributes.position.array.every(Number.isFinite))
    line.hide()
    assert.ok(!mesh.visible)
  }
})
test('tyre smoke, sparks and exhaust bursts are pooled, expire and clear on reset', (t) => {
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  }
  t.after(() => {
    delete globalThis.document
  })
  const s = new Scene(),
    fx = carEffects(s),
    car = new Group(),
    cam = new PerspectiveCamera()
  const anchors = { axle: 1.2, track: 0.8, pipe: 0.2, tail: 2.3, jetHeight: 0.4 }
  const [smoke, sparks, flame] = s.children
  for (let i = 0; i < 120; i++) fx.tick(dt, car, anchors, 8, 0.1)
  fx.impact(car.position, 8, 4)
  fx.render(cam)
  assert.ok(smoke.count > 0 && sparks.count > 0 && flame.visible)
  assert.equal(flame.children[0].position.z, anchors.tail)
  for (let i = 0; i < 90; i++) fx.tick(dt, car, anchors, 0, 0)
  fx.render(cam)
  assert.ok(!smoke.count && !sparks.count && !flame.visible)
  fx.impact(car.position, 12, 0)
  fx.clear()
  fx.render(cam)
  assert.equal(sparks.count, 0)
})
