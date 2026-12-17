import './style.css'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { point, near, yaw, clamp, length, Progress, tunes, modes } from './race.ts'
import { car, paints } from './car.ts'
import { buildWorld } from './world.ts'

const $ = (id: string) => document.getElementById(id)!
const show = (id: string, visible: boolean) => ($(id).hidden = !visible)
const text = (id: string, s: string) => {
  if ($(id).textContent !== s) $(id).textContent = s
}
const time = (s: number) => {
  const cs = Math.round(s * 100)
  return Math.floor(cs / 6000) + ':' + ((cs % 6000) / 100).toFixed(2).padStart(5, '0')
}
const get = (key: string) => {
  try {
    return Number(localStorage.getItem('nr.' + key)) || 0
  } catch {
    return 0
  }
}
const set = (key: string, value: number) => {
  try {
    localStorage.setItem('nr.' + key, String(value))
  } catch {
    /* private browsing */
  }
}
const keys = new Set<string>()
const key = (...codes: string[]) => codes.some((c) => keys.has(c))
let mode = 0,
  paint = clamp(get('paint') | 0, 0, paints.length - 1),
  tune = clamp(get('tune') | 0, 0, 2)
let state: 'menu' | 'drive' | 'paused' | 'over' = 'menu'
let audio: AudioContext | undefined,
  osc: OscillatorNode,
  gain: GainNode,
  sound = false
$('sound').onclick = () => {
  if (!audio) {
    audio = new AudioContext()
    osc = audio.createOscillator()
    gain = audio.createGain()
    osc.type = 'triangle'
    gain.gain.value = 0
    osc.connect(gain).connect(audio.destination)
    osc.start()
  }
  audio.resume()
  sound = !sound
  $('sound').setAttribute('aria-pressed', String(sound))
}
if (!document.fullscreenEnabled) show('full', false)
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()

async function init() {
  await R.init()
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  $('game').append(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.09, 850)
  const { sky, wallPositions, buildings, environment, openCity } = buildWorld(scene)
  const skies = ['Dusk', 'Rain', 'Day', 'Night', 'Auto']
  let weather = clamp(get('weather') | 0, 0, skies.length - 1)
  function weatherLabel() {
    text('weather', skies[weather].toUpperCase())
    $('weather').title = 'Change weather · Auto cycles between day and night'
  }
  $('weather').onclick = () => {
    weather = (weather + 1) % skies.length
    set('weather', weather)
    weatherLabel()
  }
  weatherLabel()
  const physics = new R.World({ x: 0, y: 0, z: 0 })
  const fixed = 1 / 60
  physics.timestep = fixed
  const barrier = physics.createRigidBody(R.RigidBodyDesc.fixed())
  for (const p of wallPositions)
    physics.createCollider(
      R.ColliderDesc.ball(1.17).setTranslation(p.x, 0, p.z).setRestitution(0.05),
      barrier,
    )
  const blocks = physics.createRigidBody(R.RigidBodyDesc.fixed())
  for (const { x, z, w, d } of buildings)
    physics.createCollider(R.ColliderDesc.cuboid(w / 2, 2, d / 2).setTranslation(x, 0, z), blocks)
  blocks.setEnabled(false)
  const body = physics.createRigidBody(R.RigidBodyDesc.dynamic().lockRotations().setCcdEnabled(true))
  body.setEnabledTranslations(true, false, true, true)
  physics.createCollider(R.ColliderDesc.ball(1.16).setFriction(0.03), body)
  const hero = car(paints[paint])
  scene.add(hero.group)
  const bots = Array.from({ length: 6 }, (_, i) => {
    const model = car(i < 4 ? paints[(i + 1) % 5] : '#dae5fa', i >= 4)
    scene.add(model.group)
    model.group.visible = false
    const b = physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    physics.createCollider(R.ColliderDesc.ball(1.38).setFriction(0.01), b)
    b.setEnabled(false)
    return { model, b, d: 0, side: 0, pace: 0, finish: 0 }
  })
  const map = $('map') as HTMLCanvasElement,
    ctx = map.getContext('2d')!
  const track = new Path2D()
  const xy = (p: { x: number; z: number }) => [50 + p.x * 0.45, 157 + p.z * 0.45] as const
  for (let i = 0; i <= 270; i++) track.lineTo(...xy(point((i * length) / 270)))
  function minimap() {
    ctx.clearRect(0, 0, 360, 300)
    const pos = hero.group.position
    if (mode === 1) {
      ctx.fillStyle = '#080821b8'
      ctx.fillRect(0, 0, 360, 300)
      ctx.fillStyle = '#8e8ac8'
      for (const { x, z, w, d } of buildings) {
        if (Math.abs(x - pos.x) < 120 + w / 2 && Math.abs(z - pos.z) < 100 + d / 2)
          ctx.fillRect(
            180 + (x - pos.x - w / 2) * 1.5,
            150 + (z - pos.z - d / 2) * 1.5,
            w * 1.5,
            d * 1.5,
          )
      }
    } else {
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#0b0b27'
      ctx.lineWidth = 20
      ctx.stroke(track)
      ctx.strokeStyle = '#b7b6f9'
      ctx.lineWidth = 7
      ctx.stroke(track)
      ctx.fillStyle = '#fff'
      ctx.fillRect(36, 154, 28, 6)
      for (const bot of bots)
        if (bot.model.group.visible) {
          ctx.beginPath()
          ctx.arc(...xy(bot.model.group.position), 9, 0, Math.PI * 2)
          ctx.fillStyle = mode === 2 ? '#ff3079' : '#ffbd43'
          ctx.fill()
        }
    }
    ctx.save()
    if (mode === 1) ctx.translate(180, 150)
    else ctx.translate(...xy(pos))
    ctx.rotate(angle)
    ctx.fillStyle = '#4bfffc'
    ctx.strokeStyle = '#110921'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(0, -19)
    ctx.lineTo(13, 13)
    ctx.lineTo(0, 7)
    ctx.lineTo(-13, 13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  const progress = new Progress()
  let angle = 0,
    steer = 0,
    speed = 0,
    fuel = 100,
    drift = false,
    boost = false,
    view = 0
  let elapsed = 0,
    clock = -3,
    caught = 0,
    penalty = 0,
    camAngle = 0,
    penaltyWait = 0,
    miles = 0,
    warning = ''
  let menuTime = 0,
    accumulator = 0
  const recordKey = () => (mode === 0 ? 'circuit' : mode === 1 ? 'cruise' : 'chase')
  function menu() {
    openCity(false)
    state = 'menu'
    keys.clear()
    document.body.classList.remove('play')
    show('overlay', false)
    show('hud', false)
    show('menu', true)
    show('garage', true)
    show('help', true)
    show('pause', false)
    for (const bot of bots) {
      bot.model.group.visible = false
      bot.b.setEnabled(false)
    }
    hero.group.position.set(0, 0, 0)
    hero.group.rotation.set(0, 0, 0)
    for (const e of hero.exhaust) e.visible = false
    hero.red.color.setHex(0xff1c56)
    text('mode', modes[mode])
    text('sub', ['2 LAPS · 4 RIVALS', 'CITY STREETS · NO TIMER', '2 PATROLS · SURVIVE 60s'][mode])
    const best = get(recordKey())
    text('record', best ? 'BEST  /  ' + (mode === 1 ? best + ' KM/H' : time(best)) : '')
    document.querySelectorAll('#ticks i').forEach((e, i) => e.classList.toggle('lit', mode === i))
    text('start', 'DRIVE  →')
    ;($('start') as HTMLButtonElement).disabled = false
    text('tune', tunes[tune].name.toUpperCase())
    $('tune').title = 'Switch handling: Street, Drift, Turbo'
    camera.fov = 46
    camera.updateProjectionMatrix()
  }
  paints.forEach((color, i) => {
    const btn = document.createElement('button')
    btn.style.setProperty('--paint', color)
    btn.setAttribute('aria-label', ['Crimson', 'Ice', 'Sunset', 'Violet', 'Pearl'][i])
    btn.setAttribute('aria-pressed', String(i === paint))
    btn.onclick = () => {
      hero.paint.color.set(color)
      paint = i
      set('paint', paint)
      for (const el of $('paints').children) el.setAttribute('aria-pressed', String(btn === el))
    }
    $('paints').append(btn)
  })
  $('tune').onclick = () => {
    tune = (tune + 1) % 3
    set('tune', tune)
    menu()
  }
  $('prev').onclick = () => {
    mode = (mode + 2) % 3
    menu()
  }
  $('next').onclick = () => {
    mode = (mode + 1) % 3
    menu()
  }
  function place(d: number) {
    const p = point(d)
    angle = camAngle = yaw(d)
    speed = steer = 0
    body.setTranslation(p, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    hero.group.position.copy(p)
    hero.group.rotation.set(0, -angle, 0)
  }
  function reset() {
    if (clock < 0 || state !== 'drive') return
    if (mode === 0) penalty += 3
    if (mode === 2) caught = Math.min(5, caught + 1)
    progress.reset()
    place(progress.distance)
  }
  function start() {
    openCity(mode === 1)
    blocks.setEnabled(mode === 1)
    barrier.setEnabled(mode !== 1)
    accumulator = 0
    state = 'drive'
    keys.clear()
    document.body.classList.add('play')
    for (const id of ['overlay', 'menu', 'garage', 'help']) show(id, false)
    show('hud', true)
    show('pause', true)
    progress.distance = progress.high = elapsed = caught = penalty = penaltyWait = miles = 0
    fuel = 100
    clock = mode === 1 ? 0 : -3
    boost = drift = false
    warning = ''
    place(0)
    bots.forEach(({ model, b }, i) => {
      const bot = bots[i]
      model.group.visible = mode === 0 ? i < 4 : mode === 2 && i >= 4
      b.setEnabled(model.group.visible)
      bot.d = i < 4 ? 9 + Math.floor(i / 2) * 10 : -22 - (i - 4) * 11
      bot.side = i % 2 ? -3.8 : 3.8
      bot.pace = bot.finish = 0
      const p = point(bot.d, bot.side)
      model.group.position.copy(p)
      model.group.rotation.y = -yaw(bot.d)
      b.setTranslation(p, true)
      b.setNextKinematicTranslation(p)
    })
    camera.fov = 63
    camera.updateProjectionMatrix()
    drawHUD()
  }
  function dialog(title: string, msg: string, end = false) {
    if (mode === 1) set('cruise', cruiseBest)
    state = end ? 'over' : 'paused'
    keys.clear()
    show('overlay', true)
    text('title', title)
    text('detail', msg)
    text('again', end ? 'RACE AGAIN' : 'RESUME')
    text('tag', modes[mode].toUpperCase())
    show('reset', !end)
    $('again').focus({ preventScroll: true })
  }
  function pause() {
    if (state === 'drive')
      dialog(
        'PAUSED',
        'WASD / arrows to drive · Space to drift\nShift for nitro · C for camera · R to reset',
      )
  }
  function resume() {
    if (state === 'paused') {
      state = 'drive'
      show('overlay', false)
      keys.clear()
    }
  }
  $('start').onclick = start
  $('home').onclick = menu
  $('pause').onclick = pause
  $('reset').onclick = start
  $('again').onclick = () => (state === 'over' ? start() : resume())
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !e.repeat) {
      if (state === 'paused') resume()
      else pause()
      return
    }
    if (state !== 'drive') return
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    keys.add(e.code)
    if (!e.repeat && e.code === 'KeyC') view = (view + 1) % 3
    if (!e.repeat && e.code === 'KeyR') reset()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-code]')) {
    const code = btn.dataset.code!
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId)
      keys.add(code)
      btn.classList.add('pressed')
    }
    btn.onlostpointercapture = () => {
      keys.delete(code)
      btn.classList.remove('pressed')
    }
    btn.oncontextmenu = (e) => e.preventDefault()
  }
  function tickBot(i: number) {
    const bot = bots[i]
    if (!bot.model.group.visible) return
    const police = i >= 4
    const bend = Math.abs(Math.sin(yaw(bot.d + 44) - yaw(bot.d)))
    const gap = progress.distance - bot.d
    const desired = police ? clamp(speed * 0.82 + gap * 0.64 + 1, -26, 64) : 41 + i * 2.1 - bend * 18
    bot.pace += clamp(desired - bot.pace, -(police ? 28 : 17) * fixed, (police ? 24 : 11) * fixed)
    if (!police) {
      bots.slice(0, 4).forEach((other) => {
        if (other.d > bot.d && other.d < bot.d + 6 && Math.abs(other.side - bot.side) < 3)
          bot.pace = Math.min(other.pace, bot.pace)
      })
    }
    bot.d += bot.pace * fixed
    if (bot.d >= length * 2 && !bot.finish) bot.finish = elapsed
    const side = police
      ? clamp(near(hero.group.position.x, hero.group.position.z).offset + (i === 4 ? -2.1 : 2.1), -9, 9)
      : Math.sin(bot.d * 0.015) * 1.4 + (i % 2 ? -3.8 : 3.8)
    bot.side += (side - bot.side) * fixed * 3
    const p = point(bot.d, bot.side)
    bot.b.setNextKinematicTranslation(p)
    bot.model.group.position.copy(p)
    bot.model.group.rotation.y = -yaw(bot.d)
    for (const wheel of bot.model.wheels) wheel.rotation.x -= (bot.pace * fixed) / 0.37
    if (police) {
      bot.model.red.color.setHex(Math.sin(elapsed * 14) > 0 ? 0xff1240 : 0x65001e)
      bot.model.cyan.color.setHex(Math.sin(elapsed * 14) < 0 ? 0x44ffff : 0x0b2299)
    }
  }
  const rank = () =>
    1 +
    bots
      .slice(0, 4)
      .filter((b) =>
        progress.finished ? b.finish > 0 && b.finish <= elapsed + penalty : b.d > progress.distance,
      ).length
  function step() {
    clock += fixed
    if (clock < 0) return
    elapsed += fixed
    penaltyWait -= fixed
    const cfg = tunes[tune],
      p = body.translation(),
      road = near(p.x, p.z)
    const throttle = key('KeyW', 'ArrowUp'),
      brake = key('KeyS', 'ArrowDown')
    const input = Number(key('KeyD', 'ArrowRight')) - Number(key('KeyA', 'ArrowLeft'))
    steer += (input - steer) * fixed * 8
    const v = body.linvel()
    const forward = v.x * Math.sin(angle) - v.z * Math.cos(angle)
    drift = key('Space') && forward > 8
    boost = key('ShiftLeft', 'ShiftRight') && fuel > 0.6 && forward > 3
    const assist = Math.sin(road.angle - angle)
    angle +=
      fixed *
      clamp(Math.abs(forward) * 0.26, 0, 1) *
      (((forward < 0 ? -1 : 1) * steer * cfg.turn * (drift ? 1.95 : 1.48)) /
        (1 + Math.abs(forward) * 0.011) +
        (mode !== 1 && forward > 0 && !drift && Math.cos(road.angle - angle) > 0.55 ? 0.86 * assist : 0))
    const sx = Math.sin(angle),
      cz = Math.cos(angle)
    let along = v.x * sx - v.z * cz,
      side = v.x * cz + v.z * sx
    const accel = throttle ? (along < 0 ? 29 : 15 * cfg.acc) : brake ? (along > 0 ? -28 : -9) : 0
    along += (accel + (boost ? 23 : 0) - 0.0039 * along * Math.abs(along)) * fixed
    if (!throttle && !brake && !boost) along *= 0.993
    if (drift) along *= 0.996
    along = clamp(along, -12, (boost ? 81 : 61) * cfg.boost)
    side *= Math.exp(-(drift ? 2.5 : cfg.grip) * fixed)
    fuel = clamp(fuel + fixed * (boost ? -28 : drift && Math.abs(side) > 3 ? 22 : 3), 0, 100)
    body.setLinvel({ x: along * sx + side * cz, y: 0, z: -along * cz + side * sx }, true)
    bots.forEach((_, i) => tickBot(i))
    physics.step()
    const q = body.translation(),
      n = near(q.x, q.z)
    if ((mode !== 1 && Math.abs(n.offset) > 12) || !Number.isFinite(q.x + q.z)) {
      reset()
      return
    }
    if (mode !== 1) progress.update(n.d)
    speed = Math.hypot(body.linvel().x, body.linvel().z)
    miles += speed * fixed
    hero.group.position.set(q.x, 0, q.z)
    hero.group.rotation.set(0, -angle, steer * 0.024)
    hero.red.color.setHex(brake ? 0xff8787 : 0xff144a)
    for (const e of hero.exhaust) e.visible = boost
    for (const wheel of hero.wheels) wheel.rotation.x -= (along * fixed) / 0.37
    warning =
      mode !== 1 && Math.cos(n.angle - angle) < -0.4
        ? 'WRONG WAY'
        : drift && Math.abs(side) > 3
          ? 'DRIFT + NITRO'
          : boost
            ? 'NITRO'
            : ''
    if (mode !== 1 && Math.abs(n.offset) > 9.85 && penaltyWait < 0) {
      angle += Math.sin(n.angle - angle) * 0.32
      penaltyWait = 0.3
    }
    if (mode === 0 && progress.finished) {
      // Resolve the reset time penalty against opponents yet to cross.
      for (const b of bots.slice(0, 4))
        if (!b.finish && penalty > 0) b.finish = elapsed + (length * 2 - b.d) / Math.max(1, b.pace)
      const total = elapsed + penalty,
        record = get(recordKey())
      if (!record || total < record) set(recordKey(), total)
      dialog(
        '#' + rank() + ' / 5',
        time(total) +
          (penalty ? '  ·  +' + penalty + 's included' : '') +
          (!record || total < record ? '\nNew best time' : ''),
        true,
      )
    }
    if (mode === 1 && Math.round(speed * 3.6) > cruiseBest) {
      cruiseBest = Math.round(speed * 3.6)
    }
    if (mode === 2) {
      const closest = Math.min(
        ...bots.slice(4).map((b) => b.model.group.position.distanceTo(hero.group.position)),
      )
      caught = clamp(caught + (closest < 14 ? fixed : -fixed * 0.55), 0, 5)
      if (closest < 24) warning = 'PATROL  ' + Math.ceil(closest) + ' m'
      if (elapsed >= 60 || caught >= 5) {
        const survived = Math.min(elapsed, 60)
        if (survived > get('chase')) set('chase', survived)
        dialog(caught >= 5 ? 'BUSTED' : 'ESCAPED', time(survived) + ' survived', true)
      }
    }
  }
  let cruiseBest = get('cruise')
  addEventListener('pagehide', () => {
    if (mode === 1) set('cruise', cruiseBest)
  })

  const digits = document.querySelector('#speed b')!,
    meter = document.querySelector<HTMLElement>('#speed u')!
  function drawHUD() {
    text(
      'stats',
      mode === 0
        ? 'POS  ' + rank() + ' / 5    LAP  ' + progress.lap + ' / 2\n' + time(elapsed + penalty)
        : mode === 1
          ? 'FREE DRIVE\n' + (miles / 1000).toFixed(2) + ' KM'
          : 'EVADE  ' +
            Math.max(0, Math.ceil(60 - elapsed)) +
            's\nBUST  ' +
            Math.round(caught * 20) +
            '%',
    )
    text('notice', clock < 0 ? String(Math.ceil(-clock)) : clock < 0.8 && mode !== 1 ? 'GO!' : '')
    text('bonus', warning)
    digits.textContent = String(Math.round(speed * 3.6))
    meter.style.transform = 'scaleX(' + fuel / 100 + ')'
    minimap()
  }
  const aim = new T.Vector3()
  let scale = 1,
    frameTime = 0.016,
    frames = 0
  function adapt(dt: number) {
    frameTime = 0.92 * frameTime + 0.08 * dt
    if (++frames < 30) return
    frames = 0
    const next = clamp(scale + (frameTime > 0.033 ? -0.15 : frameTime < 0.019 ? 0.075 : 0), 0.58, 1)
    if (next !== scale) {
      scale = next
      resize()
    }
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      scale * Math.min(devicePixelRatio, 1.5, Math.sqrt(2200000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  addEventListener('resize', resize)
  resize()
  function follow(dt: number) {
    if (state === 'menu') {
      menuTime += dt * 0.18
      const narrow = camera.aspect < 1.12
      const t = (narrow ? 0.52 : 0.81) + 0.09 * Math.sin(menuTime)
      const dist = narrow ? 7.6 / camera.aspect : Math.max(7.4, 12.5 / camera.aspect)
      camera.position.set(
        -Math.sin(t) * dist,
        narrow ? 2.5 : 1.98 + Math.sin(menuTime * 0.75) * 0.19,
        Math.cos(t) * dist,
      )
      camera.lookAt(0, 0.78, 0)
      camera.rotateY(narrow ? 0 : Math.atan(0.14 * camera.aspect))
      if (narrow) camera.rotateX(0.185)
    } else {
      camAngle +=
        Math.atan2(Math.sin(angle - camAngle), Math.cos(angle - camAngle)) * (1 - Math.exp(-dt * 6))
      const back = [7.8, 10.4, 1.4][view],
        up = [3.45, 5.9, 1.72][view]
      const a = view === 2 ? angle : camAngle
      camera.position
        .copy(hero.group.position)
        .add(new T.Vector3(-Math.sin(a) * back, up, Math.cos(a) * back))
      aim
        .copy(hero.group.position)
        .add(new T.Vector3(Math.sin(a) * 8, view === 2 ? 1.05 : 0.68, -Math.cos(a) * 8))
      if (mode === 1 && view !== 2) {
        const origin = hero.group.position
        const ray = new R.Ray(origin, { x: -Math.sin(a), y: 0, z: Math.cos(a) })
        const hit = physics.castRay(ray, back, true, R.QueryFilterFlags.ONLY_FIXED)
        if (hit) {
          const offset = Math.max(0.1, hit.timeOfImpact - 0.4)
          camera.position.set(origin.x - offset * Math.sin(a), up, origin.z + offset * Math.cos(a))
          aim.lerp(origin, 0.8)
        }
      }
      camera.lookAt(aim)
      camera.fov += ((boost ? 79 : 61 + speed * 0.11) - camera.fov) * (1 - Math.exp(-dt * 5))
      camera.updateProjectionMatrix()
    }
    sky.position.copy(camera.position)
    environment(weather, state === 'menu' ? menuTime * 5 : elapsed, hero.group.position)
  }
  let last = performance.now()
  function loop(now: number) {
    const dt = clamp((now - last) / 1000, 0, 1)
    last = now
    if (state === 'drive' || state === 'menu') adapt(dt)
    if (state === 'drive') {
      accumulator += dt
      while (accumulator >= fixed && state === 'drive') {
        step()
        accumulator -= fixed
      }
      drawHUD()
    }
    if (audio) {
      gain.gain.setTargetAtTime(sound && state === 'drive' ? 0.055 : 0, audio.currentTime, 0.04)
      osc.frequency.setTargetAtTime(39 + speed * 1.6 + (speed % 17) * 3, audio.currentTime, 0.06)
    }
    if (state === 'drive' || state === 'menu') {
      follow(dt)
      renderer.render(scene, camera)
    }
    requestAnimationFrame(loop)
  }
  menu()
  requestAnimationFrame(loop)
}
init().catch((err) => {
  console.error(err)
  show('error', true)
})
