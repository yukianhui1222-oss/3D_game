import './style.css'
import { frameSplitHud, openingComposite, openingTitle, shotBlendSeconds } from './opening-composite.ts'
import { mountOpeningTitle, teamMarks } from './opening-title.ts'
import { beatSeconds, detailCamera, openingPlan, openingShot } from './opening-plan.ts'
import { openingPulse, openingRev, packSound } from './opening-audio.ts'
import { burnoutDur, gridD, gridLane, launchCamera, launchPose } from './opening-launch.ts'
import { mountPreloadArt } from './preload-art.ts'
import './tour.css'
import './paddock.css'
import './f1-ui.css'
import * as THREE from 'three'
import {
  events,
  durationFor,
  goals,
  modeFor,
  runStats,
  settle,
  stars,
  formats,
  paceFor,
  utcDay,
  performanceKit,
  stockLook,
  type Round,
} from './career.ts'
import { mergeCareer, ProfileSync } from './career-save.ts'
import { cr, loadCareer, tour } from './tour.ts'
import {
  rankedTiers,
  loadRankedTier,
  saveRankedTier,
  isPromoReady,
  checkPromoPass,
  tierLaps,
} from './ranked.ts'
import { styling } from './styling.ts'
import { circuitKey, projectedFinish, circuitResult, CooldownLap, views } from './finish.ts'
import { celebration } from './celebration.ts'
import { duration, filmCamera, grid, lenses, type Film } from './cinematics.ts'
import { skies, Weather, brakingFactor, gripFactor } from './weather.ts'
import { Gearbox } from './gearbox.ts'
import { powerSound } from './engine.ts'
import { playMusic, soundtrack } from './music.ts'
import MusicWorker from './music-worker.ts?worker&inline'
import { racingLine } from './line.ts'
import { carEffects } from './particles.ts'
import { DriverPad } from './gamepad.ts'
import { Graphics } from './quality.ts'
import type { Action } from './bindings.ts'
import { controls } from './controls.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import R from '@dimforge/rapier3d-compat'
import { circuits, clamp, Progress, tunes, modes } from './race.ts'
import { BrakeAssist } from './driving-assist.ts'
import { Handling } from './handling.ts'
import { TrackLimits } from './track-limits.ts'
import { computeBotTactics, f1Pace, testF1Collision, type TrafficSnap } from './collision.ts'
import { PitDriver, guidePit, guiding } from './pit-drive.ts'
import { teamIndex, insideRoad, station } from './pit-rules.ts'
import { surroundings, tyreWarning, tyreCritical, type Tyre, type Traffic } from './pit.ts'
import { createCrews } from './pit-crew.ts'
import { createPitAudio } from './pit-audio.ts'
import { pitHUD } from './pit-hud.ts'
import { waterAt } from './surface.ts'
import {tyreCode,tyreName} from './tyres.ts'
import {Stewards,PassingOrder,flags,calls,type Flag} from './stewards.ts'
import {advice,report,outlook,pitCall,prepare,requests} from './strategy.ts'
import {setupTyres} from './pit-hud.ts'
import { raceControl } from './raceControl.ts'
import { loadGT3, reflections } from './porsche.ts'
import {
  cloneF1,
  loadW17,
  loadRB22,
  loadMCL40,
  loadSF26,
  loadR26,
  loadAMR26,
  loadMAC26,
  loadVF26,
  loadFW48,
  loadA526,
  loadVCARB01,
  type LoadedF1,
} from './mercedes.ts'
import { applyLang, loadLang, saveLang, t as tr, type Lang } from './i18n.ts'
import { getVolume, setAudioMuted, setVolume } from './audio-bus.ts'
import { clearRadio, radioSpeak } from './radio.ts'
import { RaceEngineer, engineerLine } from './engineer.ts'
import { fleet, isFormulaId, savedPaint } from './garage.ts'
import { supercar } from './supercars.ts'
import { formula } from './formula.ts'
import { car, glow, paints } from './car.ts'
import { drawAtlas } from './atlas.ts'
import { Relay, DriftChain, crosses, extension, route } from './challenges.ts'
import { makeGates, makeTrails, chime } from './effects.ts'
import { buildWorld } from './world.ts'
import { createNet, type RoomPlayer, type RoomState } from './net.ts'
import {
  fetchTrackTop10,
  getSessionUser,
  loadCloudProfile,
  onAuthChange,
  saveCloudProfile,
  signIn,
  signOut,
  signUp,
  submitTrackLapRecord,
  type CloudProfile,
} from './profile.ts'
import { loadChampionship, mergeChampionship, recordChampionshipRound, saveChampionship } from './championship.ts'
import type { User } from '@supabase/supabase-js'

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
    const value = Number(localStorage.getItem('nr.' + key))
    return Number.isFinite(value) ? value : 0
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
const keys = controls()
const pad = new DriverPad()
const graphics = new Graphics(get('graphics'))
const key = (action: Action) => keys.down(action) || pad.down(action)
let mode = 0,
  paint = clamp(get('paint') | 0, 0, paints.length - 1),
  tune = clamp(get('tune') | 0, 0, 2)
let state: 'menu' | 'drive' | 'paused' | 'over' | 'finished' | Film = 'menu'
let audio: AudioContext | undefined,
  motor: ReturnType<typeof powerSound> | undefined,
  music: ReturnType<typeof playMusic> | undefined,
  sound = get('muted') !== 1
let menuBgmState: 'menu' | 'race' = 'menu'
const menuTracks = ['./menu-bgm.mp3', './menu-bgm-2.mp3']
let menuTrackIdx = Math.random() < 0.5 ? 0 : 1
const menuBgm = new Audio(menuTracks[menuTrackIdx])
menuBgm.loop = false
menuBgm.volume = 0.45 * getVolume()
menuBgm.preload = 'auto'
let menuBgmAvailable = true
let menuBgmArmed = false
menuBgm.onended = () => {
  menuTrackIdx = (menuTrackIdx + 1) % menuTracks.length
  menuBgm.src = menuTracks[menuTrackIdx]
  menuBgm.currentTime = 0
  syncMenuBgm()
}
menuBgm.onerror = () => {
  if (menuTrackIdx !== 0) {
    menuTrackIdx = 0
    menuBgm.src = menuTracks[0]
    menuBgm.loop = true
    syncMenuBgm()
    return
  }
  menuBgmAvailable = false
}

function syncMenuBgm() {
  const shouldPlay =
    menuBgmArmed &&
    menuBgmAvailable &&
    sound &&
    !document.hidden &&
    menuBgmState === 'menu' &&
    state === 'menu'
  if (shouldPlay) {
    if (menuBgm.paused) void menuBgm.play().catch(() => {})
  } else {
    if (!menuBgm.paused) menuBgm.pause()
    if (state === 'opening') menuBgm.currentTime = 0
  }
}

function prepareMusic(ctx: AudioContext) {
  try {
    const worker = new MusicWorker()
    worker.onmessage = (event: MessageEvent<Float32Array>) => {
      worker.terminate()
      music = playMusic(ctx, event.data)
    }
    worker.onerror = () => {
      worker.terminate()
      music = playMusic(ctx, soundtrack())
    }
  } catch {
    music = playMusic(ctx, soundtrack())
  }
}

const pitAudio = createPitAudio()
function syncAudio() {
  $('sound').setAttribute('aria-pressed', String(sound))
  setAudioMuted(!sound)
  menuBgm.volume = sound ? 0.45 * getVolume() : 0
  syncMenuBgm()
  if (!sound || document.hidden) {
    clearRadio()
    motor?.mute()
    pitAudio.silence()
    if (audio) void audio.suspend().catch(() => {})
    return
  }
  try {
    if (!audio) {
      audio = new AudioContext()
      motor = powerSound(audio)
      prepareMusic(audio)
      audio.onstatechange = () => {
        if (audio?.state === 'running' && (!sound || document.hidden)) void audio.suspend()
      }
    }
    void audio.resume().catch(() => {})
  } catch (error) {
    console.warn('Game audio unavailable', error)
    sound = false
    $('sound').setAttribute('aria-pressed', 'false')
  }
}
// Some browsers allow playback only after a trusted gesture. Retry from
// the gesture itself, without changing the player's mute preference.
function unlockAudio(event: Event) {
  if (
    sound &&
    !document.hidden &&
    !$('sound').contains(event.target as Node)
  ) {
    if (audio?.state !== 'running') syncAudio()
    else syncMenuBgm()
  }
}
for (const event of ['pointerdown', 'pointerup', 'keydown']) {
  document.addEventListener(event, unlockAudio, { capture: true })
}
$('sound').onclick = () => {
  sound = !sound
  set('muted', Number(!sound))
  syncAudio()
}
const volumeSlider = $('volumeSlider') as HTMLInputElement
const syncVolumeUi = () => {
  const pct = Math.round(getVolume() * 100)
  volumeSlider.value = String(pct)
  text('volumePct', pct + '%')
}
syncVolumeUi()
volumeSlider.oninput = () => {
  const next = Number(volumeSlider.value) / 100
  setVolume(next)
  if (next > 0 && !sound) {
    sound = true
    set('muted', 0)
  } else if (next === 0 && sound) {
    sound = false
    set('muted', 1)
  }
  syncVolumeUi()
  syncAudio()
}
document.addEventListener('visibilitychange', syncAudio)
syncAudio()
if (!document.fullscreenEnabled) show('full', false)
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()

async function init() {
  const filmsEnabled = get('skipFilms') !== 1
  const releaseArt = filmsEnabled ? mountPreloadArt($('filmPreload')) : undefined
  if (filmsEnabled) {
    // Display the same curtain while physics and the first car are loading.
    show('skipFilm', false)
    show('filmPercent', false)
    $('filmProgress').style.transform = 'scaleX(0)'
    $('filmFade').style.opacity = '1'
    for (const id of ['filmLogo', 'filmCaption', 'filmBroadcast']) $(id).style.opacity = '0'
    show('film', true)
    $('filmPreload').classList.add('on')
    text('fpStatus', loadLang() === 'zh' ? '正在准备 2026 车阵…' : 'PREPARING 2026 GRID…')
  }
  await R.init()
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  $('game').append(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.09, 850)
  const monzaIdx = Math.max(0, circuits.findIndex((c) => c.id === 'monza'))
  const savedTrack = get('gpTrack') - 1
  let choice = Number.isInteger(savedTrack) && circuits[savedTrack] ? savedTrack : monzaIdx
  let course = circuits[choice]
  let world = buildWorld(scene, course)
  const crews = createCrews(scene)
  let pitView = 0
  let oldCompound = raceControl.pits.compound
  function showCrews() {
    const p = raceControl.pits
    if (mode!==0 || state!=='drive') return
    const approaching=p.active && p.requested && p.needsBox && p.gap>0 && p.gap<33 && p.warning!=='BOX OCCUPIED'
    if (p.requested) oldCompound=p.compound
    if (p.locked && p.requested) crews.show(hero,p)
    else if (approaching || (p.active && p.serviceTime>0 && p.stopped>0 && p.gap> -10)) {
      // Keep waiting personnel anchored to the garage marks, not the moving vehicle.
      const position=course.point(p.box,p.layout.bay*p.layout.side)
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(
        Math.atan(course.laneGrade(p.box,p.layout.bay*p.layout.side)),-course.yaw(p.box),0,'YXZ'))
      crews.show(hero,p,{position,rotation,gap:p.gap,oldCompound})
    }
    const near=(group:T.Group)=>group.position.distanceToSquared(hero.group.position)<65*65
    const field=onlineRace ? net.grid : pitDrivers
    field.forEach((entry,i)=>{
      const run='run' in entry ? entry.run : entry
      const car=pitCars[i]?.model
      if (car && run.stage==='PIT_SERVICE' && near(car.group)) crews.show(car,run)
    })
    if(onlineRace) for(const [id,run] of net.traffic){
      const car=remoteModels.get(id)?.model
      if(car && run.stage==='PIT_SERVICE' && near(car.group)) crews.show(car,run)
    }
  }
  const progress = new Progress(course)
  const gates = makeGates(scene),
    trails = makeTrails(scene)
  const box = new Gearbox()
  const line = racingLine(scene),
    fx = carEffects(scene)
  let useLine = get('hideLine') !== 1
  let films = filmsEnabled
  document.body.classList.toggle('cinematics', films)
  function options(manual: boolean, enabled: boolean) {
    box.manual = manual
    useLine = enabled
    document.body.classList.toggle('manual', manual)
    document.body.classList.toggle('racingLine', enabled)
    const manualEl = $('manual') as HTMLInputElement | null
    if (manualEl) manualEl.checked = manual
    text('gearMode', manual ? 'MAN' : 'AUTO')
    show('paddles', manual)
  }
  options(get('manual') === 1, useLine)
  document.addEventListener('driveOptions', (e) => {
    const { manual, line, films: enabled } = (e as CustomEvent).detail
    films = enabled
    document.body.classList.toggle('cinematics', films)
    set('skipFilms', Number(!films))
    options(manual, line)
    set('manual', Number(manual))
    set('hideLine', Number(!line))
  })
  $('transmission').onclick = () => {
    options(!box.manual, useLine)
    set('manual', Number(box.manual))
  }
  $('f1DashTag').onclick = () => {
    options(!box.manual, useLine)
    set('manual', Number(box.manual))
  }
  function shift(direction: 1 | -1) {
    if (state === 'drive' && clock >= 0) box.shift(direction)
  }
  $('gearUp').onclick = () => shift(1)
  $('gearDown').onclick = () => shift(-1)
  const inCity = () => mode === 1 || mode === 3
  let relay = new Relay(),
    chain = new DriftChain(),
    feedback = '',
    feedbackUntil = 0,
    impactUntil = 0,
    peak = 0
  const trapBests = route.map((_, i) => get('trap.' + i))
  function message(label: string, notes: number[] = []) {
    feedback = label
    feedbackUntil = elapsed + 1.5
    if (audio && sound) chime(audio, notes)
  }
  let lang: Lang = loadLang()
  let weather = clamp(get('weather') | 0, 0, skies.length - 1)
  const sky = new Weather()
  const forecast = $('forecast') as HTMLDialogElement
  const icons = ['◒', '☂', '☀', '☾', '◑', '☔︎', '☁', 'ϟ', '≋', '↻']
  const tones = [
    '#ffab88',
    '#b29aff',
    '#ffda67',
    '#c6ceff',
    '#ffbe95',
    '#7cdfff',
    '#679dff',
    '#e3b3ff',
    '#c9dfe6',
    '#53ffef',
  ]
  const choices = skies.map(([short, label, detail], i) => {
    const b = document.createElement('button')
    b.innerHTML =
      '<b aria-hidden="true">' + icons[i] + '</b><span>' + label + '<small>' + detail + '</small></span>'
    b.style.setProperty('--tone', tones[i])
    b.onclick = () => {
      weather = i
      set('weather', i)
      weatherLabel()
      forecast.close()
    }
    $('weatherGrid').append(b)
    return b
  })
  function weatherLabel() {
    sky.reset(weather)
    text('weather', lang === 'zh'
      ? ['黄昏', '夜雨', '白天', '夜间', '昼夜', '小雨', '大雨', '雷雨', '浓雾', '动态'][weather]
      : skies[weather][0].toUpperCase())
    $('weather').title = 'Choose weather · ' + skies[weather][1]
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(i === weather)))
  }
  $('weather').onclick = () => {
    forecast.showModal()
    choices[weather].focus()
  }
  $('closeForecast').onclick = () => forecast.close()
  weatherLabel()
  const physics = new R.World({ x: 0, y: 0, z: 0 })
  const fixed = 1 / 60
  physics.timestep = fixed
  function createWalls() {
    const barrier = physics.createRigidBody(R.RigidBodyDesc.fixed())
    for (const { p, groups } of world.wallPositions)
      physics.createCollider(
        R.ColliderDesc.ball(1.17).setTranslation(p.x, 0, p.z).setRestitution(0.05).setCollisionGroups(groups),
        barrier,
      )
    const blocks = physics.createRigidBody(R.RigidBodyDesc.fixed())
    for (const { x, z, w, d } of world.buildings)
      physics.createCollider(R.ColliderDesc.cuboid(w / 2, 2, d / 2).setTranslation(x, 0, z), blocks)
    blocks.setEnabled(false)
    return { barrier, blocks }
  }
  let walls = createWalls()
  const body = physics.createRigidBody(R.RigidBodyDesc.dynamic().lockRotations().setCcdEnabled(true))
  body.setEnabledTranslations(true, false, true, true)
  physics.createCollider(R.ColliderDesc.ball(1.16).setFriction(0.03), body)
  const env = reflections()
  const garagePaint = fleet.map((spec) => savedPaint(spec, get(spec.key), paints.length))
  const savedCarId = get('car')
  const f1Loaders: Record<number, { load: () => Promise<LoadedF1>; color: string }> = {
    6: { load: () => loadW17(env), color: paints[garagePaint[fleet.findIndex((s) => s.id === 6)]] },
    7: { load: () => loadRB22(env), color: '#1e41ff' },
    8: { load: () => loadMCL40(env), color: '#ff8000' },
    9: { load: () => loadSF26(env), color: '#e10600' },
    10: { load: () => loadR26(env), color: '#e6002b' },
    11: { load: () => loadAMR26(env), color: '#006f62' },
    12: { load: () => loadMAC26(env), color: '#c8d2dc' },
    13: { load: () => loadVF26(env), color: '#e10600' },
    14: { load: () => loadFW48(env), color: '#005aff' },
    15: { load: () => loadA526(env), color: '#ff5fa2' },
    16: { load: () => loadVCARB01(env), color: '#2b7fff' },
  }
  // F1-only game: default to Mercedes-AMG W17 (id 6) if saved car isn't an F1 car.
  const initialCarId = f1Loaders[savedCarId] ? savedCarId : 6
  const loadedF1Map = new Map<number, LoadedF1>()
  const initialF1 = await f1Loaders[initialCarId].load().catch((err) => {
    console.error(`F1 car ${initialCarId} unavailable`, err)
    return null
  })
  if (initialF1) loadedF1Map.set(initialCarId, initialF1)
  const cars = fleet.map((spec) =>
    f1Loaders[spec.id] ? (loadedF1Map.get(spec.id) ?? formula(f1Loaders[spec.id].color, env)) : null,
  )
  for (const model of cars) if (model) scene.add(model.group)
  const qualiCheck = $('qualiCheck') as HTMLInputElement
  let pitDrivers: PitDriver[] = []
  let pitCars: (typeof rivals[number] | typeof extraBots[number])[] = []
  let autoLimit = get('manualPit') !== 1, manualLimit = false
  function aiTyre(i:number) {
    const tyre = pitDrivers[i]?.run.compound
    return tyreCode(tyre)
  }
  function toggleLimiter() {
    if (mode !== 0) return
    if (autoLimit) {
      autoLimit = false
      manualLimit = raceControl.pits.limited
    } else if (!manualLimit) manualLimit = true
    else { manualLimit = false; autoLimit = true }
    set('manualPit', Number(!autoLimit))
    message(autoLimit ? 'PIT · AUTO' : manualLimit ? 'PIT · MANUAL ON' : 'PIT · MANUAL OFF')
  }
  $('pitLimiter').onclick = toggleLimiter
  function book(tyre:Tyre,automatic=false) {
    const stint=raceControl.pits
    if(!automatic && !stint.canBoxThisLap && !stint.active) return
    if(!raceControl.requestPit(tyre)) return
    autoTyre=automatic?tyre:null
    if(onlineRace) net.requestPit(tyre)
    const zh=lang==='zh'
    message((zh?'进站换':'BOX · ')+tyreName(tyre,zh)+(automatic?(zh?' · 可取消':' · CANCEL TO STAY OUT'):''))
    radioSpeak('pitBook'+tyre,lang,sound,audio,1500,pitCall(stint,tyre,zh))
  }
  setupTyres(book)
  $('pitCancel').onclick = () => {
    autoTyre = null
    raceControl.cancelPit()
    if (onlineRace) net.requestPit(null)
    message(lang === 'zh' ? '已取消进站' : 'PIT CANCELLED')
    radioSpeak('pitCancel', lang, sound, audio, 1500)
  }
  const saved = fleet.findIndex((spec) => spec.id === initialCarId)
  let selected = cars[saved] ? saved : fleet.findIndex((spec) => spec.id === 6)
  let hero = cars[selected]!
  const profile = loadCareer()
  function ensureRaceCar() {
    if (!cars[fleet.findIndex(s => s.id === profile.driver)]) profile.driver = 6
    if (!profile.owned.includes(profile.driver)) profile.owned.push(profile.driver)
  }
  ensureRaceCar()
  const kit = () => profile.cars[fleet[selected].id]
  // Workshop parts are visible on creation. Only mount them when applying a saved kit.
  const dress = new WeakMap<T.Group, ReturnType<typeof styling>>()
  let cfg = performanceKit(fleet[selected], tune, kit().fitted)
  let round = -1,
    event: Round | undefined,
    run = runStats()
  let onlineRace = false,
    onlineSlot = 0,
    onlinePlayers: RoomPlayer[] = [],
    onlineReady = false,
    netSendAt = 0
  type RemoteVisual = {
    carId: number
    d: number
    b: R.RigidBody
    model: {
      group: T.Group
      paint: T.MeshStandardMaterial
      red: { color: T.Color }
      wheels: T.Object3D[]
      exhaust: T.Sprite[]
      steerFront?: (angle: number) => void
    }
  }
  const remoteModels = new Map<string, RemoteVisual>()
  async function ensureRemoteModel(rp: RoomPlayer): Promise<RemoteVisual> {
    const color = paints[rp.paint] || paints[0]
    const existing = remoteModels.get(rp.id)
    if (existing && existing.carId === rp.carId) {
      existing.model.paint.color.set(color)
      return existing
    }
    if (existing) {
      scene.remove(existing.model.group)
      physics.removeRigidBody(existing.b)
    }
    let model: RemoteVisual['model']
    if (rp.carId === 2) {
      model = await loadGT3(color, env).catch(() => supercar(3, color, env))
    } else if (rp.carId === 1) {
      model = car(color)
    } else if (rp.carId === 6) {
      model = await loadW17(env).catch(() => formula(color, env))
    } else if (rp.carId === 7) {
      model = await loadRB22(env).catch(() => formula('#1e41ff', env))
    } else if (rp.carId === 8) {
      model = await loadMCL40(env).catch(() => formula('#ff8000', env))
    } else if (rp.carId === 9) {
      model = await loadSF26(env).catch(() => formula('#e10600', env))
    } else if (rp.carId === 10) {
      model = await loadR26(env).catch(() => formula('#e6002b', env))
    } else if (rp.carId === 11) {
      model = await loadAMR26(env).catch(() => formula('#006f62', env))
    } else if (rp.carId === 12) {
      model = await loadMAC26(env).catch(() => formula('#c8d2dc', env))
    } else if (rp.carId === 13) {
      model = await loadVF26(env).catch(() => formula('#e10600', env))
    } else if (rp.carId === 14) {
      model = await loadFW48(env).catch(() => formula('#005aff', env))
    } else if (rp.carId === 15) {
      model = await loadA526(env).catch(() => formula('#ff5fa2', env))
    } else if (rp.carId === 16) {
      model = await loadVCARB01(env).catch(() => formula('#2b7fff', env))
    } else {
      model = supercar(rp.carId as 3 | 4 | 5, color, env)
    }
    scene.add(model.group)
    model.group.visible = false
    const b = physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    physics.createCollider(R.ColliderDesc.ball(1.38).setFriction(0.01), b)
    b.setEnabled(false)
    const entry: RemoteVisual = { carId: rp.carId, d: 0, b, model }
    remoteModels.set(rp.id, entry)
    return entry
  }
  const visits = route.map(() => 0)
  const traps = () => (event?.[1] === 'traps' ? visits : trapBests)
  let arcade = { choice, mode, weather, selected }
  let previewAngle = 0.94,
    previewTarget = 0.94,
    previewOrbit = 0,
    previewSpin = 0,
    lastPreviewArg = -1
  function applyCar() {
    hero = cars[selected]!
    if ('wing' in hero) hero.wing(false)
    cfg = performanceKit(fleet[selected], tune, kit().fitted)
    let applyKit = dress.get(hero.group)
    if (!applyKit) {
      applyKit = styling(fleet[selected].id, hero.group, hero.paint)
      dress.set(hero.group, applyKit)
    }
    applyKit(kit().look, kit().fitted[4])
    for (const model of cars) if (model) model.group.visible = model === hero
    hero.group.position.set(0, 0, 0)
    hero.group.rotation.set(0, 0, 0)
    hero.steerFront(0)
    for (const e of hero.exhaust) e.visible = false
    hero.red.color.setHex(0xff1c56)
  }
  function restoreArcade(immediate = false) {
    document.body.classList.remove('inWorkshop')
    event = undefined
    round = -1
    ;({ choice, mode, weather, selected } = arcade)
    if (immediate) applyMenu()
    else menu()
  }
  const hub = tour(profile, {
    available: (id) => !!cars[fleet.findIndex((c) => c.id === id)],
    outline,
    time,
    preview: (spec, a) => {
      selected = fleet.indexOf(spec)
      if (a !== lastPreviewArg) {
        previewTarget = a
        previewOrbit = 0
        previewSpin = 0
        lastPreviewArg = a
      }
      applyCar()
    },
    exit: restoreArcade,
    launch: (i) => {
      document.body.classList.remove('inWorkshop')
      round = i
      event = events[i]
      // Tour targets are calibrated for a two-lap, five-car field.
      if (event[1] === 'race') {
        savedLaps = lapCount
        savedAI = aiCount
        tourRace = true
        lapCount = 2
        aiCount = 4
      }
      mode = modeFor[event[1]]
      choice = circuits.findIndex((c) => c.id === event![2])
      weather = event[3]
      selected = fleet.findIndex((c) => c.id === profile.driver)
      loadCourse()
      applyCar()
      start(true)
    },
    tune: () => tune,
    click: () => {
      if (sound && audio) chime(audio, [660, 880])
    },
    launchRanked: () => {
      document.body.classList.remove('inWorkshop')
      event = undefined
      mode = 0
      queueMode = 'match'
      try { localStorage.setItem('nr.queueMode', 'match') } catch {}
      syncQueueModeUi()
      beginMenuMatch()
    },
    onSeasonReset: () => { void persistProfile() },
    championshipIdentity: () => {
      const raw = (cloudName || driverName() || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()
      return {
        team: fleet[selected]?.name ?? 'Mercedes-AMG W17',
        code: raw && raw !== 'DRI' ? raw : 'YOU',
      }
    },
    launchChampionshipRound: (trackId: string) => {
      const idx = circuits.findIndex((c) => c.id === trackId)
      if (idx < 0) return
      document.body.classList.remove('inWorkshop')
      event = undefined
      round = -1
      onlineRace = false
      mode = 0
      choice = idx
      set('gpTrack', choice + 1)
      qualiCheck.checked = false
      raceControl.requestQualifying(false)
      championshipRound = true
      savedAI = aiCount
      savedLaps = lapCount
      if (aiCount < 10) {
        aiCount = 19
        updateAiLabel()
      }
      loadCourse()
      applyCar()
      start(true)
    },
  })
  function openHub(page: number, focus = -1) {
    if (onlineRace || state !== 'menu') return
    if (isMenuMatchActive) cancelMenuMatch()
    arcade = { choice, mode, weather, selected }
    hub.open(page, page ? fleet[selected].id : profile.driver, focus)
  }
  $('openTour').onclick = () => openHub(0)
  $('openShop').onclick = () => openHub(1)
  const onlineDialog = $('online') as HTMLDialogElement
  const playerNameInput = $('playerName') as HTMLInputElement
  const roomCodeInput = $('roomCode') as HTMLInputElement
  const lobbyTrack = $('lobbyTrack') as HTMLSelectElement
  const lobbyWeather = $('lobbyWeather') as HTMLSelectElement
  circuits.forEach((c, i) => lobbyTrack.add(new Option(c.name, String(i))))
  skies.forEach((s, i) => lobbyWeather.add(new Option(s[1], String(i))))
  playerNameInput.value = (() => {
    try {
      return localStorage.getItem('neon.driverName') || 'Driver'
    } catch {
      return 'Driver'
    }
  })()
  const driverName = () => {
    if (currentUser && cloudName) return cloudName.slice(0, 16)
    const raw = playerNameInput.value.trim().slice(0, 16)
    const v = raw && !/^Driver(\s*\d*)?$/i.test(raw) ? raw : ''
    try {
      if (v) localStorage.setItem('neon.driverName', v)
    } catch {}
    return v
  }
  const escHtml = (s: string) =>
    s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] || ch)
  const onlinePlayerLabel = (rp: RoomPlayer | undefined, fallbackSlot: number) => {
    const raw = rp?.name?.trim() || ''
    if (!raw || /^Driver(\s*\d*)?$/i.test(raw)) return `Player ${(rp?.slot ?? fallbackSlot) + 1}`
    return escHtml(raw.slice(0, 12))
  }
  function renderRoom(room: RoomState | null, selfId: string) {
    show('onlineEntry', !room)
    show('onlineLobby', !!room)
    if (!room) {
      show('matchBar', false)
      return
    }
    text('lobbyCode', room.code)
    const isMatch = Boolean(room.isPublic && !room.started)
    show('matchBar', isMatch && room.matchCountdown != null)
    if (isMatch && room.matchCountdown != null) {
      const aiLeft = Math.max(0, 22 - room.players.length)
      text(
        'matchStatusText',
        lang === 'zh'
          ? `匹配中：${room.players.length} 玩家 + ${aiLeft} AI（共 22 车）· ${room.matchCountdown} 秒后发车`
          : `MATCHING: ${room.players.length}P + ${aiLeft} AI (22 GRID) · ${room.matchCountdown}s`,
      )
    }
    const isHost = room.hostId === selfId
    lobbyTrack.value = String(room.track)
    lobbyWeather.value = String(room.weather)
    lobbyTrack.disabled = !isHost
    lobbyWeather.disabled = !isHost
    show('lobbyStart', isHost)
    show('lobbyReady', !isHost)
    const me = room.players.find((p) => p.id === selfId)
    onlineReady = !!me?.ready
    text('lobbyReady', onlineReady ? 'Ready ✓' : 'Ready')
    $('lobbyReady').setAttribute('aria-pressed', String(onlineReady))
    $('lobbyPlayers').innerHTML = room.players
      .map(
        (p) =>
          `<div class="lobbyPlayer"><span class="pMeta"><i class="pDot" style="--dot:${paints[p.paint] || paints[0]}"></i><span>${escHtml(p.name)}${p.id === selfId ? ' (You)' : ''}</span></span><span class="pState ${p.ready ? 'ready' : ''}">${p.id === room.hostId ? 'HOST' : p.ready ? 'READY' : 'WAITING'}</span></div>`,
      )
      .join('')
  }
  let savedLaps = 2, savedAI = 0, gridSize = 0
  const net = createNet({
    onControl: control => {
      if (onlineRace && (state==='drive'||state==='paused')) stewards.state=control
    },
    onPit: (run,correction,front,control) => {
      if (!onlineRace || (state !== 'drive' && state !== 'paused')) return
      if (front) sky.sync(front.segment,front.air,front.wet,front.forecast)
      if (control) stewards.state=control
      const local = raceControl.pits
      // Ignore a pre-entry snapshot still in flight, unless it is a correction.
      if (!correction && local.active && !run.visits && !run.dsq) return
      const confirmedStop = ['STOPPED','PENALTY_WAIT','PIT_SERVICE','RELEASE'].includes(run.stage)
      if (correction || run.dsq || confirmedStop || run.lastD >= progress.distance-.02 ||
          (local.locked && run.stage === 'PIT_LIMITED' && run.stopped > 0)) {
        Object.assign(local,run)
      } else {
        local.penalties = run.penalties
        local.compound = run.compound
        local.requested = run.requested
        local.remaining = run.remaining
        local.wear = run.wear ?? local.wear
        local.changes = run.changes ?? local.changes
        for(const k of ['temperature','wingDamage','engineDamage','floorDamage','repairTime'] as const)
          local[k]=run[k]??local[k]
        local.puncture=run.puncture??false
      }
      if (correction) {
        body.setTranslation({x:correction.x,y:0,z:correction.z},true)
        body.setLinvel({x:0,y:0,z:0},true)
        progress.distance = run.lastD
        progress.high = Math.min(progress.high,run.lastD)
        angle = correction.yaw
        handling.reset()
      }
      if (run.dsq) disqualified()
    },
    onReclassified: place => {
      if (!onlineRace || state !== 'finished') return
      // The server may revise the order when another driver beats a penalised total.
      renderClassification(place, true)
      text('title','FINISHED  ·  POS '+place+' / '+gridSize)
      text('chequered',place===1 ? 'RACE WON' : 'RACE FINISHED')
      document.body.classList.toggle('winner',place===1)
    },
    onExpired: () => { if (onlineRace && state !== 'finished') dialog('DISCONNECTED','Room expired',true) },
    onStatus: (ok) => {
      if (!ok && isMenuMatchActive && !localMatchTimer) {
        isMenuMatchActive = false
        show('menuMatchBar', false)
        message(lang === 'zh' ? '匹配连接中断，请重试' : 'Match disconnected. Please try again.')
      }
      if (ok && isMenuMatchActive && localMatchTimer) {
        if (net.quickMatch(driverName(), fleet[selected].id, garagePaint[selected], choice, weather,tierLaps(loadRankedTier())))
          stopLocalMatch()
      }
      text('netStatus', ok ? 'Server connected' : 'Offline · Run npm run server')
      $('netStatus').classList.toggle('on', ok)
    },
    onRoom: (room, selfId) => {
      if (onlineRace && room?.started) {
        onlinePlayers = room.players
        for (const [id,rv] of remoteModels) if (!onlinePlayers.some(p=>p.id===id)) {
          rv.b.setEnabled(false)
          rv.model.group.visible = false
        }
      }
      text('onlineError', '')
      renderRoom(room, selfId)
    },
    onStart: async (payload) => {
      // A delayed room start must never replace a solo event or an open career.
      if (state !== 'menu' || ($('tour') as HTMLDialogElement).open) {
        stopLocalMatch()
        isMenuMatchActive = false
        show('menuMatchBar', false)
        net.leave()
        return
      }
      stopLocalMatch()
      show('menuMatchBar', false)
      isRankedMatch = isMenuMatchActive
      isMenuMatchActive = false
      savedAI = aiCount
      onlineDialog.close()
      savedLaps = lapCount
      lapCount = payload.laps
      syncLapConfig()
      onlineRace = true
      mode = 0
      choice = payload.track
      weather = payload.weather
      onlinePlayers = payload.players
      const me = payload.players.find((p) => p.id === net.selfId())
      onlineSlot = me ? me.slot : 0
      // Backfill remaining grid spots with AI so total grid is always 22 cars in matchmaking!
      aiCount = Math.min(21, payload.aiCount ?? 0)
      gridSize = aiCount + onlinePlayers.length
      // Measure preparation locally so differences between machine clocks cannot delay a start.
      const roomCode = net.room()?.code
      const readyBy = performance.now() + payload.countdownMs
      await Promise.all(
        payload.players.filter((p) => p.id !== net.selfId()).map((rp) => ensureRemoteModel(rp)),
      )
      if (!onlineRace || net.room()?.code !== roomCode || !net.room()?.started) return
      loadCourse()
      applyCar()
      start(false)
      clock = clamp((performance.now() - readyBy) / 1000, -6, -fixed)
    },
    onError: (msg) => text('onlineError', msg),
    onRooms: (rooms) => {
      const host = $('publicRooms')
      if (!rooms.length) {
        host.innerHTML = `<div class="pubRoomEmpty">${lang === 'zh' ? '暂无公开房间 · 点击「快速匹配」开启第一局' : 'No open rooms · Click Quick Match to start'}</div>`
        return
      }
      host.innerHTML = rooms
        .map((r) => {
          const trackLabel = circuits[r.track]?.name || 'Circuit'
          const disabled = r.started || r.count >= r.max
          const btnLabel = r.started
            ? (lang === 'zh' ? '比赛中' : 'RACING')
            : r.count >= r.max
              ? (lang === 'zh' ? '已满' : 'FULL')
              : (lang === 'zh' ? '加入' : 'JOIN')
          return `<div class="pubRoomRow"><span><b>${r.code}</b><small>${trackLabel} · ${r.count}/${r.max}</small></span><button type="button" data-code="${r.code}" ${disabled ? 'disabled' : ''}>${btnLabel}</button></div>`
        })
        .join('')
      host.querySelectorAll('button[data-code]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = (btn as HTMLElement).dataset.code || ''
          if (code) net.joinRoom(code, driverName(), fleet[selected].id, garagePaint[selected])
        })
      })
    },
    onMatch: (st) => {
      if (!st.code || st.started) {
        show('matchBar', false)
        if (!localMatchTimer) show('menuMatchBar', false)
        return
      }
      const msg =
        st.countdown != null
          ? lang === 'zh'
            ? `匹配中：${st.count} 玩家 + ${st.aiCount} AI（共 ${st.max} 车）· ${st.countdown} 秒后发车`
            : `MATCHING: ${st.count}P + ${st.aiCount} AI (${st.max} GRID) · ${st.countdown}s`
          : lang === 'zh'
            ? `正在寻找真实玩家… ${st.count} 玩家 + ${st.aiCount} AI`
            : `SEARCHING… ${st.count}P + ${st.aiCount} AI`
      show('matchBar', true)
      text('matchStatusText', msg)
      if (isMenuMatchActive) {
        show('menuMatchBar', true)
        text('menuMatchText', msg)
      }
    },
  })
  $('openOnline').onclick = () => {
    text('onlineError', '')
    net.connect()
    net.listRooms()
    text('quickMatch', lang === 'zh' ? '快速匹配' : 'Quick Match')
    text('publicRoomsTitle', lang === 'zh' ? '公开房间列表' : 'Public Rooms')
    text('matchCancel', lang === 'zh' ? '取消' : 'Cancel')
    if (net.room()?.started) {
      net.leave()
    }
    onlineDialog.showModal()
  }
  $('closeOnline').onclick = () => onlineDialog.close()
  $('quickMatch').onclick = () => {
    text('onlineError', '')
    net.quickMatch(driverName(), fleet[selected].id, garagePaint[selected], choice, weather, lapCount)
  }
  $('matchCancel').onclick = () => net.cancelMatch()
  $('refreshRooms').onclick = () => net.listRooms()
  $('createRoom').onclick = () =>
    net.createRoom(driverName(), fleet[selected].id, garagePaint[selected], choice, weather,lapCount)
  $('joinRoom').onclick = () =>
    net.joinRoom(roomCodeInput.value, driverName(), fleet[selected].id, garagePaint[selected])
  lobbyTrack.onchange = () => net.setConfig(Number(lobbyTrack.value), Number(lobbyWeather.value))
  lobbyWeather.onchange = () => net.setConfig(Number(lobbyTrack.value), Number(lobbyWeather.value))
  $('lobbyReady').onclick = () => {
    const ok = net.setReady(!onlineReady, driverName(), fleet[selected].id, garagePaint[selected])
    if (!ok) {
      text('onlineError', 'Disconnected from server, reconnecting…')
      net.connect()
    }
  }
  $('lobbyStart').onclick = () => {
    net.setReady(true, driverName(), fleet[selected].id, garagePaint[selected])
    net.startRace(lapCount)
  }
  $('lobbyLeave').onclick = () => net.leave()
  $('copyCode').onclick = () => {
    const code = $('lobbyCode').textContent || ''
    navigator.clipboard?.writeText(code).catch(() => {})
    text('copyCode', 'Copied!')
    setTimeout(() => text('copyCode', 'Copy code'), 1200)
  }
  const profileDialog = $('profileDialog') as HTMLDialogElement
  const authEmail = $('authEmail') as HTMLInputElement
  const authPass = $('authPass') as HTMLInputElement
  const authName = $('authName') as HTMLInputElement
  const profNameInput = $('profNameInput') as HTMLInputElement
  let authMode: 'in' | 'up' = 'in'
  let currentUser: User | null = null
  const cloudSync = new ProfileSync()
  let authSeen = false
  let cloudName = ''
  function setAuthMsg(msg: string, ok = false) {
    text('authMsg', msg)
    $('authMsg').classList.toggle('ok', ok)
  }
  function setAuthMode(next: 'in' | 'up') {
    authMode = next
    $('tabSignIn').setAttribute('aria-pressed', String(next === 'in'))
    $('tabSignUp').setAttribute('aria-pressed', String(next === 'up'))
    show('authNameWrap', next === 'up')
    text('authSubmit', next === 'in' ? 'Sign In' : 'Create Account')
    setAuthMsg('')
  }
  function fillProfileStats(name: string, email: string) {
    text('profName', name)
    text('profEmail', email)
    profNameInput.value = name
    text('profCredits', cr(profile.credits))
    text('profStars', stars(profile) + ' / 60')
    text('profRankedPts', String(get('f1Points')))
    text('profRankedMatches', get('rankedMatches') + ' / ' + get('rankedWins'))
    const rb = get('rankedBest')
    text('profRankedBest', rb > 0 ? 'P' + rb : '—')
    text('profWins', String(profile.wins))
    text('profPeak', profile.peak + ' km/h')
    text('profDrift', profile.drift + ' pts')
    text('profCar', fleet[selected].name)
  }
  function buildCloudRow(user: User, username: string): CloudProfile {
    const codeRaw = (username || driverName() || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()
    const champ = loadChampionship(fleet[selected].name, codeRaw && codeRaw !== 'DRI' ? codeRaw : 'YOU')
    return {
      id: user.id,
      username,
      favorite_car: fleet[selected].name,
      credits: profile.credits,
      stars: stars(profile),
      wins: profile.wins,
      peak_kmh: profile.peak,
      best_drift: profile.drift,
      career_data: { ...profile, championship2026: champ },
    }
  }
  async function persistProfile(name?: string) {
    const user = currentUser
    if (!user) return false
    let saved = false
    try {
      await cloudSync.save(async () => {
        const { error } = await saveCloudProfile(buildCloudRow(user, name || cloudName || driverName()))
        if (error) throw Error(error.message)
        saved = true
      })
    } catch (error) {
      if (currentUser === user) {
        const msg = error instanceof Error ? error.message : 'Cloud save failed'
        text('cloudStatus', msg)
        setAuthMsg(msg)
      }
    }
    return saved && currentUser === user
  }
  async function syncProfileFromCloud(user: User, active: () => boolean) {
    const fallbackName =
      String(user.user_metadata?.username || '').trim() ||
      user.email?.split('@')[0] ||
      driverName()
    const { data, error } = await loadCloudProfile(user.id)
    if (!active()) return false
    if (error) {
      text('cloudStatus', error.message)
      cloudName = fallbackName
      fillProfileStats(fallbackName, user.email || '')
      text('openProfile', fallbackName)
      return false
    }
    if (data) {
      cloudName = data.username || fallbackName
      playerNameInput.value = cloudName
      try {
        localStorage.setItem('neon.driverName', cloudName)
      } catch {}
      if (data.career_data && typeof data.career_data === 'object') {
        const remoteCareer = data.career_data as typeof profile & { championship2026?: unknown }
        const mergedCareer = mergeCareer(profile, remoteCareer)
        if (mergedCareer !== profile) {
          Object.assign(profile, mergedCareer)
          ensureRaceCar()
          hub.save()
        }
        if (remoteCareer.championship2026) {
          const codeRaw = (cloudName || driverName() || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()
          const localChamp = loadChampionship(fleet[selected].name, codeRaw && codeRaw !== 'DRI' ? codeRaw : 'YOU')
          const merged = mergeChampionship(localChamp, remoteCareer.championship2026)
          saveChampionship(merged)
        }
      }
      fillProfileStats(cloudName, user.email || '')
      text('openProfile', cloudName)
      text('cloudStatus', 'Supabase · Cloud Synced')
    } else {
      cloudName = fallbackName
      const row = buildCloudRow(user, cloudName)
      const { error: saveErr } = await saveCloudProfile(row)
      if (!active()) return false
      text('cloudStatus', saveErr ? saveErr.message : 'Supabase · Profile Created')
      fillProfileStats(cloudName, user.email || '')
      text('openProfile', cloudName)
      return !saveErr
    }
    return true
  }
  function renderAuthState(user: User | null) {
    authSeen = true
    if (currentUser?.id !== user?.id) cloudName = ''
    currentUser = user
    show('authView', !user)
    show('profileView', !!user)
    if (!user) {
      cloudSync.begin()
      cloudName = ''
      text('openProfile', tr(lang, 'openProfile'))
      text('cloudStatus', 'Supabase · Sign in to sync')
      return
    }
    void cloudSync.begin(active => syncProfileFromCloud(user, active))?.catch(() => {
      if (currentUser === user) text('cloudStatus', 'Could not load cloud profile')
    })
  }
  $('openProfile').onclick = () => {
    setAuthMsg('')
    if (currentUser) fillProfileStats(cloudName || driverName(), currentUser.email || '')
    profileDialog.showModal()
  }
  $('closeProfile').onclick = () => profileDialog.close()
  $('tabSignIn').onclick = () => setAuthMode('in')
  $('tabSignUp').onclick = () => setAuthMode('up')
  $('authSubmit').onclick = async () => {
    const email = authEmail.value.trim()
    const pass = authPass.value
    if (!email || pass.length < 6) {
      setAuthMsg('Enter a valid email and password (min 6 chars)')
      return
    }
    setAuthMsg('Connecting…', true)
    if (authMode === 'in') {
      const { error } = await signIn(email, pass)
      if (error) setAuthMsg(error.message)
      else setAuthMsg('Signed in!', true)
    } else {
      const name = authName.value.trim().slice(0, 16) || 'Driver'
      const { data, error } = await signUp(email, pass, name)
      if (error) setAuthMsg(error.message)
      else if (!data.session) setAuthMsg('Account created! Check your email to confirm.', true)
      else setAuthMsg('Account created and signed in!', true)
    }
  }
  $('profSaveName').onclick = async () => {
    if (!currentUser) return
    const nextName = profNameInput.value.trim().slice(0, 16) || 'Driver'
    if (!(await persistProfile(nextName)) || !currentUser) return
    cloudName = nextName
    playerNameInput.value = nextName
    try {
      localStorage.setItem('neon.driverName', nextName)
    } catch {}
    fillProfileStats(nextName, currentUser.email || '')
    text('openProfile', nextName)
    setAuthMsg('Profile name updated!', true)
  }
  $('syncCloud').onclick = async () => {
    if (!currentUser) return
    setAuthMsg('Syncing…', true)
    if (!(await persistProfile()) || !currentUser) return
    fillProfileStats(cloudName || driverName(), currentUser.email || '')
    text('cloudStatus', 'Supabase · Synced just now')
    setAuthMsg('Cloud save updated!', true)
  }
  $('signOutBtn').onclick = async () => {
    await signOut()
    setAuthMsg('Signed out', true)
  }
  void getSessionUser().then(user => {
    if (!authSeen) renderAuthState(user)
  })
  onAuthChange(renderAuthState)
  $('backTour').onclick = () => {
    const target = round
    restoreArcade(true)
    openHub(0, target)
  }
  let orbit = 0,
    menuPitch = 0.24,
    menuZoom = 1,
    previewPitch = 0.24,
    previewZoom = 1,
    dragX: number | undefined,
    dragY: number | undefined,
    shopDragX: number | undefined,
    shopDragY: number | undefined
  const canvas = renderer.domElement
  canvas.onpointerdown = (e) => {
    if (state !== 'menu' || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    dragX = e.clientX
    dragY = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (state !== 'menu' || dragX === undefined || dragY === undefined || !e.isPrimary) return
    const dx = ((e.clientX - dragX) * 2 * Math.PI) / Math.max(450, innerWidth * 0.62)
    const dy = ((e.clientY - dragY) * Math.PI) / Math.max(420, innerHeight * 0.85)
    if (hub.preview()) {
      previewOrbit += dx
      previewPitch = clamp(previewPitch + dy, 0.06, 1.38)
    } else {
      orbit += dx
      menuPitch = clamp(menuPitch + dy, 0.06, 1.44)
    }
    dragX = e.clientX
    dragY = e.clientY
  }
  canvas.onlostpointercapture = () => {
    dragX = undefined
    dragY = undefined
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state !== 'menu') return
      if (hub.preview()) {
        previewZoom = clamp(previewZoom + Math.sign(e.deltaY) * 0.08, 0.58, 1.65)
      } else {
        menuZoom = clamp(menuZoom + Math.sign(e.deltaY) * 0.08, 0.58, 1.65)
      }
    },
    { passive: true },
  )
  const tourEl = $('tour')
  tourEl.addEventListener('pointerdown', (e) => {
    if (state !== 'menu' || !hub.preview() || !e.isPrimary || e.target !== tourEl) return
    e.preventDefault()
    tourEl.setPointerCapture(e.pointerId)
    shopDragX = e.clientX
    shopDragY = e.clientY
  })
  tourEl.addEventListener('pointermove', (e) => {
    if (state !== 'menu' || !hub.preview() || shopDragX === undefined || shopDragY === undefined || !e.isPrimary)
      return
    previewOrbit += ((e.clientX - shopDragX) * 2 * Math.PI) / Math.max(450, innerWidth * 0.62)
    previewPitch = clamp(
      previewPitch + ((e.clientY - shopDragY) * Math.PI) / Math.max(420, innerHeight * 0.85),
      0.06,
      1.38,
    )
    shopDragX = e.clientX
    shopDragY = e.clientY
  })
  tourEl.addEventListener(
    'wheel',
    (e) => {
      if (state !== 'menu' || !hub.preview() || e.target !== tourEl) return
      previewZoom = clamp(previewZoom + Math.sign(e.deltaY) * 0.08, 0.58, 1.65)
    },
    { passive: true },
  )
  const endShopDrag = () => {
    shopDragX = undefined
    shopDragY = undefined
  }
  tourEl.addEventListener('lostpointercapture', endShopDrag)
  tourEl.addEventListener('pointerup', endShopDrag)
  tourEl.addEventListener('pointercancel', endShopDrag)
  function selectCar(step: number) {
    if (state !== 'menu') return
    do selected = (selected + step + fleet.length) % fleet.length
    while (!cars[selected])
    set('car', fleet[selected].id)
    menu()
  }
  for (const [id, step] of [
    ['previousCar', -1],
    ['nextCar', 1],
  ] as const) {
    const button = $(id) as HTMLButtonElement
    button.disabled = false
    button.onclick = () => selectCar(step)
  }
  const bots = Array.from({ length: 6 }, (_, i) => {
    const rival = ([3, 4, 5] as const)[i]
    const model = rival
      ? supercar(rival, paints[(i + 1) % 5], env)
      : car(i < 4 ? paints[(i + 1) % 5] : '#dae5fa', i >= 4)
    scene.add(model.group)
    model.group.visible = false
    const b = physics.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
    physics.createCollider(R.ColliderDesc.ball(1.38).setFriction(0.01), b)
    b.setEnabled(false)
    return { model, b, d: 0, side: 0, pace: 0, finish: 0, sideVel: 0, yawKick: 0 }
  })
  const rivals = bots.slice(0, 4)
  const sportModels = bots.map((bot) => bot.model)
  const f1Colors = [
    '#dc0000',
    '#ff8000',
    '#1e41ff',
    '#c8d2dc',
    '#006f62',
    '#0090ff',
    '#005aff',
    '#ffffff',
    '#2b4562',
    '#52e252',
    '#b60000',
    '#f596c8',
    '#27f4d2',
    '#ff6f00',
    '#193275',
    '#d5d9e0',
    '#00594f',
    '#1d9bf0',
    '#e10600',
  ]
  const realF1Pool: LoadedF1[] = [...loadedF1Map.values()]
  const shuffledF1: LoadedF1[] = []
  const pickAiF1 = (idx: number, fallbackColor: string) => {
    if (!realF1Pool.length) return formula(fallbackColor, env)
    if (idx % realF1Pool.length === 0) {
      const batch = [...realF1Pool]
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[batch[i], batch[j]] = [batch[j], batch[i]]
      }
      shuffledF1.push(...batch)
    }
    return cloneF1(shuffledF1[idx] ?? realF1Pool[idx % realF1Pool.length])
  }
  const f1TeamMeta: Record<string, { color: string; drivers: string[] }> = {
    'Mercedes-AMG W17': { color: '#27f4d2', drivers: ['RUS', 'ANT', 'VES', 'OCO'] },
    'Oracle Red Bull RB22': { color: '#3671c6', drivers: ['VER', 'LAW', 'HAD', 'TSU'] },
    'McLaren MCL40': { color: '#ff8000', drivers: ['NOR', 'PIA', 'LIN', 'PAL'] },
    'Ferrari SF-26': { color: '#e8002d', drivers: ['LEC', 'HAM', 'BEA', 'ZHO'] },
    'Audi R26': { color: '#e6002b', drivers: ['HUL', 'BOR', 'POU', 'MAL'] },
    'Aston Martin AMR26': { color: '#229971', drivers: ['ALO', 'STR', 'DRU', 'VAN'] },
    'Cadillac MAC-26': { color: '#d0d6e0', drivers: ['PER', 'BOT', 'COL', 'HER'] },
    'Haas VF-26': { color: '#e10600', drivers: ['OCO', 'BEA', 'MAG', 'FIT'] },
    'Williams FW48': { color: '#00a3ff', drivers: ['ALB', 'SAI', 'COL', 'SAR'] },
    'Alpine A526': { color: '#ff5fa2', drivers: ['GAS', 'DOO', 'COL', 'OCO'] },
    'Racing Bulls VCARB 03': { color: '#2b7fff', drivers: ['TSU', 'LAW', 'HAD', 'RIC'] },
  }
  const fallbackDrivers = [
    'GAS', 'ALB', 'SAI', 'DOO', 'MAG', 'RIC', 'DEV', 'SAR', 'LAT', 'MAZ',
    'MSC', 'VET', 'RAI', 'GIO', 'KUB', 'KVY', 'GRO', 'WEH', 'ERI',
  ]
  const usedCodes = new Set<string>()
  const assignDriver = (teamName: string, idx: number) => {
    const meta = f1TeamMeta[teamName]
    const pool = meta ? [...meta.drivers, ...fallbackDrivers] : fallbackDrivers
    let code = pool.find((c) => !usedCodes.has(c)) ?? fallbackDrivers[idx % fallbackDrivers.length]
    usedCodes.add(code)
    return { code, color: meta?.color ?? '#9aa5c4' }
  }
  const f1Models = f1Colors.slice(0, 4).map((c, idx) => {
    const m = pickAiF1(idx, c)
    scene.add(m.group)
    m.group.visible = false
    return m
  })
  const extraBots = Array.from({ length: 17 }, (_, k) => {
    const m = pickAiF1(4 + k, f1Colors[(4 + k) % f1Colors.length])
    scene.add(m.group)
    m.group.visible = false
    return {
      model: m,
      d: 0,
      side: 0,
      pace: 0,
      finish: 0,
      active: false,
      sideVel: 0,
      targetSide: 0,
      defendHold: 0,
      defendCooldown: 0,
      yawKick: 0,
      tactic: 'line' as 'line' | 'defend' | 'attack' | 'avoid',
    }
  })
  // Lightweight pooled tyre-smoke sprites for pre-race AI grid burnouts.
  const burnoutTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const pen = c.getContext('2d')!
    const grad = pen.createRadialGradient(32, 32, 4, 32, 32, 30)
    grad.addColorStop(0, 'rgba(240,244,255,0.62)')
    grad.addColorStop(0.55, 'rgba(215,222,238,0.28)')
    grad.addColorStop(1, 'rgba(200,210,228,0)')
    pen.fillStyle = grad
    pen.fillRect(0, 0, 64, 64)
    return new T.CanvasTexture(c)
  })()
  const showcaseOrder = Object.keys(f1Loaders).map(Number)
  const burnoutPuffs = Array.from({ length: Math.max(56, showcaseOrder.length * 6) }, () => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({ map: burnoutTex, transparent: true, opacity: 0, depthWrite: false }),
    )
    sp.visible = false
    scene.add(sp)
    return { sp, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, size: 1 }
  })
  let burnoutIdx = 0
  let burnoutSpawn = 0
  const emitAiSmoke = (x: number, y: number, z: number, heading: number, sideOff: number) => {
    const p = burnoutPuffs[burnoutIdx]
    burnoutIdx = (burnoutIdx + 1) % burnoutPuffs.length
    const rx = Math.cos(heading)
    const rz = -Math.sin(heading)
    const fx = Math.sin(heading)
    const fz = -Math.cos(heading)
    // Spawn directly behind the left/right rear tyres.
    p.sp.position.set(x + rx * sideOff - fx * 1.65, y + 0.34, z + rz * sideOff - fz * 1.65)
    p.vx = (Math.random() - 0.5) * 1.2 - fx * (1.2 + Math.random() * 1.2)
    p.vy = 0.75 + Math.random() * 0.9
    p.vz = (Math.random() - 0.5) * 1.2 - fz * (1.2 + Math.random() * 1.2)
    p.size = 0.75 + Math.random() * 0.45
    p.life = 0
    p.maxLife = 0.65 + Math.random() * 0.45
    p.sp.scale.setScalar(p.size)
    p.sp.visible = true
  }
  const tickAiSmoke = (dt: number) => {
    for (const p of burnoutPuffs) {
      if (!p.sp.visible) continue
      p.life += dt
      if (p.life >= p.maxLife) {
        p.sp.visible = false
        continue
      }
      const k = p.life / p.maxLife
      p.sp.position.x += p.vx * dt
      p.sp.position.y += p.vy * dt
      p.sp.position.z += p.vz * dt
      p.sp.scale.setScalar(p.size * (1 + k * 2.1))
      p.sp.material.opacity = (1 - k) * 0.55
    }
  }
  const rivalMeta = [...f1Models, ...extraBots.map((eb) => eb.model)].map((m, idx) =>
    assignDriver(m.group.name, idx),
  )
  let towerAt = 0
  const engineer = new RaceEngineer()
  let nextRadioSample = 0
  let finalLapReported = false
  let tyreReport = 0
  let weatherReport: Tyre | null = null
  let autoTyre: Tyre | null = null
  let drsOpenLast = false
  let stewards=new Stewards(), orderCheck=new PassingOrder()
  let flag:Flag='green', flagCall:Flag|null=null
  let lastDamage='', forecastCalled=false, thermalWarning=false
  const escort=car('#ef9920',true)
  escort.group.visible=false
  scene.add(escort.group)
  function paceCar() {
    const s=stewards.state
    escort.group.visible=state==='drive' && (s.phase==='sc'||s.phase==='restart')
    if(!escort.group.visible) return
    const d=s.safetyD
    const side=s.phase==='restart'?Math.min(10,(4-s.left)*3)*raceControl.pits.layout.side:0
    const heading=course.yaw(d)
    escort.group.position.copy(course.point(d,side))
    pose(escort.group,heading,heading,course.laneGrade(d,side))
    const flash=Math.floor(elapsed*6)%2
    escort.red.color.setHex(flash?0xffad00:0x702300)
    escort.cyan.color.setHex(flash?0x702300:0xffad00)
    for(const wheel of escort.wheels) wheel.rotation.x-=fixed*s.pace/.37
  }

  const shuffleAiF1Grid = (ordered=false) => {
    if (!realF1Pool.length) return
    const deck: LoadedF1[] = []
    while (deck.length < 21) {
      const batch = [...realF1Pool]
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[batch[i], batch[j]] = [batch[j], batch[i]]
      }
      if (ordered) batch.sort((a,b)=>Object.keys(f1TeamMeta).indexOf(a.group.name)-Object.keys(f1TeamMeta).indexOf(b.group.name))
      deck.push(...batch)
    }
    usedCodes.clear()
    for (let target = 0; target < 21; target++) {
      const cloned = cloneF1(deck[target])
      if (target < 4) {
        const prev = f1Models[target]
        cloned.group.position.copy(prev.group.position)
        cloned.group.rotation.copy(prev.group.rotation)
        cloned.group.visible = prev.group.visible
        scene.remove(prev.group)
        scene.add(cloned.group)
        f1Models[target] = cloned
        if ((bots[target].model as unknown) === prev)
          bots[target].model = cloned as unknown as (typeof bots)[number]['model']
      } else {
        const eb = extraBots[target - 4]
        const prev = eb.model
        cloned.group.position.copy(prev.group.position)
        cloned.group.rotation.copy(prev.group.rotation)
        cloned.group.visible = prev.group.visible
        scene.remove(prev.group)
        scene.add(cloned.group)
        eb.model = cloned
      }
      rivalMeta[target] = assignDriver(cloned.group.name, target)
    }
  }

  // Keep two downloads active even when the other car is slow.
  let fleetReady = false
  const remainingF1Ids = showcaseOrder.filter(id => !loadedF1Map.has(id))
  const retried = new Set([initialCarId])
  const loadNext = async () => {
    while (remainingF1Ids.length) {
      const id = remainingF1Ids.shift()!
      let model: LoadedF1
      try {
        model = await f1Loaders[id].load()
      } catch (err) {
        if (!retried.has(id)) {
          retried.add(id)
          remainingF1Ids.push(id)
        } else console.warn(`Using fallback for F1 car ${id}`, err)
        continue
      }
      loadedF1Map.set(id, model)
      realF1Pool.push(model)
      const i = fleet.findIndex(s => s.id === id)
      const old = cars[i]!
      model.group.position.copy(old.group.position)
      model.group.rotation.copy(old.group.rotation)
      model.group.visible = old.group.visible
      scene.remove(old.group)
      scene.add(model.group)
      cars[i] = model
      if (selected === i) {
        hero = model
        if (state === 'menu') applyCar()
      }
    }
  }
  void Promise.all([loadNext(), loadNext()]).then(() => {
    fleetReady = true
    if (state === 'menu') shuffleAiF1Grid()
  })
  const extraSportModels = Array.from({ length: extraBots.length }, (_, k) => {
    const rival = ([3, 4, 5] as const)[k % 3]
    const m = supercar(rival, paints[k % 5], env)
    scene.add(m.group)
    m.group.visible = false
    return m
  })
  let aiCount = (() => {
    try {
      const raw = localStorage.getItem('nr.aiCount')
      if (raw === null) return 19
      const v = Number(raw)
      return Number.isInteger(v) && v >= 0 && v <= 19 ? v : 19
    } catch {
      return 19
    }
  })()
  applyLang(lang)
  const langSelect = $('langSelect') as HTMLSelectElement
  langSelect.value = lang
  langSelect.onchange = () => {
    lang = langSelect.value as Lang
    saveLang(lang)
    applyLang(lang)
    weatherLabel()
    syncHudTrack()
    if (state === 'menu') menu()
  }
  const autoBrakeEl = $('autoBrake') as HTMLInputElement
  let autoBrakeEnabled = (() => {
    try {
      const raw = localStorage.getItem('nr.autoBrake')
      return raw === null ? true : raw === '1'
    } catch {
      return true
    }
  })()
  autoBrakeEl.checked = autoBrakeEnabled
  autoBrakeEl.onchange = () => {
    autoBrakeEnabled = autoBrakeEl.checked
    set('autoBrake', Number(autoBrakeEnabled))
  }
  const updateAiLabel = () => text('aiValue', String(aiCount))
  updateAiLabel()
  $('aiMinus').onclick = () => {
    aiCount = Math.max(0, aiCount - 1)
    set('aiCount', aiCount)
    updateAiLabel()
    menu()
  }
  $('aiPlus').onclick = () => {
    aiCount = Math.min(19, aiCount + 1)
    set('aiCount', aiCount)
    updateAiLabel()
    menu()
  }
  let lapCount = (() => {
    try {
      const raw = localStorage.getItem('nr.laps')
      if (raw === null) return 2
      const n = Number(raw)
      return Number.isFinite(n) ? clamp(Math.round(n), 1, 20) : 2
    } catch {
      return 2
    }
  })()
  const syncLapConfig = () => {
    progress.laps = lapCount
    raceControl.setLaps(lapCount)
    text('lapValue', String(lapCount))
    ;($('lapMinus') as HTMLButtonElement).disabled = lapCount <= 1
    ;($('lapPlus') as HTMLButtonElement).disabled = lapCount >= 20
  }
  syncLapConfig()
  $('lapMinus').onclick = () => {
    lapCount = Math.max(1, lapCount - 1)
    set('laps', lapCount)
    syncLapConfig()
    menu()
  }
  $('lapPlus').onclick = () => {
    lapCount = Math.min(20, lapCount + 1)
    set('laps', lapCount)
    syncLapConfig()
    menu()
  }
  const map = $('map') as HTMLCanvasElement,
    ctx = map.getContext('2d')!
  const outlines = circuits.map((c) => {
    const path = new Path2D()
    for (let i = 0; i < c.count; i += 3) path.lineTo(...c.project(c.samples[i]))
    path.closePath()
    return path
  })
  function outline(c: typeof course, canvas: HTMLCanvasElement) {
    const pen = canvas.getContext('2d')!
    pen.clearRect(0, 0, 360, 300)
    pen.lineJoin = 'round'
    pen.lineWidth = 10
    pen.strokeStyle = c.colors[0]
    pen.stroke(outlines[circuits.indexOf(c)])
    const [x, z] = c.project(c.samples[0])
    pen.fillStyle = 'white'
    pen.fillRect(x - 13, z - 6, 26, 12)
  }
  let shanghaiGroup: T.Group | null = null
  let shanghaiLoading = false
  const syncShanghaiLandmarks = () => {
    if (shanghaiGroup) {
      shanghaiGroup.visible = course.id === 'shanghai'
      return
    }
    if (course.id !== 'shanghai' || shanghaiLoading) return
    shanghaiLoading = true
    new GLTFLoader().load(
      './shanghai-landmarks.glb',
      (gltf) => {
        const root = new T.Group()
        root.name = 'ShanghaiRealLandmarks'
        const raw = gltf.scene
        // Raw GLB is Z-down; rotate +90° X so (x,y,z) -> (x,-z,y) and towers point +Y upward.
        raw.rotation.x = Math.PI / 2
        // Seat start/finish banner raw(-107.3, 381.0, 3.4) EXACTLY flush on ground y = 0.
        raw.position.set(107.3, 3.4, -381.0)
        // Align pit-straight vector raw(-138.1, +18.3) precisely along game -Z straight.
        root.rotation.y = Math.atan2(-138.1, -18.3)
        // Only keep landmarks mathematically verified clear of the entire 5.451 km spline
        // (plus the overhead start/finish gantry arch spanning cleanly across X: -14..+14).
        const safeMats = new Set([
          'sha_building_glasstunnel_a',
          'sha_banner_pitentrance_a',
          'sha_furniture_paddockmonument_a',
          'sha_sign_paddockclub_a',
        ])
        raw.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
            if (!mats.some((m) => m && safeMats.has(m.name || ''))) {
              obj.visible = false
              return
            }
            for (const m of mats) {
              if (m && 'side' in m) m.side = T.DoubleSide
            }
          }
        })
        root.add(raw)
        root.visible = course.id === 'shanghai'
        scene.add(root)
        shanghaiGroup = root
      },
      undefined,
      (err) => {
        shanghaiLoading = false
        console.warn('Shanghai landmarks failed to load', err)
      },
    )
  }
  function syncHudTrack() {
    text('hudTrackMeta', (lang === 'zh' ? '当前赛道' : 'CIRCUIT') + ' · ' + (course.length / 1000).toFixed(3) + ' KM')
    text('hudTrackName', inCity() ? 'Bay City' : course.name)
  }
  function loadCourse() {
    const next = circuits[inCity() ? 0 : choice]
    if (next === course) {
      syncShanghaiLandmarks()
      syncHudTrack()
      return
    }
    physics.removeRigidBody(walls.barrier)
    physics.removeRigidBody(walls.blocks)
    world.dispose()
    course = next
    progress.course = course
    world = buildWorld(scene, course)
    walls = createWalls()
    syncShanghaiLandmarks()
    syncHudTrack()
    for (const car of [body, ...bots.map(bot => bot.b), ...Array.from(remoteModels.values(), rv => rv.b)])
      car.collider(0).setCollisionGroups(course.collisionGroups(0))
  }
  const picker = $('picker') as HTMLDialogElement
  const picks = circuits.map((c, i) => {
    const button = document.createElement('button')
    button.className = 'course'
    button.innerHTML =
      '<canvas width="360" height="300"></canvas><span><small></small><b></b><span></span></span>'
    outline(c, button.querySelector('canvas')!)
    button.style.setProperty('--accent', c.colors[0])
    button.querySelector('small')!.textContent =
      c.style.toUpperCase() + '  /  ' + (c.length / 1000).toFixed(3) + ' KM'
    button.querySelector('b')!.textContent = c.name
    button.querySelector('span span')!.textContent = c.description
    if (c.id !== 'bay') {
      const graph = document.createElement('canvas')
      graph.className = 'profile'
      graph.width = 320
      graph.height = 52
      const pen = graph.getContext('2d')!
      const { low, high, height } = c.profile
      pen.beginPath()
      for (let x = 0; x <= 320; x++)
        pen.lineTo(x, 47 - (42 * (height((c.length * x) / 320) - low)) / (high - low))
      pen.strokeStyle = c.colors[0]
      pen.lineWidth = 3
      pen.stroke()
      pen.lineTo(320, 52)
      pen.lineTo(0, 52)
      pen.fillStyle = c.colors[0] + '30'
      pen.fill()
      const row = document.createElement('div')
      row.className = 'relief'
      const rise = (high - low).toFixed(1) + ' m'
      row.title = 'Elevation range · ' + rise
      row.append(graph, '↕ ' + rise)
      button.querySelector('span')!.append(row)
    }
    button.onclick = () => {
      choice = i
      set('gpTrack', choice + 1)
      picker.close()
      menu()
    }
    $('tracks').append(button)
    return button
  })
  let previewChoice = choice
  let stageRaf = 0
  const stageCanvas = $('stageCanvas') as HTMLCanvasElement
  const stageCtx = stageCanvas.getContext('2d')!
  const stageProfCanvas = $('stageProfile') as HTMLCanvasElement
  const stageProfCtx = stageProfCanvas.getContext('2d')!

  let stageLbReqId = 0
  const fmtMs = (ms: number) => time(ms / 1000)
  function loadStageLeaderboard(trackId: string) {
    const reqId = ++stageLbReqId
    const rowsEl = $('stageLbRows')
    text('stageLbTitle', lang === 'zh' ? '全服 TOP 10 最快圈速' : 'GLOBAL TOP 10 LAPS')
    text('stageLbStatus', lang === 'zh' ? '加载中…' : 'LOADING…')
    rowsEl.innerHTML = `<div class="slbEmpty">${lang === 'zh' ? '正在同步 Supabase 纪录…' : 'Loading Supabase records…'}</div>`
    void fetchTrackTop10(trackId).then(({ data, error }) => {
      if (reqId !== stageLbReqId) return
      if (error) {
        text('stageLbStatus', 'SETUP')
        rowsEl.innerHTML = `<div class="slbEmpty">${
          lang === 'zh'
            ? '需先在 Supabase SQL Editor 运行 supabase-setup.sql 启用全服圈速榜'
            : 'Run supabase-setup.sql in Supabase to enable Global Top 10'
        }</div>`
        return
      }
      text('stageLbStatus', data.length ? `${data.length} / 10` : 'OPEN')
      if (!data.length) {
        rowsEl.innerHTML = `<div class="slbEmpty">${
          lang === 'zh'
            ? '暂无全服纪录 · 登录后跑出有效单圈即可上榜！'
            : 'No records yet · Sign in & set a valid lap!'
        }</div>`
        return
      }
      rowsEl.innerHTML = data
        .map((r, i) => {
          const isMe = !!currentUser && r.user_id === currentUser.id
          const shortCar = (r.car_name || '').split(' ').slice(0, 2).join(' ')
          return `<div class="slbRow${isMe ? ' you' : ''}${i < 3 ? ' p' + (i + 1) : ''}">
            <span class="slbPos">${i + 1}</span>
            <span class="slbName">${escHtml(r.driver_name)}</span>
            <span class="slbCar">${escHtml(shortCar)}</span>
            <span class="slbTime">${fmtMs(r.lap_time_ms)}</span>
          </div>`
        })
        .join('')
    })
  }
  function showStageInfo(idx: number) {
    previewChoice = idx
    const c = circuits[idx]
    picks.forEach((b, k) => b.classList.toggle('previewed', k === idx))
    text('stageLoc', c.style || 'BAY CITY')
    text('stageName', c.name)
    text('stageDesc', c.description)
    text('stageLen', (c.length / 1000).toFixed(3) + ' KM')
    const elev = c.id === 'bay' ? '0.0 m' : (c.profile.high - c.profile.low).toFixed(1) + ' m'
    text('stageElev', '↕ ' + elev)
    $('stageLoc').style.color = c.colors[0]
    $('stageConfirm').style.background = `linear-gradient(90deg, ${c.colors[0]}, #54ffcb)`
    loadStageLeaderboard(c.id)
  }

  function renderStage(now: number) {
    if (!picker.open) {
      stageRaf = 0
      return
    }
    const c = circuits[previewChoice]
    const w = stageCanvas.width
    const h = stageCanvas.height
    stageCtx.clearRect(0, 0, w, h)
    const accent = c.colors[0]
    const samples = 220
    const pts: { x: number; y: number }[] = []
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9
    for (let i = 0; i <= samples; i++) {
      const p = c.point((c.length * i) / samples)
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
      pts.push({ x: p.x, y: p.z })
    }
    const spanX = Math.max(maxX - minX, 1)
    const spanZ = Math.max(maxZ - minZ, 1)
    const scale = Math.min((w - 110) / spanX, (h - 70) / spanZ)
    const ox = w / 2 - ((minX + maxX) / 2) * scale
    const oy = h / 2 - ((minZ + maxZ) / 2) * scale
    const sx = (p: { x: number; y: number }) => p.x * scale + ox
    const sy = (p: { x: number; y: number }) => p.y * scale + oy

    // Subtle track glow under-layer
    stageCtx.save()
    stageCtx.beginPath()
    pts.forEach((p, i) => (i ? stageCtx.lineTo(sx(p), sy(p)) : stageCtx.moveTo(sx(p), sy(p))))
    stageCtx.closePath()
    stageCtx.strokeStyle = accent + '35'
    stageCtx.lineWidth = 16
    stageCtx.lineJoin = 'round'
    stageCtx.stroke()
    stageCtx.strokeStyle = accent + 'cc'
    stageCtx.lineWidth = 5
    stageCtx.stroke()

    // Animated neon racing lap trail + pulsing car dot
    const t = ((now * 0.00018) % 1 + 1) % 1
    const head = Math.floor(t * samples)
    const tailLen = 36
    stageCtx.beginPath()
    for (let k = tailLen; k >= 0; k--) {
      const p = pts[(head - k + samples) % samples]
      if (k === tailLen) stageCtx.moveTo(sx(p), sy(p))
      else stageCtx.lineTo(sx(p), sy(p))
    }
    stageCtx.strokeStyle = '#ffffff'
    stageCtx.lineWidth = 5.5
    stageCtx.lineCap = 'round'
    stageCtx.shadowColor = accent
    stageCtx.shadowBlur = 18
    stageCtx.stroke()

    const carP = pts[head]
    stageCtx.beginPath()
    stageCtx.arc(sx(carP), sy(carP), 7, 0, Math.PI * 2)
    stageCtx.fillStyle = '#ffffff'
    stageCtx.fill()
    stageCtx.beginPath()
    stageCtx.arc(sx(carP), sy(carP), 14 + Math.sin(now * 0.01) * 3, 0, Math.PI * 2)
    stageCtx.strokeStyle = accent
    stageCtx.lineWidth = 2
    stageCtx.stroke()
    stageCtx.restore()

    // Synced elevation profile graph with live moving dot
    const pw = stageProfCanvas.width
    const ph = stageProfCanvas.height
    stageProfCtx.clearRect(0, 0, pw, ph)
    const { low, high, height } = c.profile
    const range = Math.max(high - low, 0.5)
    stageProfCtx.beginPath()
    for (let x = 0; x <= pw; x++) {
      const y = ph - 10 - ((ph - 22) * (height((c.length * x) / pw) - low)) / range
      if (x === 0) stageProfCtx.moveTo(x, y)
      else stageProfCtx.lineTo(x, y)
    }
    stageProfCtx.strokeStyle = accent
    stageProfCtx.lineWidth = 2.5
    stageProfCtx.stroke()
    stageProfCtx.lineTo(pw, ph)
    stageProfCtx.lineTo(0, ph)
    stageProfCtx.fillStyle = accent + '2e'
    stageProfCtx.fill()
    const dotX = t * pw
    const dotY = ph - 10 - ((ph - 22) * (height(c.length * t) - low)) / range
    stageProfCtx.beginPath()
    stageProfCtx.arc(dotX, dotY, 4.5, 0, Math.PI * 2)
    stageProfCtx.fillStyle = '#ffffff'
    stageProfCtx.fill()

    stageRaf = requestAnimationFrame(renderStage)
  }

  picks.forEach((button, i) => {
    button.addEventListener('pointerenter', () => showStageInfo(i))
    button.addEventListener('focus', () => showStageInfo(i))
  })
  $('stageConfirm').onclick = () => {
    choice = previewChoice
    set('gpTrack', choice + 1)
    picker.close()
    menu()
  }
  $('selectTrack').onclick = () => {
    picks.forEach((button, i) => button.setAttribute('aria-pressed', String(i === choice)))
    showStageInfo(choice)
    picker.showModal()
    picks[choice].focus()
    if (!stageRaf) stageRaf = requestAnimationFrame(renderStage)
  }
  $('closePicker').onclick = () => picker.close()
  function minimap() {
    ctx.clearRect(0, 0, 360, 300)
    const pos = hero.group.position
    if (inCity()) {
      ctx.fillStyle = '#080821b8'
      ctx.fillRect(0, 0, 360, 300)
      ctx.fillStyle = '#8e8ac8'
      for (const { x, z, w, d } of world.buildings) {
        if (Math.abs(x - pos.x) < 120 + w / 2 && Math.abs(z - pos.z) < 100 + d / 2)
          ctx.fillRect(180 + (x - pos.x - w / 2) * 1.5, 150 + (z - pos.z - d / 2) * 1.5, w * 1.5, d * 1.5)
      }
      route.forEach((g, i) => {
        if (event?.[1] === 'drift') return
        if (mode === 3 && i !== relay.index) return
        let x = (g.x - pos.x) * 1.5,
          z = (g.z - pos.z) * 1.5
        const scale = Math.max(1, Math.abs(x) / 165, Math.abs(z) / 135)
        if (mode === 1 && scale > 1) return
        ctx.fillStyle = mode === 3 ? '#ffcb45' : traps()[i] ? '#54fff7' : '#ffa74c'
        ctx.beginPath()
        ctx.arc(180 + x / scale, 150 + z / scale, 12, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#080821'
        ctx.lineWidth = 4
        ctx.stroke()
      })
    } else {
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#0b0b27'
      ctx.lineWidth = 20
      ctx.stroke(outlines[choice])
      ctx.strokeStyle = course.colors[0]
      ctx.lineWidth = 7
      ctx.stroke(outlines[choice])
      ctx.fillStyle = '#fff'
      const [x, z] = course.project(course.samples[0])
      ctx.fillRect(x - 14, z - 3, 28, 6)
      bots.forEach((bot, i) => {
        if (!bot.model.group.visible) return
        const [bx, bz] = course.project(bot.model.group.position)
        ctx.beginPath()
        ctx.arc(bx, bz, 8.5, 0, Math.PI * 2)
        ctx.fillStyle = mode === 2 ? '#ff3079' : (rivalMeta[i]?.color ?? '#ffbd43')
        ctx.fill()
        ctx.lineWidth = 2.5
        ctx.strokeStyle = '#07090e'
        ctx.stroke()
      })
      extraBots.forEach((eb, k) => {
        if (!eb.active || !eb.model?.group?.visible) return
        const [bx, bz] = course.project(eb.model.group.position)
        ctx.beginPath()
        ctx.arc(bx, bz, 8, 0, Math.PI * 2)
        ctx.fillStyle = rivalMeta[4 + k]?.color ?? '#ffbd43'
        ctx.fill()
        ctx.lineWidth = 2.2
        ctx.strokeStyle = '#07090e'
        ctx.stroke()
      })
    }
    ctx.save()
    if (inCity()) ctx.translate(180, 150)
    else ctx.translate(...course.project(pos))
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
  const handling = new Handling()
  const brakeAssist = new BrakeAssist()
  let angle = 0,
    speed = 0,
    fuel = 100,
    boost = false,
    waitingForRefill = false,
    view = 2
  let elapsed = 0,
    clock = -3,
    launchCharge = 0,
    launchBoost = 0,
    caught = 0,
    penalty = 0,
    camAngle = 0,
    miles = 0,
    warning = ''
  let menuTime = 0,
    accumulator = 0
  let cooldown: CooldownLap | undefined
  let pbSectors: (number | null)[] = [null, null, null]
  let sessionBestSectors: (number | null)[] = [null, null, null]
  let lastSeenSectors: (number | null)[] = [null, null, null]
  let sectorColorState: ('' | 'sec-purple' | 'sec-green' | 'sec-yellow')[] = ['', '', '']
  let trackLimitCount = 0
  const trackLimits = new TrackLimits()
  let jumpStartFlag = false
  let reactionArmed = false
  let reactionRecorded = false
  let goAtClock = 0
  let jumpHold = 0
  let fiaBannerUntil = 0
  const showFiaBanner = (kind: 'warn' | 'bw' | 'pen', tagText: string, msgText: string, dur = 2.8) => {
    const el = $('fiaBanner')
    el.className = kind
    text('fiaTag', tagText)
    text('fiaMsg', msgText)
    show('fiaBanner', true)
    fiaBannerUntil = performance.now() + dur * 1000
  }
  const ribbons = celebration(scene)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let lastView = -1
  function showView(lap: CooldownLap) {
    if (lastView === lap.view) return
    text('shotIndex', '0' + (lap.view + 1))
    text('shotName', views[lap.view])
    if (lastView >= 0 && lap.cinematic) {
      $('lensCut').animate(
        [
          { opacity: 0.62, transform: 'translateX(-52%)' },
          { opacity: 0, transform: 'translateX(62%)' },
        ],
        { duration: 350, easing: 'ease-out' },
      )
    }
    lastView = lap.view
  }
  function changeView(step: number) {
    if (!cooldown) return
    if (step) cooldown.select(step)
    else cooldown.toggleAuto()
    $('autoViews').setAttribute('aria-pressed', String(cooldown.automatic))
    showView(cooldown)
  }
  $('prevView').onclick = () => changeView(-1)
  $('nextView').onclick = () => changeView(1)
  $('autoViews').onclick = () => changeView(0)
  function leaveResults() {
    if (!cooldown) return
    cooldown = undefined
    motor?.mute()
    ribbons.hide()
    document.body.classList.remove('results', 'finishMotion', 'winner')
    show('finishViews', false)
    show('lensCut', false)
    show('chequered', false)
    show('finishTime', false)
    last = performance.now()
  }
  let tourDay = 0
  let championshipRound = false, tourRace = false
  const recordKey = () =>
    mode === 0 ? circuitKey(course.id, lapCount) : ['circuit', 'cruise', 'chase', 'relay'][mode] + (inCity() || !choice ? '' : '.' + course.id)
  let menuTransBusy = false, menuSwapped = false
  const menuTransEl = $('menuTransition')
  function applyMenu() {
    clearRadio()
    pitView = 0
    pitAudio.reset()
    raceControl.clear()
    if (onlineRace || isRankedMatch || championshipRound || tourRace) {
      tourRace = false
      championshipRound = false
      if (onlineRace) net.leave()
      lapCount = savedLaps
      aiCount = savedAI
      isRankedMatch = false
    }
    onlineRace = false
    leaveResults()
    loadCourse()
    world.openCity(false)
    world.pitSignal(raceControl.pits,[])
    show('selectTrack', !inCity())
    show('aiControl', mode === 0)
    show('lapControl', mode === 0)
    text('lapLabel', lang === 'zh' ? '圈数' : 'Laps')
    text('trackName', course.name)
    text('trackType', course.style.toUpperCase() + '  ·  ' + (course.length / 1000).toFixed(3) + ' KM')
    outline(course, $('previewTrack') as HTMLCanvasElement)
    gates(-2)
    trails.clear()
    state = 'menu'
    escort.group.visible=false
    sky.reset(weather)
    line.hide()
    fx.clear()
    for (const puff of burnoutPuffs) {
      puff.sp.visible = false
      puff.life = 0
    }
    keys.clear()
    document.body.classList.remove('play', 'f1Mode')
    show('f1Dash', false)
    show('f1Tower', false)
    show('rearMirror', false)
    show('cornerWarn', false)
    lensCtx.clearRect(0, 0, lensCanvas.width, lensCanvas.height)
    show('overlay', false)
    show('hud', false)
    show('menu', true)
    menuBgmState = 'menu'
    syncMenuBgm()
    show('garage', true)
    show('help', true)
    show('pause', false)
    for (const m of sportModels) m.group.visible = false
    for (const m of f1Models) m.group.visible = false
    for (const eb of extraBots) {
      eb.active = false
      eb.model.group.visible = false
    }
    for (const m of extraSportModels) m.group.visible = false
    for (const bot of bots) {
      bot.model.group.visible = false
      bot.b.setEnabled(false)
    }
    for (const rv of remoteModels.values()) {
      rv.model.group.visible = false
      rv.b.setEnabled(false)
    }
    applyCar()
    const spec = fleet[selected]
    paint = garagePaint[selected]
    text('carName', spec.name)
    $('garage').style.setProperty('--team', f1TeamMeta[spec.name]?.color ?? '#54fff7')
    text('carRole', spec.role)
    const available = cars.filter((model) => model !== null)
    text(
      'carNumber',
      String(available.indexOf(hero) + 1).padStart(2, '0') +
        ' / ' +
        String(available.length).padStart(2, '0'),
    )
    Array.from($('paints').children).forEach((el, i) =>
      el.setAttribute('aria-pressed', String(i === paint)),
    )
    text('mode', tr(lang, 'mode' + mode))
    syncQueueModeUi()
    document.querySelectorAll('#ticks i').forEach((e, i) => e.classList.toggle('lit', mode === i))
    ;($('start') as HTMLButtonElement).disabled = false
    const tuneName = lang === 'zh' ? ['街道', '漂移', '涡轮'][tune] : tunes[tune].name.toUpperCase()
    text('tune', tuneName + (kit().fitted.some(Boolean) ? ' +' : ''))
    text('openProfile', cloudName || tr(lang, 'openProfile'))
    $('tune').title = 'Switch handling: Street, Drift, Turbo'
    camera.fov = 46
    camera.updateProjectionMatrix()
  }
  function syncRaceSummary(isMatch: boolean, laps: number, opponents: number) {
    text(
      'sub',
      [
        lang === 'zh' ? `${laps} 圈 · ${opponents} 位对手` :
          laps + (laps === 1 ? ' LAP · ' : ' LAPS · ') + opponents + (opponents === 1 ? ' RIVAL' : ' RIVALS'),
        'CITY · 8 SPEED TRAPS',
        '2 PATROLS · SURVIVE 60s',
        '8 GATES · BEAT THE CLOCK',
      ][mode],
    )
    const best = isMatch ? 0 : get(recordKey())
    text('record', best ? 'BEST  /  ' + (mode === 1 ? best + ' KM/H' : time(best)) : '')
  }
  function menu() {
    const fromRace =
      state === 'drive' || state === 'paused' || state === 'over' || state === 'finished'
    if (!fromRace) {
      applyMenu()
      return
    }
    if (menuTransBusy) {
      if (menuSwapped) applyMenu()
      return
    }
    menuTransBusy = true
    menuSwapped = false
    const trackLabel = inCity() ? 'BAY CITY' : course.name.toUpperCase()
    const carLabel = fleet[selected].name.toUpperCase()
    text('mtMeta', `${trackLabel}  ·  ${carLabel}`)
    menuTransEl.classList.remove('active')
    void menuTransEl.offsetWidth
    menuTransEl.classList.add('active')
    // Swap scene & UI cleanly while the diagonal broadcast curtain covers the screen.
    setTimeout(() => {
      menuSwapped = true
      applyMenu()
    }, 580)
    setTimeout(() => {
      menuTransEl.classList.remove('active')
      menuTransBusy = false
    }, 1580)
  }
  paints.forEach((color, i) => {
    const btn = document.createElement('button')
    btn.style.setProperty('--paint', color)
    btn.setAttribute('aria-label', ['Crimson', 'Ice', 'Sunset', 'Violet', 'Pearl'][i])
    btn.setAttribute('aria-pressed', String(i === paint))
    btn.onclick = () => {
      hero.paint.color.set(color)
      paint = i
      garagePaint[selected] = paint
      const spec = fleet[selected]
      set(spec.key, spec.id === 1 ? paint : paint + 1)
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
    mode = (mode + modes.length - 1) % modes.length
    menu()
  }
  $('next').onclick = () => {
    mode = (mode + 1) % modes.length
    menu()
  }
  // Rapier resolves contacts in plan view. Visuals use the road's tangent plane
  // so a sideways slide, a reverse and a normal ascent share the same surface.
  let cameraGrade = 0
  function pose(group: T.Group, heading: number, roadAngle: number, grade: number, roll = 0, pitch = 0) {
    group.rotation.set(Math.atan(grade), -roadAngle, 0, 'YXZ')
    group.rotateY(roadAngle - heading)
    group.rotateZ(roll)
    group.rotateX(pitch)
  }
  function surface(x: number, z: number) {
    return inCity() || course.id === 'bay' ? 0 : course.near(x, z, progress.distance).height
  }
  function place(d: number) {
    brakeAssist.reset()
    trackLimits.reset()
    const p = course.point(d)
    angle = camAngle = course.yaw(d)
    if (mode === 3 && relay.index > 0) {
      const gate = route[relay.index - 1],
        to = relay.target
      p.set(gate.x, 0, gate.z)
      angle = camAngle = Math.atan2(to.dx, -to.dz)
    }
    speed = 0
    handling.reset()
    box.reset(fleet[selected].id, cfg.boost)
    if ('wing' in hero) hero.wing(false)
    fx.clear()
    for (const puff of burnoutPuffs) {
      puff.sp.visible = false
      puff.life = 0
    }
    hero.steerFront(0)
    boost = false
    for (const e of hero.exhaust) e.visible = false
    chain.clear()
    trails.clear()
    body.setTranslation({ x: p.x, y: 0, z: p.z }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    hero.group.position.copy(p)
    cameraGrade = course.profile.grade(d)
    pose(hero.group, angle, angle, cameraGrade)
  }
  function reset() {
    if (clock < 0 || state !== 'drive' || flag==='red') return
    if (raceControl.pits.active || onlineRace) {
      if (!raceControl.pits.locked) {
        angle = course.yaw(progress.distance)
        body.setLinvel({x:0,y:0,z:0},true)
        handling.reset()
      }
      return
    }
    engineer.reset()
    run.reset++
    if (mode === 0) {
      penalty += 3
      message('RESET   +3s')
    }
    if (mode === 3) {
      relay.left = Math.max(0, relay.left - 2)
      penalty += 2
      message('RESET   −2s')
    }
    if (mode === 2) caught = Math.min(5, caught + 1)
    progress.reset()
    raceControl.resetCar()
    place(progress.distance)
  }
  function start(preview = false) {
    if (event) tourDay = utcDay()
    leaveResults()
    pitView = 0
    pitAudio.reset()
    run = runStats()
    rankingBase = undefined
    visits.fill(0)
    show('receipt', false)
    show('backTour', false)
    show('mission', !!event)
    relay = new Relay()
    chain = new DriftChain()
    feedbackUntil = impactUntil = peak = 0
    world.openCity(inCity())
    gates(mode === 3 ? 0 : mode === 1 && event?.[1] !== 'drift' ? -1 : -2)
    walls.blocks.setEnabled(inCity())
    walls.barrier.setEnabled(!inCity())
    accumulator = 0
    sky.reset(weather, mode === 0 ? course.length : 0)
    keys.clear()
    document.body.classList.add('play')
    menuBgmState = 'race'
    syncMenuBgm()
    for (const id of ['overlay', 'menu', 'garage', 'help']) show(id, false)
    show('slope', course.id !== 'bay')
    $('map').classList.toggle('expandable', inCity())
    $('map').title = inCity() ? 'Pause and view district map' : ''
    progress.distance = progress.high = elapsed = caught = penalty = miles = 0
    pbSectors = [null, null, null]
    lastSeenSectors = [null, null, null]
    sectorColorState = ['', '', '']
    towerAt = 0
    trackLimitCount = 0
    jumpStartFlag = false
    reactionArmed = false
    reactionRecorded = false
    goAtClock = 0
    jumpHold = 0
    fiaBannerUntil = 0
    show('fiaBanner', false)
    // Seed realistic overall fastest sector benchmark from the circuit's F1 pace curve.
    {
      let totalEst = 0
      const segs = [0, 0, 0]
      const stepD = 10
      for (let d = 0; d < course.length; d += stepD) {
        const dtSeg = stepD / Math.max(20, f1Pace(course, d, 0) * 1.03)
        segs[Math.min(2, Math.floor((d / course.length) * 3))] += dtSeg
        totalEst += dtSeg
      }
      sessionBestSectors = segs.map((v) => (v > 0 && Number.isFinite(totalEst) ? v : null))
    }
    fuel = cfg.capacity
    waitingForRefill = false
    clock = mode === 1 && !event ? 0 : -6
    launchCharge = launchBoost = 0
    clearRadio()
    engineer.reset()
    nextRadioSample = 0
    finalLapReported = drsOpenLast = false
    tyreReport = 0
    weatherReport = autoTyre = null
    stewards=new Stewards()
    orderCheck=new PassingOrder()
    flag='green'
    flagCall=null
    lastDamage=''
    forecastCalled=thermalWarning=false
    escort.group.visible=false
    boost = false
    warning = ''
    place(0)
    manualLimit = false
    if (mode === 0) {
      const setup = [fleet[selected].id, tune, ...kit().fitted, weather].join('.')
      progress.laps = lapCount
      raceControl.setLaps(lapCount)
      raceControl.begin(course, setup, sky.wet, !event && !onlineRace, preview, teamIndex(fleet[selected].id), aiCount, isFormulaId(fleet[selected].id))
    } else raceControl.clear()
    if (onlineRace) {
      const gridD = -5 - 8 * onlineSlot
      progress.high = progress.distance = raceControl.pits.lastD = gridD
      const gridSide = onlineSlot % 2 ? -3.8 : 3.8
      const gp = course.point(gridD, gridSide)
      angle = course.yaw(gridD)
      body.setTranslation({ x: gp.x, y: 0, z: gp.z }, true)
      hero.group.position.copy(gp)
      pose(hero.group, angle, angle, course.laneGrade(gridD, gridSide))
      for (const bot of bots) {
        bot.model.group.visible = false
        bot.b.setEnabled(false)
      }
      for (const rv of remoteModels.values()) {
        rv.model.group.visible = false
        rv.b.setEnabled(false)
      }
      for (const rp of onlinePlayers) {
        if (rp.id === net.selfId()) continue
        const rv = remoteModels.get(rp.id)
        if (!rv) continue
        rv.model.group.visible = true
        rv.b.setEnabled(true)
        rv.d = -5 - 8 * rp.slot
        const side = rp.slot % 2 ? -3.8 : 3.8
        const p = course.point(rv.d, side)
        rv.model.group.position.copy(p)
        const heading = course.yaw(rv.d)
        pose(rv.model.group, heading, heading, course.laneGrade(rv.d, side))
        rv.b.setTranslation({ x: p.x, y: 0, z: p.z }, true)
        rv.b.setNextKinematicTranslation({ x: p.x, y: 0, z: p.z })
      }
      // Spawn AI backfill cars behind real players so matchmaking grid always has 22 cars total.
      for (const eb of extraBots) { eb.active = false; eb.model.group.visible = false }
      if (aiCount > 0) {
        const isF1Grid = isFormulaId(fleet[selected].id)
        if (isF1Grid && realF1Pool.length > 1) shuffleAiF1Grid(true)
        const baseSlot = onlinePlayers.length
        for (let i = 0; i < Math.min(4, aiCount); i++) {
          const bot = bots[i]
          const slot = baseSlot + i
          bot.model = (isF1Grid ? f1Models[i] : sportModels[i]) as typeof bot.model
          bot.model.group.visible = true
          bot.d = -5 - 8 * slot
          bot.side = slot % 2 ? -3.8 : 3.8
          bot.pace = 0
          bot.b.setEnabled(false)
          const p = course.point(bot.d, bot.side)
          bot.model.group.position.copy(p)
          const h = course.yaw(bot.d)
          pose(bot.model.group, h, h, course.laneGrade(bot.d, bot.side))
          bot.b.setTranslation({ x: p.x, y: 0, z: p.z }, true)
          bot.b.setNextKinematicTranslation({ x: p.x, y: 0, z: p.z })
        }
        const needExtra = Math.max(0, aiCount - 4)
        extraBots.forEach((eb, k) => {
          eb.active = k < needExtra
          eb.model.group.visible = eb.active
          if (!eb.active) return
          const slot = baseSlot + 4 + k
          eb.d = -5 - 8 * slot
          eb.side = slot % 2 ? -3.8 : 3.8
          eb.targetSide = eb.side
          eb.pace = 0
          eb.finish = 0
          eb.sideVel = 0
          eb.defendHold = 0
          eb.defendCooldown = 0
          eb.yawKick = 0
          eb.tactic = 'line'
          const p = course.point(eb.d, eb.side)
          eb.model.group.position.copy(p)
          const h = course.yaw(eb.d)
          pose(eb.model.group, h, h, course.laneGrade(eb.d, eb.side))
        })
      }
    } else {
      for (const rv of remoteModels.values()) {
        rv.model.group.visible = false
        rv.b.setEnabled(false)
      }
      const isF1Grid = mode === 0 && isFormulaId(fleet[selected].id)
      if (isF1Grid && realF1Pool.length > 1) shuffleAiF1Grid()
      const wantAI = mode === 0 && !raceControl.qualifying ? aiCount : 0
      const hasQualiGrid =
        mode === 0 && raceControl.qualifying === false && Boolean(raceControl.snapshot().gridPosition)
      // Every competitor occupies one painted slot, including the extended field.
      const totalCars = 1 + wantAI
      const playerGridPos = hasQualiGrid
        ? (raceControl.snapshot().gridPosition ?? 1) - 1
        : Math.floor(Math.random() * totalCars)
      const aiSlots = Array.from({ length: wantAI }, (_, i) =>
        hasQualiGrid ? raceControl.gridSlot(i) : i + (i >= playerGridPos ? 1 : 0))
      if (!hasQualiGrid) {
        for (let i = aiSlots.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[aiSlots[i], aiSlots[j]] = [aiSlots[j], aiSlots[i]]
        }
      }
      // Player and AI sit inside their true painted grid boxes (d = -5 - 8 * slot, side = slot % 2 ? -3.8 : 3.8).
      if (mode === 0 && !inCity()) {
        const playerD = -5 - 8 * playerGridPos
        const playerSide = playerGridPos % 2 ? -3.8 : 3.8
        progress.high = progress.distance = raceControl.pits.lastD = playerD
        const gp = course.point(playerD, playerSide)
        angle = course.yaw(playerD)
        body.setTranslation({ x: gp.x, y: 0, z: gp.z }, true)
        hero.group.position.copy(gp)
        pose(hero.group, angle, angle, course.laneGrade(playerD, playerSide))
      }
      bots.forEach((bot, i) => {
        if (i < 4) {
          sportModels[i].group.visible = false
          f1Models[i].group.visible = false
          bot.model = (isF1Grid ? f1Models[i] : sportModels[i]) as typeof bot.model
        }
        const { model, b } = bot
        // Safety/escort cars (i >= 4) are completely disabled in F1 Grand Prix mode (mode === 0).
        model.group.visible = mode === 0 ? i < 4 && i < wantAI : mode === 2 && i >= 4
        b.setEnabled(mode === 2 && i >= 4)
        if (mode === 0 && i < 4 && i < wantAI) {
          const slot = aiSlots[i] ?? i + 1
          bot.d = -5 - 8 * slot
          bot.side = slot % 2 ? -3.8 : 3.8
        } else {
          const slot = i + 1
          bot.d = i < 4 ? -5 - 8 * slot : -22 - (i - 4) * 11
          bot.side = i < 4 ? (slot % 2 ? -3.8 : 3.8) : i % 2 ? -3.8 : 3.8
        }
        bot.pace = bot.finish = 0
        bot.sideVel = 0
        bot.yawKick = 0
        const p = course.point(bot.d, bot.side)
        model.group.position.copy(p)
        const heading = course.yaw(bot.d)
        pose(model.group, heading, heading, course.laneGrade(bot.d, bot.side))
        p.y = 0
        b.setTranslation(p, true)
        b.setNextKinematicTranslation(p)
      })
      extraBots.forEach((eb, k) => {
        const active = mode === 0 && !raceControl.qualifying && k + 4 < wantAI
        eb.active = active
        extraSportModels[k].group.visible = false
        eb.model.group.visible = false
        if (!active) return
        const vis = isF1Grid ? eb.model : extraSportModels[k]
        const slot = aiSlots[k + 4]
        eb.d = -5 - 8 * slot
        eb.side = slot % 2 ? -3.8 : 3.8
        eb.pace = 0
        eb.finish = 0
        eb.sideVel = 0
        eb.targetSide = eb.side
        eb.defendHold = 0
        eb.defendCooldown = 0
        eb.yawKick = 0
        eb.tactic = 'line'
        const p = course.point(eb.d, eb.side)
        vis.group.visible = true
        vis.group.position.copy(p)
        const heading = course.yaw(eb.d)
        pose(vis.group, heading, heading, course.laneGrade(eb.d, eb.side))
      })
    }
    pitCars = [...rivals,...extraBots]
    pitDrivers = mode === 0 && !onlineRace && !raceControl.qualifying ?
      pitCars.slice(0,aiCount).map((b,i) => {
        const team = Object.keys(f1TeamMeta).findIndex(name=>name===b.model.group.name || name.endsWith(b.model.group.name) && !!b.model.group.name)
        return new PitDriver(course.id,course.length,lapCount,team < 0 ? i%11 : team,i,sky.wet)
      }) : []
    if (preview && films) beginFilm('grid')
    else drive()
  }
  function drive() {
    state = 'drive'
    keys.clear()
    camera.fov = 61
    camera.updateProjectionMatrix()
    show('hud', true)
    syncHudTrack()
    show('pause', true)
    drawHUD()
  }
  function dialog(title: string, msg: string, end = false, place = 0) {
    clearRadio()
    if (mode === 1 && !event) set('cruise', cruiseBest)
    pitAudio.silence()
    if (!cooldown) motor?.mute()
    state = cooldown ? 'finished' : end ? 'over' : 'paused'
    keys.clear()
    show('overlay', true)
    const hasMap = inCity() && !end && event?.[1] !== 'drift'
    show('district', hasMap)
    $('overlay').classList.toggle('withMap', hasMap)
    if (hasMap) {
      text('legend', mode === 1 ? 'SPEED TRAPS  /  KM/H' : 'RELAY  /  NEXT GATE  0' + (relay.index + 1))
      drawAtlas(
        $('atlas') as HTMLCanvasElement,
        hero.group.position,
        angle,
        traps(),
        mode === 3 ? relay.index : undefined,
      )
    }
    text('title', title)
    const results = ['Top speed  ' + peak + ' km/h', 'Drift  ' + chain.total + ' pts']
    if (mode === 1 && event?.[1] !== 'drift')
      results.push('Traps  ' + traps().filter(Boolean).length + '/' + (event?.[4] ?? route.length))
    if (chain.best > 0) results.push('Best chain  ' + chain.best)
    text('detail', [msg, results.join('  ·  ')].filter(Boolean).join('\n'))
    const showBoard = end && mode === 0 && place > 0 && !raceControl.pits.dsq
    $('overlay').classList.toggle('hasBoard', showBoard)
    show('finishTeam', showBoard)
    show('finishMetrics', showBoard)
    show('finishBoard', showBoard)
    if (showBoard) renderClassification(place)
    renderDialogActions(end, place)
  }

  // Reclassifications repeat the same race against its original totals.
  let rankingBase: ReturnType<typeof rankingSnapshot> | undefined
  function rankingSnapshot() {
    return {
      points: get('f1Points'), matches: get('rankedMatches'), wins: get('rankedWins'),
      best: get('rankedBest'), tier: loadRankedTier(), reward: 0,
    }
  }
  function renderClassification(place: number, revised = false) {
      const fSnap = raceControl.snapshot()
      const pName = fleet[selected].name
      const pMeta = f1TeamMeta[pName] ?? { color: '#33f5ff', drivers: ['YOU'] }
      $('finishTeam').innerHTML = `<span class="ftDot" style="background:${pMeta.color};color:${pMeta.color}"></span><span>${pName}</span>`
      const fmtLap = (s: number | null) => {
        if (!s || !Number.isFinite(s)) return '--:--.--'
        return time(s)
      }
      const f1PtsTable = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
      const selfOnline = onlineRace ? onlinePlayers.find((p) => p.id === net.selfId()) : undefined
      const pTagRaw = (cloudName || driverName() || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()
      const pCode = onlineRace
        ? onlinePlayerLabel(selfOnline, selfOnline?.slot ?? 0)
        : pTagRaw && pTagRaw !== 'DRI' ? pTagRaw : 'YOU'
      const pTyre = tyreCode(fSnap.compound)
      const board: { code: string; color: string; d: number; tyre: string; you: boolean; finishTime?: number; estimated?: boolean }[] = [
        { code: pCode, color: pMeta.color, d: progress.distance, tyre: pTyre, you: true, finishTime: elapsed + penalty },
      ]
      if (onlineRace) {
        for (const rp of onlinePlayers) {
          if (rp.id === net.selfId()) continue
          const carName = fleet.find((c) => c.id === rp.carId)?.name ?? ''
          const meta = f1TeamMeta[carName] ?? { color: '#33f5ff', drivers: ['P'] }
          const snapP = net.traffic.get(rp.id)
          const rTyre = tyreCode(snapP?.compound)
          const rD = rp.finish ? course.length * lapCount : (remoteModels.get(rp.id)?.d ?? 0)
          board.push({
            code: onlinePlayerLabel(rp, rp.slot),
            color: meta.color,
            d: rD,
            tyre: rTyre,
            you: false,
            finishTime: rp.finish || undefined,
          })
        }
        for (let i = 0; i < aiCount; i++) {
          const gridCar = net.grid[i]
          const meta = rivalMeta[i % rivalMeta.length]
          const aiT = tyreCode(gridCar?.compound)
          board.push({
            code: meta.code,
            color: meta.color,
            d: gridCar?.d ?? pitCars[i]?.d ?? 0,
            tyre: aiT,
            you: false,
            finishTime: gridCar?.finish || undefined,
          })
        }
      } else {
        for (let i = 0; i < Math.min(4, aiCount); i++) {
          board.push({
            code: rivalMeta[i].code,
            color: rivalMeta[i].color,
            d: bots[i].d,
            tyre: aiTyre(i),
            finishTime: projectedFinish(course.length * lapCount, elapsed, bots[i]),
            estimated: !bots[i].finish,
            you: false,
          })
        }
        extraBots.forEach((eb, k) => {
          if (eb.active)
            board.push({
              code: rivalMeta[4 + k].code,
              color: rivalMeta[4 + k].color,
              d: eb.d,
              tyre: aiTyre(4+k),
              finishTime: projectedFinish(course.length * lapCount, elapsed, eb),
              estimated: !eb.finish,
              you: false,
            })
        })
      }
      board.sort((a, b) => {
        if (a.finishTime && b.finishTime) return a.finishTime - b.finishTime
        if (a.finishTime) return -1
        if (b.finishTime) return 1
        return b.d - a.d
      })
      // The classified result includes time penalties and the whole grid.
      const playerRow = board.findIndex(row => row.you)
      if (place > 0 && place !== playerRow + 1) board.splice(place - 1, 0, ...board.splice(playerRow, 1))
      const winner = board[0]
      const pIdx = board.findIndex((r) => r.you)
      const earnedPts = f1PtsTable[place - 1] ?? 0
      // Only Ranked Match games count toward profile F1 points, matches, wins, and best finish!
      let totalSeasonPts = get('f1Points')
      let promoBanner = ''
      if (isRankedMatch) {
        const base = rankingBase ??= rankingSnapshot()
        totalSeasonPts = base.points + earnedPts
        set('f1Points', totalSeasonPts)
        set('rankedMatches', base.matches + 1)
        set('rankedWins', base.wins + Number(place === 1))
        set('rankedBest', base.best ? Math.min(base.best, place) : place)
        const curTier = base.tier
        const promoted = checkPromoPass(curTier, totalSeasonPts, place, peak)
        const reward = promoted ? rankedTiers[curTier].rewardCr : 0
        if (reward !== base.reward) {
          profile.credits += reward - base.reward
          base.reward = reward
          saveRankedTier(curTier + Number(promoted))
          hub.save()
        }
        if (promoted) {
          const nextIdx = curTier + 1
          promoBanner =
            lang === 'zh'
              ? `晋级成功 → ${rankedTiers[nextIdx].zhName} (+${cr(reward)})`
              : `PROMOTED → ${rankedTiers[nextIdx].name} (+${cr(reward)})`
        } else if (isPromoReady(curTier, totalSeasonPts)) {
          const t = rankedTiers[curTier]
          promoBanner =
            lang === 'zh'
              ? `晋级赛未达标 · 目标 Top ${t.reqPos} & ${t.reqPeak} km/h`
              : `PROMO READY · TOP ${t.reqPos} & ${t.reqPeak} KM/H`
        }
      }
      if (!revised && fSnap.sessionBest && fSnap.sessionBest > 5 && currentUser && !inCity()) {
        void submitTrackLapRecord({
          trackId: course.id,
          userId: currentUser.id,
          driverName: cloudName || driverName(),
          carName: pName,
          lapTimeSec: fSnap.sessionBest,
        })
      }
      let champResultPts: number | null = null
      if (!revised && championshipRound && !event && !onlineRace && !raceControl.qualifying && !inCity()) {
        const curChamp = loadChampionship(pName, pCode)
        const recorded = recordChampionshipRound(curChamp, {
          trackId: course.id,
          playerTeam: pName,
          playerCode: pCode,
          board: board.map((r) => ({ code: r.code, you: r.you })),
          bestLap: fSnap.sessionBest,
        })
        if (recorded) {
          champResultPts = recorded.result.playerPts
          void persistProfile()
        }
      }
      $('finishMetrics').innerHTML =
        `<div class="fmCard purple"><small>${lang === 'zh' ? '最快单圈' : 'BEST LAP'}</small><strong>${fmtLap(fSnap.sessionBest)}</strong></div>` +
        `<div class="fmCard"><small>${lang === 'zh' ? '最高极速' : 'TOP SPEED'}</small><strong>${peak} KM/H</strong></div>` +
        (isRankedMatch
          ? `<div class="fmCard gold"><small>${lang === 'zh' ? `排位积分 · 总计 ${totalSeasonPts}` : `RANKED PTS · TOTAL ${totalSeasonPts}`}</small><strong>+${earnedPts}</strong></div>`
          : champResultPts !== null
          ? `<div class="fmCard gold"><small>${lang === 'zh' ? '2026 锦标赛积分' : '2026 WDC POINTS'}</small><strong>+${champResultPts}</strong></div>`
          : `<div class="fmCard"><small>${lang === 'zh' ? '人机练习（不计入排位）' : 'VS AI · UNRANKED'}</small><strong>—</strong></div>`) +
        (promoBanner
          ? `<div class="fmCard gold"><small>${lang === 'zh' ? '段位状态' : 'TIER STATUS'}</small><strong>${promoBanner}</strong></div>`
          : '')
      const cap = 10
      const shown =
        board.length <= cap
          ? board.map((r, pos) => ({ ...r, pos }))
          : [
              ...board.slice(0, cap - 1).map((r, pos) => ({ ...r, pos })),
              ...(pIdx >= cap - 1
                ? [{ ...board[pIdx], pos: pIdx }]
                : [{ ...board[cap - 1], pos: cap - 1 }]),
            ]
      const avgSpd = Math.max(progress.distance / Math.max(elapsed, 1), 1)
      const finishAt = (row: typeof winner) =>
        row.finishTime ?? elapsed + Math.max(0, course.length * lapCount - row.d) / avgSpd
      $('finishRows').innerHTML = shown
        .map((r, i) => {
          const estimated = r.estimated || winner.estimated || !r.finishTime || !winner.finishTime
          const gap = r.pos === 0 ? (lang === 'zh' ? '冠军' : 'WINNER')
            : (estimated ? '~+' : '+') + Math.max(0, finishAt(r) - finishAt(winner)).toFixed(2) + 's'
          const pts = f1PtsTable[r.pos] ?? 0
          const cls = `fbRow${r.you ? ' you' : ''}${r.pos < 3 ? ' p' + (r.pos + 1) : ''}`
          return `<div class="${cls}" style="animation-delay:${(i * 0.045).toFixed(3)}s"><span class="fbPos">${r.pos + 1}</span><span class="fbBar" style="background:${r.color}"></span><span class="fbCode">${r.code}</span><span class="fbTyre"><span class="twTyre t-${r.tyre}">${r.tyre}</span></span><span class="fbGap">${gap}</span><span class="fbPts${pts ? ' scored' : ''}">${pts ? '+' + pts : '—'}</span></div>`
        })
        .join('')
      requestAnimationFrame(fitFinishOverlay)
  }
  function renderDialogActions(end: boolean, place: number) {
    text('again', end && onlineRace ? (lang === 'zh' ? '返回主页' : 'HOME') : end ? (lang === 'zh' ? '再来一局' : 'RACE AGAIN') : lang === 'zh' ? '继续比赛' : 'RESUME')
    text('tag', modes[mode].toUpperCase() + (inCity() ? '' : '  /  ' + course.name.toUpperCase()))
    show('backTour', !!event)
    show('receipt', !!event)
    if (event) {
      text('tag', 'TOUR  /  ' + event[0].toUpperCase())
      Object.assign(run, {
        place,
        seconds: elapsed + penalty,
        speed: peak,
        drift: chain.total,
        chain: chain.best,
        traps: visits.filter(Boolean).length,
        gates: relay.index,
        metres: miles,
        escaped: mode === 2 && elapsed >= 60 && caught < 5,
      })
      const award = end && (mode !== 0 || !raceControl.pits.dsq) ? settle(profile, round, run, tourDay) : undefined
      const tasks = goals(event, run)
      if (award) {
        hub.save()
        void persistProfile()
        const { completed, payout, pb, added, unlock, first, base, prize, bonus } = award
        const note = unlock
          ? 'Unlocked · ' + unlock
          : first && round === events.length - 1
            ? 'Champion · 25,000 CR bonus'
            : (pb ? 'New best · ' : '') + (added ? added + ' new ★' : 'Repeat finish')
        const breakdown = ['Purse ' + cr(base)]
        if (award.daily) breakdown.push('Daily ' + cr(award.daily))
        if (prize) breakdown.push('Podium ' + cr(prize))
        if (added) breakdown.push('Stars ' + cr(added * 750))
        if (bonus > added * 750) breakdown.push('Title ' + cr(bonus - added * 750))
        $('receipt').innerHTML = completed
          ? '<b>' +
            tasks.map(([, ok]) => (ok ? '★' : '☆')).join('') +
            ' &nbsp; +' +
            cr(payout) +
            '</b> &nbsp; ' +
            note +
            '<small>' +
            breakdown.join(' · ') +
            '</small>'
          : '<b>Retry</b> · ' + tasks[0][0]
        if (completed && sound && audio && !cooldown) chime(audio, [440, 659, 880])
      } else {
        $('receipt').textContent =
          tasks.map(([label]) => label).join(' · ') +
          '\n' +
          run.clean +
          ' heavy impacts · ' +
          run.reset +
          ' resets'
      }
    }
    show('reset', !end && !onlineRace)
    show('pauseKeys', !end)
    $('again').focus({ preventScroll: true })
  }
  function pause() {
    if (state === 'drive') {
      clearRadio()
      dialog(
        'PAUSED',
        [
          lapCount + (lapCount === 1 ? ' lap' : ' laps') + ' · Reset adds 3s',
          event?.[1] === 'drift'
            ? 'Straighten for 1.35s to bank a chain.'
            : 'Gold marks unvisited traps. Pink marks your car.',
          'Keep patrols 14 m away for 60 seconds.',
          'Follow the arrow · +9s per gate · Reset costs 2s',
        ][mode],
      )
    }
  }
  function resume() {
    if (state === 'paused') {
      state = 'drive'
      show('overlay', false)
      keys.clear()
    }
  }
  const switchCamera = () => (view = (view + 1) % 3)
  $('camera').onclick = switchCamera
  $('recover').onclick = reset
  let queueMode: 'ai' | 'match' = 'ai'
  try {
    if (localStorage.getItem('nr.queueMode') === 'match') queueMode = 'match'
  } catch {}
  let isRankedMatch = false
  let isMenuMatchActive = false
  let localMatchTimer: ReturnType<typeof setInterval> | null = null
  const stopLocalMatch = () => {
    if (localMatchTimer) {
      clearInterval(localMatchTimer)
      localMatchTimer = null
    }
  }
  const syncQueueModeUi = () => {
    const isMatch = mode === 0 && queueMode === 'match'
    show('qualiToggle', mode === 0 && !isMatch)
    const lockedLaps = tierLaps(loadRankedTier())
    $('qModeAi').setAttribute('aria-pressed', String(!isMatch))
    $('qModeMatch').setAttribute('aria-pressed', String(isMatch))
    text('qModeAi', lang === 'zh' ? '人机练习' : 'VS AI')
    text('qModeMatch', lang === 'zh' ? '匹配排位 · 22车' : 'MATCH · 22 GRID')
    text('menuMatchCancel', lang === 'zh' ? '取消' : 'Cancel')
    // Lock Laps & AI count during Ranked Match (laps determined by tier, max 20; track stays selectable!)
    $('lapControl').classList.toggle('isLocked', isMatch)
    $('aiControl').classList.toggle('isLocked', isMatch)
    if (isMatch) {
      text('lapValue', String(lockedLaps))
      ;($('lapMinus') as HTMLButtonElement).disabled = true
      ;($('lapPlus') as HTMLButtonElement).disabled = true
      text('aiValue', '21')
      ;($('aiMinus') as HTMLButtonElement).disabled = true
      ;($('aiPlus') as HTMLButtonElement).disabled = true
    } else {
      syncLapConfig()
      updateAiLabel()
      ;($('aiMinus') as HTMLButtonElement).disabled = aiCount <= 0
      ;($('aiPlus') as HTMLButtonElement).disabled = aiCount >= 19
    }
    if (state === 'menu') {
      syncRaceSummary(isMatch, isMatch ? lockedLaps : lapCount, isMatch ? 21 : aiCount)
      text(
        'start',
        isMatch
          ? (lang === 'zh' ? '开始匹配 →' : 'FIND MATCH →')
          : tr(lang, 'startBtn'),
      )
    }
  }
  $('qModeAi').onclick = () => {
    stopLocalMatch()
    isMenuMatchActive = false
    show('menuMatchBar', false)
    net.cancelMatch()
    queueMode = 'ai'
    try { localStorage.setItem('nr.queueMode', 'ai') } catch {}
    syncQueueModeUi()
  }
  $('qModeMatch').onclick = () => {
    queueMode = 'match'
    try { localStorage.setItem('nr.queueMode', 'match') } catch {}
    syncQueueModeUi()
  }
  function cancelMenuMatch() {
    stopLocalMatch()
    isMenuMatchActive = false
    show('menuMatchBar', false)
    net.cancelMatch()
    syncQueueModeUi()
  }
  $('menuMatchCancel').onclick = cancelMenuMatch
  const beginMenuMatch = () => {
    if (isMenuMatchActive || onlineRace) return
    stopLocalMatch()
    isMenuMatchActive = true
    show('menuMatchBar', true)
    net.connect()
    if (net.connected()) {
      const ok = net.quickMatch(driverName(), fleet[selected].id, garagePaint[selected], choice, weather,tierLaps(loadRankedTier()))
      if (ok) {
        text(
          'menuMatchText',
          lang === 'zh' ? '正在加入匹配队列…（22 车满格）' : 'JOINING 22-CAR QUEUE…',
        )
        return
      }
    }
    // Seamless 18s local countdown fallback: even with 0 real players / offline server, launch 22-car grid with AI!
    let secs = 18
    const paintMsg = () =>
      text(
        'menuMatchText',
        lang === 'zh'
          ? `匹配中：1 玩家 + 21 AI（共 22 车）· ${secs} 秒后发车`
          : `MATCHING: 1P + 21 AI (22 GRID) · ${secs}s`,
      )
    paintMsg()
    localMatchTimer = setInterval(() => {
      secs--
      if (secs <= 0) {
        stopLocalMatch()
        isMenuMatchActive = false
        show('menuMatchBar', false)
        isRankedMatch = true
        savedAI = aiCount
        savedLaps = lapCount
        lapCount = tierLaps(loadRankedTier())
        aiCount = 21
        if (mode === 0 && !event) raceControl.requestQualifying(false)
        start(true)
      } else {
        paintMsg()
      }
    }, 1000)
  }
  $('start').onclick = () => {
    if (onlineRace || isMenuMatchActive) return
    if (mode === 0 && !event && queueMode === 'match') {
      beginMenuMatch()
      return
    }
    isRankedMatch = false
    syncLapConfig()
    if (mode === 0 && !event) raceControl.requestQualifying(qualiCheck.checked)
    start(true)
  }
  $('home').onclick = () => (event ? restoreArcade() : menu())
  $('pause').onclick = pause
  $('map').onclick = () => {
    if (inCity()) pause()
  }
  $('reset').onclick = () => { if (!onlineRace) start() }
  $('again').onclick = () => (state === 'paused' ? resume() : onlineRace ? menu() : start())
  addEventListener('keydown', (e) => {
    if (
      state === 'finished' &&
      !e.altKey &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.isComposing &&
      keys.matches('camera', e.code)
    ) {
      e.preventDefault()
      if (!e.repeat) changeView(1)
      return
    }
    if (state === 'opening' || state === 'grid') {
      if (e.code === 'Space') {
        e.preventDefault()
        if (introStage === 'cars' && !e.repeat) finishFilm()
      }
      return
    }
    if (state !== 'drive' && state !== 'paused') return
    actionInput(keys.press(e, state === 'paused'))
  })
  function actionInput(action?: Action) {
    if (action === 'graphics') {
      const preset = graphics.cycle()
      set('graphics', graphics.mode)
      resize()
      message(lang === 'zh' ? '画质 · ' + ['自动', '性能', '高画质'][graphics.mode] : 'GRAPHICS · ' + preset)
      return
    }
    if(action && state==='drive' && mode===0 && !raceControl.qualifying){
      const selectedTyre=requests[action]
      if(selectedTyre) return book(selectedTyre)
      if(action==='engineer') {
        const stint=raceControl.pits
        message(advice(stint,lang==='zh'))
        radioSpeak('pitQuery',lang,sound,audio,2500,report(stint,lang==='zh'))
        return
      }
    }
    if (action === 'pause') {
      if (state === 'paused') resume()
      else pause()
    } else if (action === 'camera') switchCamera()
    else if (action === 'reset') reset()
    else if (action === 'limiter') {
      if (autoLimit) { autoLimit = false; manualLimit = true; set('manualPit', 1) }
      else manualLimit = !manualLimit
    }
    else if (action === 'upshift') shift(1)
    else if (action === 'downshift') shift(-1)
    else if (action === 'transmission') {
      options(!box.manual, useLine)
      set('manual', Number(box.manual))
      message(box.manual ? (lang === 'zh' ? '手动挡' : 'MANUAL GEARBOX') : (lang === 'zh' ? '自动挡' : 'AUTO GEARBOX'))
    }
    else if (action === 'racingLine' && !inCity()) {
      options(box.manual, !useLine)
      set('hideLine', Number(!useLine))
      message(useLine ? 'RACING LINE ON' : 'RACING LINE OFF')
    }
  }
  function pollPad() {
    if ((state !== 'drive' && state !== 'paused') || !document.hasFocus() || document.querySelector('dialog[open]')) {
      pad.clear()
      return
    }
    let pads: (Gamepad | null)[]
    try {
      pads = navigator.getGamepads?.() ?? []
    } catch {
      // Embedding sites can disallow controllers via Permissions Policy.
      pads = []
    }
    if (pad.sample(pads, action => {
      if (state === 'drive' || action === 'pause') actionInput(action)
    }) && !onlineRace) pause()
  }
  addEventListener('blur', pause)
  addEventListener('focus', () => {
    last = performance.now()
    graphics.reset()
    if (sound && audio && audio.state === 'suspended' && !document.hidden) {
      void audio.resume().catch(() => {})
    }
  })
  let hiddenAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = performance.now()
      pause()
    } else if (hiddenAt > 0) {
      const awaySec = Math.max(0, (performance.now() - hiddenAt) / 1000)
      hiddenAt = 0
      // Loading can continue in the background. Never skip the cars the viewer missed.
      if (state === 'opening' && introStage === 'lights') lightsTime += awaySec
      graphics.reset()
    }
    last = performance.now()
  })
  function syncCarLamps(group: T.Group, lamps: number) {
    let bulbs = group.userData.headBulbs as [T.Sprite, T.Sprite] | undefined
    if (!bulbs) {
      if (lamps <= 0.08) return
      bulbs = [glow('#e1f5ff', 1.25, 0.62), glow('#e1f5ff', 1.25, 0.62)]
      bulbs[0].position.set(-0.24, 0.34, -2.55)
      bulbs[1].position.set(0.24, 0.34, -2.55)
      group.add(bulbs[0], bulbs[1])
      group.userData.headBulbs = bulbs
    }
    const on = lamps > 0.08
    const opacity = Math.min(0.82, lamps * 0.62)
    for (const b of bulbs) {
      b.visible = on
      b.material.opacity = opacity
    }
  }
  function tickBot(i: number) {
    const bot = bots[i]
    if (!bot.model.group.visible) return
    const police = i >= 4
    if (police) {
      const exiting = mode === 0 && progress.distance >= course.length * 0.5
      const gap = progress.distance - bot.d
      const grade = course.profile.grade(bot.d)
      const gravity = (9.81 * grade) / Math.hypot(1, grade)
      const desired = exiting
        ? 18
        : clamp(speed * 0.82 + gap * 0.64 + 1, -26, 81)
      bot.pace += clamp(
        desired * Math.sqrt(gripFactor(sky.wet)) - bot.pace,
        -(28 * brakingFactor(sky.wet) + gravity) * fixed,
        (24 - gravity) * fixed,
      )
      bot.d += bot.pace * fixed
      const playerOff = course.near(hero.group.position.x, hero.group.position.z, progress.distance).offset
      const side = exiting
        ? i === 4
          ? -10.8
          : 10.8
        : clamp(playerOff + (i === 4 ? -3.6 : 3.6), -9, 9)
      bot.side += (side - bot.side) * fixed * (exiting ? 2.8 : 2.6)
      if (exiting && (Math.abs(bot.side) > 8.8 || progress.distance >= course.length * 0.56)) {
        bot.model.group.visible = false
        bot.b.setEnabled(false)
        return
      }
    }
    const p = course.point(bot.d, bot.side)
    if (course.id === 'suzuka') bot.b.collider(0).setCollisionGroups(course.collisionGroups(bot.d))
    bot.b.setNextKinematicTranslation({ x: p.x, y: 0, z: p.z })
    bot.model.group.position.copy(p)
    bot.yawKick *= Math.exp(-fixed * 5.2)
    bot.sideVel *= Math.exp(-fixed * 6.0)
    const heading = course.yaw(bot.d)
    pose(bot.model.group, heading + bot.yawKick, heading, course.laneGrade(bot.d, bot.side))
    for (const wheel of bot.model.wheels) wheel.rotation.x -= (bot.pace * fixed) / 0.37
    if (police) {
      bot.model.red.color.setHex(Math.sin(elapsed * 14) > 0 ? 0xff1240 : 0x65001e)
      bot.model.cyan.color.setHex(Math.sin(elapsed * 14) < 0 ? 0x44ffff : 0x0b2299)
    } else {
      syncCarLamps(bot.model.group, sky.lamps)
      if ('rearLight' in bot.model && typeof bot.model.rearLight === 'function') {
        const lowVis = sky.wet > 0.2 || sky.lamps > 0.08
        const strobe = Math.floor((elapsed + i * 0.17) * 8) % 2 === 0
        bot.model.rearLight(lowVis && strobe, lowVis ? 1.15 : 0.95)
      }
    }
  }
  const rank = () => {
    if (onlineRace) {
      let ahead = 0
      for (const rp of onlinePlayers) {
        if (rp.id === net.selfId()) continue
        const rv = remoteModels.get(rp.id)
        if (rp.finish || (rv && rv.d > progress.distance)) ahead++
      }
      if (aiCount > 0) {
        ahead += rivals.slice(0, Math.min(4, aiCount)).filter((b) => b.d > progress.distance).length
        ahead += extraBots.filter((eb) => eb.active && eb.d > progress.distance).length
      }
      return 1 + ahead
    }
    const base = rivals.slice(0, aiCount).filter((b) => b.d > progress.distance).length
    const extra = extraBots.filter((eb) => eb.active && eb.d > progress.distance).length
    return 1 + base + extra
  }

  function syncOnline(
    dt: number,
    pos: { x: number; z: number },
    spd: number,
    steerVal: number,
    boosted: boolean,
    braking: boolean,
  ) {
    net.stepRemotes(dt)
    net.grid.forEach((frame,i)=>{
      const car = pitCars[i]
      if (!car || i>=aiCount) return
      const kPace = 1 - Math.exp(-dt * 14)
      const kPos = 1 - Math.exp(-dt * 8)
      car.pace += (frame.pace - car.pace) * kPace
      car.d += car.pace * dt
      const errD = frame.d - car.d
      if (Math.abs(errD) > 28) car.d = frame.d
      else car.d += errD * kPos
      car.side += (frame.side - car.side) * kPos
      car.yawKick += (frame.yawKick - car.yawKick) * kPace
      car.finish = frame.finish
      const model = car.model
      model.group.position.copy(course.point(car.d,car.side))
      const heading = course.yaw(car.d)
      pose(model.group,heading+car.yawKick,heading,course.laneGrade(car.d,car.side))
      for (const wheel of model.wheels) wheel.rotation.x -= car.pace*dt/.37
      syncCarLamps(model.group, sky.lamps)
      if ('rearLight' in model && typeof model.rearLight === 'function') {
        const lowVis = sky.wet > 0.2 || sky.lamps > 0.08
        const strobe = Math.floor((elapsed + i * 0.17) * 8) % 2 === 0
        model.rearLight(lowVis && strobe, lowVis ? 1.15 : 0.95)
      }
    })
    for (const rp of onlinePlayers) {
      if (rp.id === net.selfId()) continue
      const rv = remoteModels.get(rp.id)
      if (rv && rp.finish) {
        rv.b.setEnabled(false)
        rv.model.group.visible = false
        rv.d = course.length * lapCount
        continue
      }
      const r = net.remotes.get(rp.id)
      if (!rv || !r) continue
      rv.d = r.d
      rv.model.group.visible = true
      rv.b.setEnabled(true)
      rv.b.setNextKinematicTranslation({ x: r.x, y: 0, z: r.z })
      rv.model.group.position.set(r.x, r.y, r.z)
      if (course.id === 'suzuka') rv.b.collider(0).setCollisionGroups(course.collisionGroups(r.d))
      const road = inCity() ? null : course.near(r.x, r.z, r.d)
      pose(rv.model.group, r.yaw, road?.angle ?? r.yaw, road?.grade ?? 0)
      rv.model.steerFront?.(r.steer)
      rv.model.red.color.setHex(r.brake ? 0xff8787 : 0xff144a)
      for (const e of rv.model.exhaust) e.visible = r.boost && !isFormulaId(rv.carId as Parameters<typeof isFormulaId>[0])
      for (const wheel of rv.model.wheels)
        wheel.rotation.x -= (r.speed * dt) / (rv.carId === 2 ? 0.352 : 0.37)
      syncCarLamps(rv.model.group, sky.lamps)
      if ('rearLight' in rv.model && typeof rv.model.rearLight === 'function') {
        const lowVis = sky.wet > 0.2 || sky.lamps > 0.08
        const strobe = Math.floor(elapsed * 8) % 2 === 0
        rv.model.rearLight(r.brake || (lowVis && strobe), r.brake ? 1.4 : lowVis ? 1.15 : 0.95)
      }
    }
    netSendAt += dt
    if (!net.waiting() && (netSendAt >= 0.033 || progress.finished)) {
      netSendAt = 0
      net.sendState({
        x: pos.x,
        y: surface(pos.x, pos.z),
        z: pos.z,
        yaw: angle,
        speed: spd,
        steer: steerVal,
        boost: boosted,
        brake: braking,
        d: progress.distance,
      })
    }
  }

  function disqualified() {
    raceControl.pits.dsq = true
    line.hide()
    dialog(lang === 'zh' ? '取消比赛资格' : 'DISQUALIFIED',
      lang === 'zh' ? '未在规定圈数内完成处罚' : 'Mandatory pit penalty not served in time',true)
  }
  function finishCircuit(side: number) {
    escort.group.visible=false
    if ('wing' in hero) hero.wing(false)
    if (!onlineRace) {
      elapsed = raceControl.finishTime ?? elapsed
      penalty += raceControl.pits.finish()
      if (raceControl.pits.dsq) return disqualified()
    } else {
      if (!net.result) return
      penalty = net.result.added
      elapsed = net.result.total - penalty
    }
    const total = elapsed + penalty
    const { total: resTotal, place, label } = onlineRace
      ? {
          total,
          place: net.result!.place,
          label: `FINISHED  ·  POS ${net.result!.place} / ${gridSize}`,
        }
      : circuitResult(course, elapsed, penalty, [
          ...rivals.slice(0, aiCount), ...extraBots.filter(eb => eb.active),
        ], lapCount)
    const record = event ? profile.results[round].best / 100 : get(recordKey())
    const best = !onlineRace && (!record || resTotal < record)
    if (!event && !onlineRace && best) set(recordKey(), resTotal)
    const motion = films && !reducedMotion.matches
    cooldown = new CooldownLap(course, progress.distance, side, speed, angle, motion)
    document.body.classList.add('results')
    document.body.classList.toggle('finishMotion', motion)
    document.body.classList.toggle('winner', place === 1)
    if (motion) ribbons.start(cooldown, place === 1)
    lastView = -1
    show('finishViews', true)
    show('lensCut', motion)
    text('shotKey', keys.primary('camera'))
    $('autoViews').setAttribute('aria-pressed', String(cooldown.automatic))
    showView(cooldown)
    show('pause', false)
    show('hud', false)
    show('chequered', true)
    show('finishTime', true)
    show('personalBest', !event && best)
    text('totalTime', time(resTotal))
    text('chequered', place === 1 ? 'RACE WON' : 'RACE FINISHED')
    dialog(label, penalty ? '+' + penalty + 's penalty included' : '', true, place)
    line.hide()
    trails.clear()
    for (const jet of hero.exhaust) jet.visible = false
    hero.red.color.setHex(0xff144a)
    if (sound && audio) chime(audio, place === 1 ? [523, 659, 784, 1046] : [440, 659, 880])
    radioSpeak(place === 1 ? 'win' : 'finish', lang, sound, audio, 2000,
      place === 1 ? undefined : lang === 'zh' ? `方格旗。第${place}名完赛，辛苦了。` : `Chequered flag. That's P ${place}. Bring it home.`)
  }

  function showResults(lap: CooldownLap, dt: number) {
    accumulator += dt
    while (accumulator >= fixed) {
      const seconds = lap.tick(fixed, sky.wet)
      accumulator -= fixed
      if (sky.advance(seconds) && sound) motor?.thunder()
      const d = lap.distance
      const yaw = course.yaw(d)
      hero.group.position.copy(course.point(d, lap.side))
      pose(hero.group, lap.heading, yaw, course.laneGrade(d, lap.side))
      hero.steerFront(clamp(Math.sin(course.yaw(d + 9) - yaw), -1, 1))
      hero.wheels.forEach((wheel, i) => {
        wheel.rotation.x -= (lap.speed * seconds) / (fleet[selected].id === 2 && i < 2 ? 0.352 : 0.37)
      })
      fx.tick(seconds, hero.group, hero.points, 0, 0, sky.wet, lap.speed)
      for (const bot of bots.slice(0, 4)) {
        // Preserve each gap so cars cannot rear-end one another after physics stops.
        bot.d += lap.speed * seconds
        const heading = course.yaw(bot.d)
        bot.model.group.position.copy(course.point(bot.d, bot.side))
        pose(bot.model.group, heading, heading, course.laneGrade(bot.d, bot.side))
        for (const wheel of bot.model.wheels) wheel.rotation.x -= (lap.speed * seconds) / 0.37
      }
    }
    showView(lap)
    lap.frame(camera)
    if (lap.cinematic && lap.age < 9) ribbons.render(lap, dt)
    else ribbons.hide()
    // Keep the tracking camera clear in a photo finish.
    for (const bot of bots.slice(0, 4)) {
      const p = bot.model.group.position
      bot.model.group.visible =
        p.distanceToSquared(camera.position) > 12 &&
        (Math.abs(course.delta(bot.d, lap.distance)) > 5 || Math.abs(bot.side - lap.side) > 2.4)
    }
    world.sky.position.copy(camera.position)
    world.environment(sky, hero.group)
    fx.render(camera)
    if (sound)
      motor?.update(box, false, false, sky, lap.speed, {
        rev: Math.min(0.85, lap.speed / 110),
        distance: camera.position.distanceTo(hero.group.position) + 6,
      })
    renderer.render(scene, camera)
  }
  function step() {
    if (onlineRace && net.waiting()) { message('RECONNECTING…'); return }
    const before = Math.ceil(-clock)
    clock += fixed
    if (before > 0 && before <= 3 && Math.ceil(-clock) !== before && sound && audio)
      chime(audio, [before === 1 ? 880 : 440])
    if (clock < 0) {
      if (key('throttle') && key('brake')) {
        jumpHold = 0
        launchCharge = Math.min(1, launchCharge + fixed * 0.58)
        hero.red.color.setHex(0xff8787)
        for (let wi = 2; wi < hero.wheels.length; wi++) hero.wheels[wi].rotation.x -= fixed * (18 + 20 * launchCharge)
        fx.tick(fixed, hero.group, hero.points, 14 * launchCharge, 0, sky.wet, 24)
        box.rpm = box.engine.idle + (box.engine.red - box.engine.idle) * (0.4 + 0.58 * launchCharge)
        warning =
          launchCharge >= 0.85
            ? lang === 'zh'
              ? '弹射就绪！'
              : 'LAUNCH READY!'
            : (lang === 'zh' ? '烧胎蓄力  ' : 'BURNOUT  ') + Math.round(launchCharge * 100) + '%'
      } else {
        launchCharge = Math.max(0, launchCharge - fixed * 0.35)
        hero.red.color.setHex(0xff144a)
        if (launchCharge < 0.05) warning = ''
        // Real Jump Start rule with fair burnout grace: only triggers if throttle is held ALONE
        // continuously (0.28s normally, 0.42s while releasing from burnout) during 3-2-1 lights.
        if (
          mode === 0 &&
          !onlineRace &&
          clock >= -3 &&
          clock < -0.15 &&
          key('throttle') &&
          !key('brake') &&
          !jumpStartFlag
        ) {
          jumpHold += fixed
          const grace = launchCharge > 0.08 ? 0.42 : 0.28
          if (jumpHold >= grace) {
            jumpStartFlag = true
            if (raceControl.qualifying) penalty += 5
            else raceControl.pits.give('five','JUMP START')
            body.setLinvel({ x: Math.sin(angle) * 7.5, y: 0, z: -Math.cos(angle) * 7.5 }, true)
            showFiaBanner(
              'pen',
              '+5S',
              lang === 'zh' ? '抢跑犯规 · 罚时 +5 秒' : 'JUMP START · +5s PENALTY',
              3.6,
            )
            if (sound && audio) chime(audio, [220, 165])
          }
        } else {
          jumpHold = 0
        }
      }
      // Pre-race AI grid burnouts: rear tyres spin, rear strobes flash, white smoke rises!
      if (mode === 0 && !onlineRace) {
        const isF1Grid = isFormulaId(fleet[selected].id)
        const doEmit = (burnoutSpawn -= fixed) <= 0
        if (doEmit) burnoutSpawn = 0.075
        const burnCar = (
          vis: { group: T.Group; wheels: T.Object3D[]; rearLight?: (on: boolean, brightness?: number) => void },
          idx: number,
        ) => {
          const rev = 0.45 + 0.55 * Math.max(0, Math.sin(clock * 2.8 + idx * 1.45))
          for (let wi = 2; wi < vis.wheels.length; wi++) {
            vis.wheels[wi].rotation.x -= fixed * (16 + 24 * rev)
          }
          if (typeof vis.rearLight === 'function') {
            vis.rearLight(Math.floor((clock + idx * 0.17) * 9) % 2 === 0, 1.1)
          }
          if (doEmit && rev > 0.52) {
            const pos = vis.group.position
            const distSq = pos.distanceToSquared(hero.group.position)
            if (distSq < 3600) {
              emitAiSmoke(pos.x, pos.y, pos.z, vis.group.rotation.y, idx % 2 ? -0.82 : 0.82)
            }
          }
        }
        for (let i = 0; i < Math.min(4, aiCount); i++) {
          if (bots[i].model.group.visible) burnCar(bots[i].model, i)
        }
        extraBots.forEach((eb, k) => {
          if (!eb.active) return
          const vis = isF1Grid ? eb.model : extraSportModels[k]
          burnCar(vis, 4 + k)
        })
        tickAiSmoke(fixed)
      }
      return
    }
    tickAiSmoke(fixed)
    if (before > 0 && clock >= 0) {
      if (mode === 0 && !raceControl.qualifying && !jumpStartFlag) {
        reactionArmed = true
        reactionRecorded = false
        goAtClock = clock
      }
      if (launchCharge >= 0.4) {
        launchBoost = 1.65 * launchCharge
        message(lang === 'zh' ? '弹射起步！' : 'LAUNCH BOOST!', [523, 659, 880, 1046])
        if (!raceControl.qualifying) radioSpeak('launch', lang, sound, audio, 2000)
      } else {
        if (!raceControl.qualifying) radioSpeak('start', lang, sound, audio, 2000)
      }
      launchCharge = 0
    }
    if (reactionArmed && !reactionRecorded && clock >= goAtClock) {
      if (key('throttle')) {
        reactionRecorded = true
        reactionArmed = false
        const rt = Math.max(0.05, clock - goAtClock)
        const rtStr = rt.toFixed(2) + 's'
        if (rt <= 0.25) {
          launchBoost = Math.max(launchBoost, 0.95)
          showFiaBanner(
            'bw',
            rtStr,
            lang === 'zh' ? `完美起步反应 · ${rtStr}` : `PERFECT START · ${rtStr}`,
            2.6,
          )
          if (sound && audio) chime(audio, [587, 880, 1175])
        } else if (rt <= 0.45) {
          launchBoost = Math.max(launchBoost, 0.42)
          showFiaBanner(
            'bw',
            rtStr,
            lang === 'zh' ? `优秀起步反应 · ${rtStr}` : `GOOD START · ${rtStr}`,
            2.4,
          )
        } else if (rt <= 2.5) {
          showFiaBanner(
            'warn',
            rtStr,
            lang === 'zh' ? `起步反应时间 · ${rtStr}` : `REACTION TIME · ${rtStr}`,
            2.2,
          )
        }
      } else if (clock - goAtClock > 2.5) {
        reactionArmed = false
      }
    }
    if (launchBoost > 0) launchBoost = Math.max(0, launchBoost - fixed)
    elapsed += fixed
    if (sky.advance(fixed) && sound) motor?.thunder()
    const p = body.translation(),
      road = inCity() ? null : course.near(p.x, p.z, progress.distance)
    if (course.id === 'suzuka') body.collider(0).setCollisionGroups(course.collisionGroups(progress.distance))
    const pit = raceControl.pits
    const s = station(progress.distance,course.length)
    const gp=mode===0 && !raceControl.qualifying
    const water=gp && road ? waterAt(course,progress.distance,road.offset,sky.wet,sky.air.rain):sky.wet
    const future=sky.forecast
    prepare(pit,future,stewards.state.phase)
    // Only revise a call the engineer made, never a driver's manual choice.
    if (autoTyre && (!pit.requested || !pit.canChoose)) autoTyre = null
    if (gp && road && stewards.state.phase!=='red' && (pit.autoBox || autoTyre)) {
      const tyre = pit.recommended
      if (tyre !== pit.requested) book(tyre,true)
    }
    const assisted = mode === 0 && road && guiding(pit,s,road.offset)
    const servicing = pit.locked || (onlineRace && (net.waiting() || progress.finished))
    const mine: Traffic = {d:progress.distance,side:road?.offset ?? 0,pace:speed,team:pit.team,held:pit.locked,merging:pit.merging||!!assisted}
    const carsAI = pitCars
    const pitField: Traffic[] = onlineRace ? [...net.traffic.values(), ...net.grid] : pitDrivers.map(({run,routing},i) => {
      const {d,side,pace} = carsAI[i]
      return {d,side,pace,team:run.team,held:run.locked,merging:routing,done:!!carsAI[i].finish}
    })
    const neighbors = surroundings(mine,pitField,course.length,pit.layout)
    pitField.push(mine)
    if(gp && !onlineRace) stewards.advance(fixed,course,pitField,sky.wet,weather===9)
    if(onlineRace && stewards.state.phase!=='green'){
      const s=stewards.state
      s.left=Math.max(0,s.left-fixed)
      if(s.phase==='sc'||s.phase==='restart') s.safetyD+=fixed*(s.phase==='restart'?44:s.pace)
    }
    const nextFlag=gp?stewards.flag(course,mine,pitField):'green'
    if(gp && !onlineRace && orderCheck.check(nextFlag,mine,pitField)) pit.give('five','PASS UNDER YELLOW')
    if(nextFlag!==flag){
      flagCall=nextFlag==='green' && flag==='blue'?null:nextFlag
      flag=nextFlag
      if(flagCall) showFiaBanner('warn',flags[flag][lang==='zh'?1:0],calls[flag][lang==='zh'?1:0])
    }
    paceCar()
    const red=flag==='red'
    if(red) elapsed-=fixed
    const caution=flag!=='green' && flag!=='blue'
    const limit=gp?stewards.limit(course,mine,pitField):Infinity
    const botLimits=pitDrivers.map((_,i)=>stewards.limit(course,pitField[i],pitField,true))
    const controlled = pitDrivers.map((driver,i) => {
      const car=carsAI[i]
      prepare(driver.run,future,stewards.state.phase)
      const managed = driver.tick(car,pitField[i],pitField,fixed,sky.wet,elapsed,
        waterAt(course,car.d,car.side,sky.wet,sky.air.rain),red)
      if (managed && driver.run.locked) pitField[i].held = true
      return managed
    })
    world.pitSignal(pit,pitField.filter(v=>v.held).map(v=>v.team))
    if (servicing) body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    const manualThrottle = !red && !servicing && key('throttle')
    // Touch devices use both pedals while turning in timed drift events.
    const driftPedals = event?.[1] === 'drift' && manualThrottle && key('brake') &&
      (key('left') || key('right') || !!pad.steer)
    const manualBrake = !red && !servicing && key('brake') && !driftPedals
    const input = servicing || red ? 0 : keys.down('right') || keys.down('left')
      ? Number(keys.down('right')) - Number(keys.down('left')) : pad.steer
    const previousAngle = angle
    const velocity = body.linvel()
    const curSpeed = Math.hypot(velocity.x, velocity.z)
    const tyreGrip = raceControl.grip(water)
    const waterSlip = mode === 0 && !assisted ? pit.aquaplaning(water,curSpeed) : 0
    const forward = velocity.x * Math.sin(angle) - velocity.z * Math.cos(angle)
    if (autoBrakeEnabled && mode === 0 && !inCity() && !red && !servicing && !assisted && !manualBrake) {
      brakeAssist.step(fixed, course, progress.distance, forward, isFormulaId(fleet[selected].id),
        water, tyreGrip, waterSlip, cfg.brakes)
    } else brakeAssist.reset()
    const brake = manualBrake || brakeAssist.pressure > 0
    const throttle = manualThrottle && !brake && brakeAssist.throttleScale > 0
    // Keep boost from fighting a braking or pit command.
    const allowBoost = brakeAssist.throttleScale === 1 && !red && !caution && !pit.puncture && !servicing && !assisted && !brake
    const nitro = allowBoost && key('nitro')
    if (!nitro || fuel >= 15) waitingForRefill = false
    const boosted = (allowBoost && launchBoost > 0 && throttle) ||
      (nitro && !waitingForRefill && fuel > 0 && forward > 3)
    let speedGain = 0
    if (mode === 0 && !onlineRace && road && !raceControl.qualifying) {
      const aligned = Math.cos(angle - road.angle)
      const pace = velocity.x * Math.sin(road.angle) - velocity.z * Math.cos(road.angle)
      const player = { d: progress.distance, side: road.offset, pace: Math.max(0, pace) }
      speedGain = raceControl.field.step(
        course,
        rivals.slice(0, aiCount),
        player,
        fixed,
        elapsed,
        sky.wet,
        event ? paceFor(round) : isFormulaId(fleet[selected].id) ? 1 : 1.18,
        !caution && !assisted && !pit.puncture && throttle && !brake && !key('drift') && aligned > 0.96,
        lapCount, controlled, pitDrivers.slice(0,4).map(driver => driver.run.botPace(driver.run.localWater)),botLimits,
        pitCars.slice(4, aiCount),
        {
          formula: isFormulaId(fleet[selected].id),
          water: pitDrivers.slice(0, 4).map(driver => driver.run.localWater),
          penalty: i => pitDrivers[i]?.run.finish() ?? 0,
        },
      )
    }
    const pop = box.tick(fixed, forward, throttle, boosted, handling.wheelspin)
    if ('wing' in hero) hero.wing(raceControl.field.overtaking.player.drs === 'open', fixed)
    if (pop && sound) motor?.pop()
    const motion = handling.step(
      fixed,
      cfg,
      angle,
      velocity,
      {
        turn: input,
        throttle,
        brake,
        brakeAmount: keys.down('brake') ? 1 : pad.brake,
        handbrake: !assisted && (inCity() || !isFormulaId(fleet[selected].id)) &&
          (key('drift') || driftPedals),
        nitro: boosted,
        assistPressure: brakeAssist.pressure,
      },
      assisted && road ? {...road, offset:0} : road,
      box,
      water,
      tyreGrip,
      (caution?0:speedGain) + (mode === 0 && !assisted ? pit.paceBonus(water) : 0),
      waterSlip, pit.power * brakeAssist.throttleScale * (throttle && !keys.down('throttle') && !boosted ? pad.throttle : 1),
    )
    if (mode === 0 && road) guidePit(pit,s,road.offset,road.angle,curSpeed,motion,input,
      fixed,autoLimit,manualLimit,neighbors)
    const cap=Math.min(limit,pit.puncture?23:Infinity)
    const velocityLimit=red?0:Math.max(cap,curSpeed-fixed*28)
    const magnitude=Math.hypot(motion.x,motion.z)
    if(magnitude>velocityLimit){
      motion.x*=velocityLimit/magnitude
      motion.z*=velocityLimit/magnitude
    }
    if (servicing || red) { motion.x = motion.z = 0; motion.angle = angle }
    const { along, side, slip } = motion
    angle = motion.angle
    boost = motion.boost
    if (launchBoost <= 0)
      fuel = clamp(fuel + fixed * (boost ? -28 : slip > 3 ? cfg.refill : 3), 0, cfg.capacity)
    if (fuel === 0) waitingForRefill = true
    body.setLinvel({ x: motion.x, y: 0, z: motion.z }, true)
    if (!onlineRace) {
      bots.forEach((_, i) => tickBot(i))
      const isF1Grid = mode === 0 && isFormulaId(fleet[selected].id)
      // Snapshot the full field after the lead pack's single physics update.
      const pRoad = inCity() ? null : course.near(p.x, p.z, progress.distance)
      const trafficList: TrafficSnap[] = []
      const trafficRefs: { kind: 'player' | 'bot' | 'extra'; idx: number }[] = []
      trafficList.push({ d: progress.distance, side: pRoad?.offset ?? 0, pace: speed })
      trafficRefs.push({ kind: 'player', idx: -1 })
      for (let i = 0; i < Math.min(4, aiCount); i++) {
        if (bots[i].model.group.visible) {
          trafficList.push({ d: bots[i].d, side: bots[i].side, pace: bots[i].pace })
          trafficRefs.push({ kind: 'bot', idx: i })
        }
      }
      extraBots.forEach((eb, k) => {
        if (eb.active) {
          trafficList.push({ d: eb.d, side: eb.side, pace: eb.pace })
          trafficRefs.push({ kind: 'extra', idx: k })
        }
      })
      extraBots.forEach((eb, k) => {
        if (!eb.active) return
        const grade = course.profile.grade(eb.d)
        const gravity = (9.81 * grade) / Math.hypot(1, grade)
        const localWet=pitDrivers[k+4]?.run.localWater??sky.wet
        const wetGrip = Math.sqrt(gripFactor(localWet))
        let desired = isF1Grid
          ? (f1Pace(course, eb.d, 4 + k) - gravity * 1.4) * (event ? paceFor(round) : 1)
          : course.pace(eb.d, k % 4) * (1.12 + (k % 5) * 0.032) * (event ? paceFor(round) : 1) - gravity * 1.5
        if (!controlled[k+4]) {
          desired *= pitDrivers[k+4]?.run.botPace(localWet) ?? 1
          const selfTIdx = trafficRefs.findIndex((r) => r.kind === 'extra' && r.idx === k)
          const speedCap = computeBotTactics(course, eb, k, trafficList, selfTIdx, fixed, localWet)
          if (Number.isFinite(speedCap)) desired = Math.min(desired, speedCap)
          eb.pace += clamp(
            desired * wetGrip - eb.pace,
            -((isF1Grid ? 32 : 26) * brakingFactor(localWet) + gravity) * fixed,
            ((isF1Grid ? 31 : 22) - gravity) * fixed,
          )
          eb.pace=Math.min(eb.pace,botLimits[k+4]??Infinity)
          eb.d += eb.pace * fixed
          if (!eb.finish && eb.d >= course.length * lapCount)
            eb.finish = elapsed - (eb.d - course.length * lapCount) / Math.max(eb.pace, 1) + (pitDrivers[k+4]?.run.finish() ?? 0)
        }
        const vis = isF1Grid ? eb.model : extraSportModels[k]
        const ep = course.point(eb.d, eb.side)
        vis.group.position.copy(ep)
        const heading = course.yaw(eb.d)
        pose(vis.group, heading + eb.yawKick + clamp(eb.sideVel * 0.025, -0.14, 0.14), heading, course.laneGrade(eb.d, eb.side))
        for (const wheel of vis.wheels) wheel.rotation.x -= (eb.pace * fixed) / 0.37
        syncCarLamps(vis.group, sky.lamps)
        if ('rearLight' in vis && typeof vis.rearLight === 'function') {
          const lowVis = sky.wet > 0.2 || sky.lamps > 0.08
          const strobe = Math.floor((elapsed + k * 0.13) * 8) % 2 === 0
          const showStrobe = (lowVis || eb.pace < desired - 2) && strobe
          vis.rearLight(showStrobe, lowVis ? 1.2 : 0.95)
        }
      })
      // AI-to-AI solid collision is intentionally disabled so packs race cleanly;
      // solid collisions remain active between the player and AI / real online players.
    }
    physics.step()
    // Solid oriented-box (SAT) F1 car-to-car collision between player and all 19 AI cars.
    let carHitStrength = 0
    let carHitNx = 0
    let carHitNz = 0
    // Solo contacts use the current road plane. Online opponents already use Rapier.
    if (gp && !onlineRace && !assisted && !caution && elapsed>1) {
      const pq = body.translation()
      const pv = body.linvel()
      let px = pq.x,
        pz = pq.z,
        pvx = pv.x,
        pvz = pv.z
      let collided = false
      const isF1Grid = isFormulaId(fleet[selected].id)
      const collideWithAI = (
        ai: {
          d: number
          side: number
          pace: number
          sideVel: number
          yawKick: number
        },
        visGroup: T.Group,
        index:number,
      ) => {
        if(controlled[index] || Math.abs(course.delta(ai.d,progress.distance))>8) return
        const ax = visGroup.position.x
        const az = visGroup.position.z
        const ayaw = course.yaw(ai.d)
        const aFx = Math.sin(ayaw),
          aFz = -Math.cos(ayaw)
        const aRx = Math.cos(ayaw),
          aRz = Math.sin(ayaw)
        const avx = aFx * ai.pace + aRx * ai.sideVel
        const avz = aFz * ai.pace + aRz * ai.sideVel
        const hit = testF1Collision(px, pz, -angle, pvx, pvz, ax, az, -ayaw, avx, avz)
        if (!hit) return
        if(hit.closing>8) pitDrivers[index]?.run.impact(hit.closing,+(hit.nx*aFx+hit.nz*aFz>0))
        collided = true
        // Smooth glancing separation: bias slightly toward the track lateral axis
        // so high-speed corner clips slide past instead of stopping dead like a wall.
        const rawFwd = hit.nx * aFx + hit.nz * aFz
        const rawLat = hit.nx * aRx + hit.nz * aRz
        const latSign = Math.sign(rawLat) || Math.sign((px - ax) * aRx + (pz - az) * aRz) || 1
        let nx = hit.nx
        let nz = hit.nz
        // If clipping a car predominantly side-on or near corner, deflect sideways.
        if (Math.abs(rawFwd) > 0.45 && Math.abs(rawLat) < 0.72) {
          nx = rawLat * 0.55 * aRx + latSign * 0.78 * aRx + rawFwd * 0.25 * aFx
          nz = rawLat * 0.55 * aRz + latSign * 0.78 * aRz + rawFwd * 0.25 * aFz
          const nLen = Math.hypot(nx, nz) || 1
          nx /= nLen
          nz /= nLen
        }
        // Bounded smooth positional separation (never teleports cars abruptly).
        const maxSep = Math.min(hit.depth, 0.36)
        const sepP = maxSep * 0.52
        const sepA = maxSep * 0.48
        px += nx * sepP
        pz += nz * sepP
        // Project AI separation onto track forward (d) and lateral (side).
        const pushAx = -nx * sepA
        const pushAz = -nz * sepA
        ai.d += (pushAx * aFx + pushAz * aFz) * 0.65
        ai.side = clamp(ai.side + (pushAx * aRx + pushAz * aRz), -7.4, 7.4)
        // Smooth momentum-preserving shunt (capped so you never stop dead from 300 km/h).
        const jLat = clamp(Math.max(hit.impulse, 0.45) * 0.75, 0.35, 3.6)
        const jFwd = clamp(hit.closing * 0.08, 0, 2.8)
        const jFx = -(Math.sign(pvx * aFx + pvz * aFz - ai.pace) || 1) * jFwd
        pvx += nx * jLat + aFx * jFx
        pvz += nz * jLat + aFz * jFx
        // Transfer forward energy to the car ahead when bumping from behind.
        const impAx = -nx * jLat * 0.9 - aFx * jFx * 1.1
        const impAz = -nz * jLat * 0.9 - aFz * jFx * 1.1
        ai.pace = Math.max(0, ai.pace + clamp(impAx * aFx + impAz * aFz, -3.5, 4.8))
        ai.sideVel += clamp((impAx * aRx + impAz * aRz) * 0.95, -4.5, 4.5)
        // Very light wheel-to-wheel scrubbing (1.8% per frame max, never 16%!).
        const tx = -nz,
          tz = nx
        const relT = (pvx - avx) * tx + (pvz - avz) * tz
        const scrub = clamp(relT * 0.018, -0.55, 0.55)
        pvx -= tx * scrub
        pvz -= tz * scrub
        // Subtle chassis yaw deflection (keeps car controllable after side contact).
        ai.yawKick = clamp(ai.yawKick - latSign * clamp(hit.closing * 0.008, 0.012, 0.085), -0.18, 0.18)
        angle += latSign * clamp(hit.closing * 0.002, 0.001, 0.014)
        // Update AI visual position immediately to avoid one-frame overlap.
        const np = course.point(ai.d, ai.side)
        visGroup.position.copy(np)
        pose(visGroup, ayaw + ai.yawKick + clamp(ai.sideVel * 0.025, -0.14, 0.14), ayaw, course.laneGrade(ai.d, ai.side))
        if (hit.closing > carHitStrength) {
          carHitStrength = hit.closing
          carHitNx = nx
          carHitNz = nz
        }
      }
      for (let i = 0; i < Math.min(4, aiCount); i++) {
        if (bots[i].model.group.visible) collideWithAI(bots[i], bots[i].model.group,i)
      }
      extraBots.forEach((eb, k) => {
        if (!eb.active) return
        const vis = isF1Grid ? eb.model : extraSportModels[k]
        collideWithAI(eb, vis.group,k+4)
      })
      if (collided) {
        body.setTranslation({ x: px, y: 0, z: pz }, true)
        body.setLinvel({ x: pvx, y: 0, z: pvz }, true)
      }
    }
    const q = body.translation(),
      n = inCity() ? null : course.near(q.x, q.z, progress.distance)
    const at = n ? station(n.d, course.length) : 0
    const apron = mode === 0 && n && insideRoad(at,n.offset,pit.layout)
    if (n && mode === 0 && (!pit.legal(progress.distance+course.delta(n.d,progress.distance),n.offset)
        || ((servicing || red) && (p.x !== q.x || p.z !== q.z)))) {
      body.setTranslation(p,true)
      body.setLinvel({x:0,y:0,z:0},true)
      if (!red && !servicing && !onlineRace) pit.violation('PIT LINE')
      if (!red && !servicing && onlineRace) net.sendState({
        x:q.x,y:n.height,z:q.z,speed,yaw:angle,d:progress.distance,boost:false,brake:true,steer:0,
      })
      if (!servicing && !red) return
      q.x=p.x; q.z=p.z
      Object.assign(n,road)
    }
    if ((n && Math.abs(n.offset) > 12 && !apron) || !Number.isFinite(q.x + q.z)) {
      reset()
      return
    }
    if (n) progress.update(n.d)
    if (n && mode === 0) {
      const prev = pit.stage, limited = pit.limited
      const v = body.linvel(), measured = Math.hypot(v.x,v.z)
      if (onlineRace) {
        // Force a sample at the limiter line before the assisted speed cap takes effect.
        if (pit.active && !limited && pit.s < -pit.layout.limitIn && at >= -pit.layout.limitIn) netSendAt = .033
        syncOnline(fixed,q,measured,handling.steer,boosted,!!brake)
      }
      // Online movement is predicted, but only the server can advance a locked timer.
      if (!red && (!onlineRace || !pit.locked)) pit.step(onlineRace ? 0 : fixed,progress.distance,n.offset,measured,neighbors,
        {steer:handling.steer,brake:!!brake,wet:sky.wet,localWater:water,slip})
      if (limited && !pit.limited) manualLimit = false
      if (pit.limited && autoLimit && measured > pit.limit/3.6) {
        const scale = pit.limit / (3.6*measured)
        body.setLinvel({ x:v.x*scale, y:0, z:v.z*scale },true)
      }
      if (sound && audio && prev !== pit.stage) {
        if (pit.locked && prev === 'APPROACHING_BOX') chime(audio,[490,330])
        if (pit.stage === 'PIT_LIMITED' && pit.stopped) chime(audio,[690,990])
      }
      pitAudio.update(pit, sound && !document.hidden ? audio : undefined)
      if (pit.dsq && !onlineRace) return disqualified()
    }
    const excursion = mode === 0 && n && trackLimits.crossed(course, n, q, angle, hero)
    const outside = excursion && !onlineRace && !apron && !pit.active
    if (trackLimits.offTrack && !apron && !pit.active) raceControl.invalidateLap()
    if (n && raceControl.update(elapsed, progress.distance, n.offset, angle, penalty)) {
      start()
      accumulator = fixed // The outer loop consumes this step after the grid reset.
      return
    }
    hero.steerFront(handling.steer)
    // One warning per excursion in solo GP, even for a long or low-speed cut.
    if (outside) {
      trackLimitCount++
      if (trackLimitCount <= 2) {
        showFiaBanner(
          'warn',
          trackLimitCount + '/3',
          lang === 'zh'
            ? '超出赛道边界 · 警告 ' + trackLimitCount + '/3'
            : 'TRACK LIMITS · WARNING ' + trackLimitCount + '/3',
          2.6,
        )
      } else if (trackLimitCount === 3) {
        showFiaBanner(
          'bw',
          lang === 'zh' ? '黑白旗' : 'B/W FLAG',
          lang === 'zh'
            ? '赛道限制最终警告 (3/3)'
            : 'BLACK & WHITE FLAG · FINAL WARNING (3/3)',
          3.2,
        )
        if (sound && audio) chime(audio, [330, 260])
      } else {
        if (raceControl.qualifying) penalty += 5
        else raceControl.pits.give('five','TRACK LIMITS')
        showFiaBanner(
          'pen',
          '+5S',
          lang === 'zh'
            ? '超出赛道边界 · 罚时 +5 秒'
            : 'TRACK LIMITS · +5s PENALTY',
          3.4,
        )
        if (sound && audio) chime(audio, [220, 165])
      }
    }
    if (fiaBannerUntil && performance.now() > fiaBannerUntil) {
      fiaBannerUntil = 0
      show('fiaBanner', false)
    }
    speed = Math.hypot(body.linvel().x, body.linvel().z)
    peak = Math.max(peak, Math.round(speed * 3.6))
    const loss=Math.max(0,Math.hypot(motion.x,motion.z)-speed,carHitStrength)
    const impact = !red && !assisted && loss>6
    if(impact && gp && !onlineRace && pit.impact(loss,carHitStrength>4 ? Math.max(0,carHitNz*Math.cos(angle)-carHitNx*Math.sin(angle)) : Math.abs(Math.sin(angle-(road?.angle??angle)))))
      stewards.report(progress.distance,loss)
    const score = chain.update(fixed, slip, impact)
    hero.group.position.set(q.x, n?.height ?? 0, q.z)
    if (impact && elapsed > impactUntil) {
      run.clean++
      impactUntil = elapsed + 0.28
      const after = body.linvel()
      if (carHitStrength > 4.2) {
        fx.impact(hero.group.position, -carHitNx * carHitStrength, -carHitNz * carHitStrength)
      } else {
        fx.impact(hero.group.position, motion.x - after.x, motion.z - after.z)
      }
      message(score < 0 ? 'CHAIN LOST' : carHitStrength > 4.2 ? 'CONTACT' : 'IMPACT', [98, 56])
    } else if (score > 0) {
      const best = get('drift')
      if (score > best) set('drift', score)
      message((score > best ? 'BEST DRIFT  +' : 'DRIFT  +') + score, [590, 880])
    }
    if (!impact && (boost || slip > 3))
      trails.emit(p.x, p.z, previousAngle, q.x, q.z, angle, boost, hero.points, surface)
    miles += speed * fixed
    const f1Car = isFormulaId(fleet[selected].id)
    const onKerb = !!n && Math.abs(n.offset) > 8.6
    if (impact || (onKerb && n && Math.abs(n.offset) < 10.6 && speed > 18 && !pit.active)) {
      pad.pulse(impact, performance.now())
    }
    const skidActive =
      f1Car &&
      speed > 56 &&
      (onKerb || Math.abs(n?.grade ?? 0) > 0.025 || (speed > 72 && Math.sin(elapsed * 19) > 0.45))
    pose(hero.group, angle, n?.angle ?? angle, n?.grade ?? 0, handling.roll, handling.pitch)
    fx.tick(fixed, hero.group, hero.points, impact ? 0 : slip, box.flash, sky.wet, speed, brake, skidActive, hero.wheels)
    // Authentic F1 ~4 Hz flashing rear strobe under braking, ERS harvest/lift, or rain
    const strobeOn = Math.floor(elapsed * (brake ? 11 : 8)) % 2 === 0
    const lowVis = sky.wet > 0.2 || sky.lamps > 0.08
    const wantStrobe = brake || lowVis || (!throttle && speed > 18) || fuel < cfg.capacity * 0.98
    hero.red.color.setHex(brake ? (strobeOn ? 0xff4d6d : 0x5c0018) : wantStrobe && strobeOn ? 0xff144a : 0x2a000b)
    if ('rearLight' in hero && typeof hero.rearLight === 'function') {
      hero.rearLight(wantStrobe && (brake || strobeOn), brake ? 1.45 : lowVis ? 1.15 : 0.85)
    }
    for (const e of hero.exhaust) e.visible = boost && !f1Car
    hero.wheels.forEach((wheel, i) => {
      const radius = fleet[selected].id === 2 && i < 2 ? 0.352 : 0.37
      wheel.rotation.x -= (along * fixed * (i < 2 ? 1 : 1 + handling.wheelspin)) / radius
    })
    warning =
      n && Math.cos(n.angle - angle) < -0.4
        ? 'WRONG WAY'
        : slip > 3
          ? 'DRIFT + NITRO'
          : boost
            ? 'NITRO'
            : ''
    if (mode === 0 && progress.finished && n) finishCircuit(n.offset)
    if (mode === 3) {
      if (relay.update(fixed, q.x, q.z)) {
        gates(relay.index)
        fuel = Math.min(cfg.capacity, fuel + 32)
        if (relay.finished) {
          const best = event ? profile.results[round].best / 100 : get('relay')
          const total = elapsed + penalty
          if (!event && (!best || total < best)) set('relay', total)
          if (!event && audio && sound) chime(audio, [523, 659, 784, 1046])
          dialog(
            'FINISH',
            time(total) +
              (penalty ? '  ·  +' + penalty + 's included' : '') +
              (!event && (!best || total < best) ? '  ·  New best time' : ''),
            true,
          )
        } else message('GATE  +' + extension + 's  ·  NITRO +32', [659, 988])
      } else if (!relay.left) {
        dialog("TIME'S UP", relay.index + ' / ' + route.length + ' gates cleared', true)
      }
    }
    if (mode === 1 && event?.[1] !== 'drift')
      route.forEach((g, i) => {
        if (!crosses(g, p.x, p.z, q.x, q.z)) return
        const kmh = Math.round(speed * 3.6)
        if (kmh < 1) return
        if (event) {
          if (!visits[i]) message('TRAP 0' + (i + 1) + '  ·  ' + kmh + ' KM/H', [785, 988])
          visits[i] = Math.max(visits[i], kmh)
          return
        }
        const pb = kmh > trapBests[i]
        if (pb) {
          trapBests[i] = kmh
          set('trap.' + i, kmh)
        }
        message(
          'TRAP 0' + (i + 1) + '  ·  ' + kmh + ' KM/H' + (pb ? '  ★ BEST' : '  /  ' + trapBests[i]),
          [785, 988, 1175],
        )
      })
    if (event && (event[1] === 'drift' || event[1] === 'traps')) {
      const drift = event[1] === 'drift'
      const points = drift ? chain.total : visits.filter(Boolean).length
      const done = points >= event[4]
      if (elapsed >= durationFor[event[1]] || (!drift && done)) {
        dialog(
          done ? 'CLEAR' : "TIME'S UP",
          time(elapsed) + ' · ' + (drift ? points + ' pts' : points + ' traps'),
          true,
        )
      }
    }
    if (!event && mode === 1 && Math.round(speed * 3.6) > cruiseBest) {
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
        if (!event && survived > get(recordKey())) set(recordKey(), survived)
        dialog(caught >= 5 ? 'BUSTED' : 'ESCAPED', time(survived) + ' survived', true)
      }
    }
  }
  let cruiseBest = get('cruise')
  addEventListener('pagehide', () => {
    if (!event && mode === 1) set('cruise', cruiseBest)
  })

  const digits = document.querySelector('#speed b')!,
    meter = document.querySelector<HTMLElement>('#speed u')!
  const guideArrow = document.querySelector<SVGElement>('#guide svg')!,
    guideLabel = document.querySelector('#guide span')!,
    comboLabel = document.querySelector('#combo strong')!,
    comboBar = document.querySelector<HTMLElement>('#combo i')!
  const lensCanvas = $('lensRain') as HTMLCanvasElement,
    lensCtx = lensCanvas.getContext('2d')!
  const rainDrops = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 2 + Math.random() * 5,
    s: 0.45 + Math.random() * 0.9,
  }))
  const f1BattArc = $('f1BattArc') as unknown as SVGCircleElement,
    f1RpmArc = $('f1RpmArc') as unknown as SVGCircleElement,
    f1Leds = Array.from(document.querySelectorAll<HTMLElement>('#f1Leds i'))
  function drawLensRain(rain: number, kmh: number) {
    const w = lensCanvas.width,
      h = lensCanvas.height
    const drsFast = state === 'drive' && isFormulaId(fleet[selected].id) && (kmh > 265 || raceControl.drsOpen)
    if ((rain < 0.06 && !drsFast) || state !== 'drive') {
      lensCtx.clearRect(0, 0, w, h)
      return
    }
    lensCtx.clearRect(0, 0, w, h)
    // High-speed radial DRS / slipstream wind streaks along screen edges
    if (drsFast) {
      const drsOpen = raceControl.drsOpen
      const intensity = Math.min(1, (kmh - 260) / 110 + (drsOpen ? 0.35 : 0))
      const lineCount = Math.round(12 + intensity * 16)
      const cx = w * 0.5
      const cy = h * 0.48
      lensCtx.save()
      lensCtx.lineCap = 'round'
      const tick = performance.now() * 0.008
      for (let i = 0; i < lineCount; i++) {
        const ang = (i / lineCount) * Math.PI * 2 + Math.sin(i * 7.3) * 0.14
        const phase = ((tick + i * 0.37) % 1)
        const r0 = (0.34 + phase * 0.18) * Math.min(w, h) * 0.9
        const r1 = r0 + (45 + intensity * 95) * (0.6 + phase * 0.6)
        lensCtx.strokeStyle = drsOpen
          ? `rgba(62, 255, 158, ${(0.18 + phase * 0.22) * intensity})`
          : `rgba(210, 240, 255, ${(0.14 + phase * 0.18) * intensity})`
        lensCtx.lineWidth = 1.4 + intensity * 1.4
        lensCtx.beginPath()
        lensCtx.moveTo(cx + Math.cos(ang) * r0 * 1.45, cy + Math.sin(ang) * r0)
        lensCtx.lineTo(cx + Math.cos(ang) * r1 * 1.45, cy + Math.sin(ang) * r1)
        lensCtx.stroke()
      }
      lensCtx.restore()
    }
    if (rain < 0.06) return
    const count = Math.min(rainDrops.length, Math.round(rain * rainDrops.length))
    const drift = 0.002 + (kmh / 350) * 0.012
    for (let i = 0; i < count; i++) {
      const d = rainDrops[i]
      d.y += drift * d.s
      d.x += (d.x - 0.5) * drift * 0.45
      if (d.y > 1.05 || d.x < -0.05 || d.x > 1.05) {
        d.x = Math.random()
        d.y = Math.random() * 0.35
      }
      const px = d.x * w,
        py = d.y * h
      const streak = d.r * (1.2 + (kmh / 200) * 2.2)
      const g = lensCtx.createRadialGradient(px - d.r * 0.3, py - d.r * 0.3, 0.5, px, py, streak)
      g.addColorStop(0, `rgba(255,255,255,${0.32 * rain})`)
      g.addColorStop(0.5, `rgba(180,220,255,${0.14 * rain})`)
      g.addColorStop(1, 'rgba(180,220,255,0)')
      lensCtx.fillStyle = g
      lensCtx.beginPath()
      lensCtx.ellipse(px, py, d.r * 0.85, streak, (d.x - 0.5) * 0.5, 0, Math.PI * 2)
      lensCtx.fill()
    }
  }
  function drawHUD() {
    const snap = raceControl.snapshot()
    if (sound && flag==='green' && mode === 0 && clock >= 0 && (onlineRace || snap.phase === 'race')) {
      if (snap.pitState !== 'none' && snap.pitState !== 'requested') {
        nextRadioSample = elapsed + 3
      } else if (elapsed >= nextRadioSample) {
        nextRadioSample = elapsed + 0.25
        const field = onlineRace
          ? onlinePlayers.flatMap(({ id }) => {
              const remote = remoteModels.get(id)
              return id !== net.selfId() && remote ? [{ id, d: remote.d }] : []
            }).concat(net.grid.map((car,i)=>({id:'ai'+i,d:car.d})))
          : [...rivals.slice(0, aiCount), ...extraBots.filter(eb => eb.active)]
              .map(({ d }, i) => ({ id: String(i), d }))
        const report = engineer.update(elapsed, progress.distance, field, course.length)
        if (report) radioSpeak('position', lang, sound, audio, 6000, engineerLine(lang, report))
      }
    }
    const isF1Dash = isFormulaId(fleet[selected].id) && mode === 0
    document.body.classList.toggle('f1Mode', isF1Dash)
    show('f1Dash', isF1Dash)
    const showTower = mode === 0 && !raceControl.qualifying && (onlineRace ? onlinePlayers.length + aiCount > 1 : aiCount > 0)
    show('f1Tower', showTower)
    if (showTower && (elapsed >= towerAt || elapsed < towerAt - 0.5)) {
      const towerEl = $('f1Tower')
      const sr = $('stats').getBoundingClientRect()
      const z = parseFloat(getComputedStyle(towerEl).zoom) || 1
      // #f1Hud now sits in the top-right corner, so #f1Tower always extends down to #map cleanly!
      const bottomEdge = $('map').getBoundingClientRect().top
      const headH = towerEl.querySelector('.twHead')?.getBoundingClientRect().height || 28 * z
      const rowH = towerEl.querySelector('.twRow')?.getBoundingClientRect().height || 26 * z
      const availPx = Math.max(0, bottomEdge - sr.bottom - 10 - headH - 12)
      towerEl.style.left = sr.left / z + 'px'
      towerEl.style.top = (sr.bottom + 10) / z + 'px'
      const towerMaxRows = Math.max(2, Math.min(12, Math.floor(availPx / Math.max(rowH, 18))))
      $('f1TowerRows').style.maxHeight = (towerMaxRows * rowH) / z + 2 + 'px'
      towerAt = elapsed + 0.12
      const playerName = fleet[selected].name
      const playerMeta = f1TeamMeta[playerName] ?? { color: '#33f5ff', drivers: ['YOU'] }
      const selfOnline = onlineRace ? onlinePlayers.find((p) => p.id === net.selfId()) : undefined
      const rawTag = (cloudName || driverName() || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase()
      const playerCode = onlineRace
        ? onlinePlayerLabel(selfOnline, selfOnline?.slot ?? 0)
        : rawTag && rawTag !== 'DRI' ? rawTag : 'YOU'
      const playerCompound =
        tyreCode(snap.compound)
      const rows: { code: string; color: string; d: number; you: boolean; tyre: string; fl: boolean }[] = [
        {
          code: playerCode,
          color: playerMeta.color,
          d: progress.distance,
          you: true,
          tyre: playerCompound,
          fl: !!snap.sessionBest,
        },
      ]
      if (onlineRace) {
        for (const rp of onlinePlayers) {
          if (rp.id === net.selfId()) continue
          const carName = fleet.find((c) => c.id === rp.carId)?.name ?? ''
          const meta = f1TeamMeta[carName] ?? { color: '#33f5ff', drivers: ['P'] }
          const snapP = net.traffic.get(rp.id)
          const rTyre = tyreCode(snapP?.compound)
          const rD = rp.finish ? course.length * lapCount : (remoteModels.get(rp.id)?.d ?? 0)
          rows.push({
            code: onlinePlayerLabel(rp, rp.slot),
            color: meta.color,
            d: rD,
            you: false,
            tyre: rTyre,
            fl: false,
          })
        }
        for (let i = 0; i < aiCount; i++) {
          const gridCar = net.grid[i]
          const meta = rivalMeta[i % rivalMeta.length]
          const aiT = tyreCode(gridCar?.compound)
          rows.push({
            code: meta.code,
            color: meta.color,
            d: gridCar?.d ?? pitCars[i]?.d ?? 0,
            you: false,
            tyre: aiT,
            fl: false,
          })
        }
      } else {
        for (let i = 0; i < Math.min(4, aiCount); i++) {
          rows.push({
            code: rivalMeta[i].code,
            color: rivalMeta[i].color,
            d: bots[i].d,
            you: false,
            tyre: aiTyre(i),
            fl: false,
          })
        }
        extraBots.forEach((eb, k) => {
          if (eb.active)
            rows.push({
              code: rivalMeta[4 + k].code,
              color: rivalMeta[4 + k].color,
              d: eb.d,
              you: false,
              tyre: aiTyre(4+k),
              fl: false,
            })
        })
      }
      rows.sort((a, b) => b.d - a.d)
      const leaderD = rows[0]?.d ?? 0
      const refSpeed = Math.max(speed, 45)
      const yourIdx = rows.findIndex((r) => r.you)
      const maxRows = towerMaxRows
      const slice =
        rows.length <= maxRows
          ? rows.map((r, pos) => ({ ...r, pos }))
          : [
              ...rows.slice(0, maxRows - 1).map((r, pos) => ({ ...r, pos })),
              ...(yourIdx >= maxRows - 1
                ? [{ ...rows[yourIdx], pos: yourIdx }]
                : [{ ...rows[maxRows - 1], pos: maxRows - 1 }]),
            ]
      const host = $('f1TowerRows')
      host.innerHTML = slice
        .map((r) => {
          const gap = r.pos === 0 ? 'LEADER' : '+' + ((leaderD - r.d) / refSpeed).toFixed(2)
          const flTag = r.fl ? '<span class="twFl" title="Fastest Lap"></span>' : ''
          return `<div class="twRow${r.you ? ' you' : ''}${r.pos === 0 ? ' leader' : ''}"><span class="twPos">${r.pos + 1}</span><span class="twBar" style="background:${r.color}"></span><span class="twCode">${r.code}${flTag}</span><span class="twTyre t-${r.tyre}">${r.tyre}</span><span class="twGap">${gap}</span></div>`
        })
        .join('')
    } else if (!showTower) {
      towerAt = 0
    }
    const rev = box.rpm / box.engine.red
    let cornerGear = 0
    if (!inCity() && mode === 0 && state === 'drive' && clock >= 0 && !raceControl.pits.active && speed > 22) {
      const look = clamp(speed * 2.6, 80, 190)
      const baseYaw = course.yaw(progress.distance)
      let leftPeak = 0,
        rightPeak = 0
      for (let off = 20; off <= look; off += 14) {
        const raw = course.yaw(progress.distance + off) - baseYaw
        const delta = Math.atan2(Math.sin(raw), Math.cos(raw))
        if (delta < -leftPeak) leftPeak = -delta
        if (delta > rightPeak) rightPeak = delta
      }
      const peak = Math.max(leftPeak, rightPeak)
      if (peak > 1.35) cornerGear = box.gearForSpeed(24)
      else if (leftPeak > 0.34 && rightPeak > 0.34) cornerGear = box.gearForSpeed(32)
      else if (peak > 0.68) cornerGear = box.gearForSpeed(38)
    }
    let targetGear = box.recommendedGear(speed)
    if (cornerGear > 0 && cornerGear < box.gear) {
      targetGear = Math.min(targetGear, cornerGear)
    } else if (box.manual && !box.reverse && rev > 0.89 && box.gear < 8 && targetGear === box.gear) {
      targetGear = box.gear + 1
    }
    const shiftDir = box.manual && !box.reverse ? Math.sign(targetGear - box.gear) : 0
    const shiftText = shiftDir > 0 ? '↑ ' + targetGear : shiftDir < 0 ? '↓ ' + targetGear : ''
    if (isF1Dash) {
      const batt = clamp(fuel / cfg.capacity, 0, 1)
      const f1Rev = clamp((box.rpm - box.engine.idle) / (box.engine.red - box.engine.idle), 0, 1)
      f1BattArc.style.strokeDashoffset = String(200 * (1 - batt))
      f1RpmArc.style.strokeDashoffset = String(200 * (1 - f1Rev))
      text('f1BattPct', Math.round(batt * 100) + '%')
      text('f1GearBig', box.reverse ? 'R' : String(box.gear))
      text('f1SpeedBig', String(Math.round(speed * 3.6)))
      text('f1RpmBig', String(Math.round(box.rpm)))
      const transKey = keys.primary('transmission')
      const modeTag = (box.manual ? 'MANUAL' : 'AUTO') + (transKey ? ' · ' + transKey : '')
      const tag = snap.drs === 'open' ? 'DRS · ' + modeTag : modeTag
      const tagEl = $('f1DashTag')
      text('f1DashTag', tag)
      tagEl.classList.toggle('drs', snap.drs === 'open')
      tagEl.classList.toggle('manual', box.manual)
      const f1ShiftEl = $('f1ShiftHint')
      show('f1ShiftHint', shiftDir !== 0)
      if (shiftDir !== 0) text('f1ShiftHint', shiftText)
      f1ShiftEl.classList.toggle('up', shiftDir > 0)
      f1ShiftEl.classList.toggle('down', shiftDir < 0)
      const lit = Math.round(f1Rev * f1Leds.length)
      f1Leds.forEach((el, i) => {
        el.className = i < lit ? 'on ' + (i < 4 ? 'g' : i < 7 ? 'r' : 'p') : ''
      })
    }
    drawLensRain(sky.air.rain, speed * 3.6)
    const showF1 = mode === 0 && snap.phase !== 'idle'
    show('f1Hud', showF1)
    if (showF1) {
      const fmtS = (v: number | null) => (v === null ? '—' : v.toFixed(2))
      const splits = snap.sectorTimes.map((v, i) => v ?? snap.lastSectors[i])
      const gridTag = snap.gridPosition && clock < 0 ? '  ·  P' + snap.gridPosition : ''
      text(
        'f1Phase',
        (snap.phase === 'qualifying' ? 'QUALIFYING' : 'LAP ' + snap.lap + ' / ' + lapCount) + gridTag,
      )
      text('f1LapTime', time(snap.lapTime))
      show('f1Invalid', !snap.valid)
      text('f1S1', fmtS(splits[0]))
      text('f1S2', fmtS(splits[1]))
      text('f1S3', fmtS(splits[2]))
      const secIds = ['f1S1', 'f1S2', 'f1S3'] as const
      for (let s = 0; s < 3; s++) {
        const v = splits[s]
        if (v !== null && v !== lastSeenSectors[s]) {
          lastSeenSectors[s] = v
          const bestAll = sessionBestSectors[s]
          const pb = pbSectors[s]
          if (bestAll !== null && v <= bestAll) {
            sessionBestSectors[s] = v
            pbSectors[s] = pb === null ? v : Math.min(pb, v)
            sectorColorState[s] = 'sec-purple'
          } else if (pb !== null && v < pb) {
            pbSectors[s] = v
            sectorColorState[s] = 'sec-green'
          } else {
            if (pb === null) pbSectors[s] = v
            sectorColorState[s] = 'sec-yellow'
          }
        } else if (v === null) {
          lastSeenSectors[s] = null
          sectorColorState[s] = ''
        }
        const el = $(secIds[s])
        el.className = sectorColorState[s]
      }
      text('f1Best', (lang === 'zh' ? '最佳 ' : 'BEST ') + (snap.bestLap !== null ? time(snap.bestLap) : '—'))
      const tyre = $('f1Tyre')
      if (tyre.dataset.compound !== snap.compound) tyre.dataset.compound = snap.compound
      text('f1Tyre', tyreName(snap.compound,lang==='zh').toUpperCase())
      const hasDrs = snap.drs !== 'off'
      const hasDraft = snap.draft > 0.14
      show('f1Aero', hasDrs || hasDraft)
      show('f1Drs', hasDrs)
      if (hasDrs) {
        text('f1Drs', tr(lang, snap.drs === 'open' ? 'drsOpen' : 'drsArmed'))
        $('f1Drs').classList.toggle('open', snap.drs === 'open')
      }
      const stint=raceControl.pits
      if (stint.life>tyreWarning) tyreReport=0
      const zh=lang==='zh'
      const change = stint.weatherChange
      const damage=stint.puncture?'puncture':stint.wingDamage>=.3?'wing':''
      if(!damage) lastDamage=''
      if(!change) weatherReport=null
      if(stint.forecastIn>60) forecastCalled=false
      if(stint.heat<9) thermalWarning=false
      if(sound && snap.phase==='race' && clock>=0){
        const speak=(key:string,phrase:string)=>radioSpeak(key,lang,sound,audio,8000,phrase)
        if(flagCall && speak('flag'+flagCall,calls[flagCall][zh?1:0])) flagCall=null
        else if(flag!=='red' && !flagCall && !stint.active && !stint.special) {
          if(damage && damage!==lastDamage) {
            const warning=damage==='wing'?(zh?'前翼受损。':'Front wing damaged.'):(zh?'爆胎了，减速。':'Puncture. Slow down.')
            if(speak(damage,warning+advice(stint,zh))) lastDamage=damage
          } else if(change && change!==weatherReport && !stint.requested && stint.declinedLap!==stint.highLap){
            if(speak('surface'+change,advice(stint,zh))) weatherReport=change
          } else if(!forecastCalled && stint.forecastIn<35 && !stint.requested){
            const forecast=outlook(stint,zh)
            if(forecast && speak('forecast',forecast)) forecastCalled=true
          } else if(!thermalWarning && stint.heat>19 && !stint.requested){
            thermalWarning=speak('hotTyres',zh?'胎温过高，出弯轻给油。':'Tyres overheating. Be gentle on exit.')
          }
        }
      }
      const level=stint.life<=tyreCritical ? 2 : stint.life<=tyreWarning ? 1 : 0
      if (flag!=='red' && !damage && level>tyreReport && snap.phase==='race' && !stint.active && !stint.requested && !stint.special && sound) {
        const warning = lang === 'zh'
          ? `轮胎还剩百分之${stint.life}。${level === 2 && stint.canBoxThisLap ? '快撑不住了，准备进站。' : '抓地力在掉，留意一下。'}`
          : `Tyres at ${stint.life} percent. ${level === 2 && stint.canBoxThisLap ? 'Be ready to box.' : 'Grip is dropping.'}`
        if (radioSpeak('tyreLife'+level,lang,sound,audio,12000,warning)) tyreReport=level
      }
      if (flag==='green' && !finalLapReported && lapCount > 1 && snap.lap === lapCount && snap.phase === 'race' && sound)
        finalLapReported = radioSpeak('finalLap', lang, sound, audio, 60000)
      if (flag==='green' && snap.drs === 'open' && !drsOpenLast && elapsed > 10 && snap.pitState === 'none')
        radioSpeak('drs', lang, sound, audio, 35000)
      drsOpenLast = snap.drs === 'open'
      show('f1Draft', false)
      const flagText=flag==='green'?'':flags[flag][zh?1:0]+(flag==='blue'?'':' · '+Math.ceil(stewards.state.left)+'s')
      pitHUD(stint,snap.phase==='race',zh,autoLimit,manualLimit,keys.primary('limiter'),flagText)
    }
    // Corner / chicane lookahead warning on circuits so big turns & S-bends never surprise the driver.
    const warnEl = $('cornerWarn')
    if (!inCity() && mode === 0 && state === 'drive' && clock >= 0 && !raceControl.pits.active) {
      const look = clamp(speed * 3.2, 95, 220)
      const baseYaw = course.yaw(progress.distance)
      let leftPeak = 0,
        rightPeak = 0,
        onset = 0,
        firstDir = 0
      let prevDelta = 0
      for (let off = 25; off <= look; off += 12) {
        const raw = course.yaw(progress.distance + off) - baseYaw
        const delta = Math.atan2(Math.sin(raw), Math.cos(raw))
        const turnRate = delta - prevDelta
        prevDelta = delta
        if (delta < -leftPeak) leftPeak = -delta
        if (delta > rightPeak) rightPeak = delta
        if (!onset && Math.abs(delta) > 0.24) {
          onset = Math.round(off)
          firstDir = Math.sign(delta)
        }
        if (!onset && Math.abs(turnRate) > 0.16) {
          onset = Math.round(off)
          firstDir = Math.sign(turnRate)
        }
      }
      const peak = Math.max(leftPeak, rightPeak)
      if (leftPeak > 0.34 && rightPeak > 0.34) {
        show('cornerWarn', true)
        warnEl.className = 'chicane'
        text('cornerIcon', '⇄')
        text('cornerLabel', tr(lang, 'chicane'))
        text('cornerDist', onset ? 'IN ' + onset + ' M' : 'AHEAD')
      } else if (peak > 1.35) {
        const isLeft = firstDir < 0 || leftPeak > rightPeak
        show('cornerWarn', true)
        warnEl.className = 'hairpin'
        text('cornerIcon', isLeft ? '↰' : '↱')
        text('cornerLabel', tr(lang, isLeft ? 'hairpinL' : 'hairpinR'))
        text('cornerDist', onset ? 'IN ' + onset + ' M' : 'BRAKE NOW')
      } else if (peak > 0.68) {
        const isLeft = firstDir < 0 || leftPeak > rightPeak
        show('cornerWarn', true)
        warnEl.className = 'hard'
        text('cornerIcon', isLeft ? '↖' : '↗')
        text('cornerLabel', tr(lang, isLeft ? 'sharpL' : 'sharpR'))
        text('cornerDist', onset ? 'IN ' + onset + ' M' : 'SLOW DOWN')
      } else {
        show('cornerWarn', false)
      }
    } else {
      show('cornerWarn', false)
    }
    text(
      'stats',
      showF1 && snap.phase === 'qualifying'
        ? 'QUALIFYING LAP\n' + time(snap.lapTime)
        : mode === 0
        ? 'POS  ' +
          rank() +
          ' / ' +
          (onlineRace ? gridSize : 1 + aiCount) +
          '    LAP  ' +
          progress.lap +
          ' / ' +
          lapCount +
          '\n' +
          time(elapsed + penalty)
        : mode === 1
          ? 'FREE DRIVE\n' + (miles / 1000).toFixed(2) + ' KM'
          : mode === 3
            ? 'GATE  ' +
              Math.min(relay.index + 1, route.length) +
              ' / ' +
              route.length +
              '\n' +
              time(relay.left)
            : 'EVADE  ' +
              Math.max(0, Math.ceil(60 - elapsed)) +
              's\nBUST  ' +
              Math.round(caught * 20) +
              '%',
    )
    if (event) {
      const kind = event[1]
      if (kind === 'drift' || kind === 'traps') {
        const pts = kind === 'drift' ? chain.total : visits.filter(Boolean).length
        text(
          'stats',
          (kind === 'drift' ? 'DRIFT  ' : 'TRAPS  ') +
            pts +
            ' / ' +
            event[4] +
            '\n' +
            time(Math.max(0, durationFor[kind] - elapsed)),
        )
      }
      text(
        'mission',
        event[0].toUpperCase() +
          '  /  ' +
          (kind === 'race'
            ? event[4] === 1
              ? 'WIN'
              : event[4] === 5
                ? 'FINISH'
                : 'TOP ' + event[4]
            : kind === 'drift'
              ? 'BEST ' + chain.best
              : kind === 'traps'
                ? 'PEAK ' + peak
                : 'HITS ' + run.clean),
      )
    }
    if (course.id !== 'bay') {
      const d = progress.distance
      const grade = Math.round(course.profile.grade(d) * 100)
      const landmark = course.profile.landmark(d)
      text(
        'slope',
        (landmark ? landmark + '  ·  ' : '') +
          (grade > 0 ? '↗ +' : grade < 0 ? '↘ ' : '') +
          grade +
          '%',
      )
    }
    show('conditions', weather === 9 || sky.wet > 0.07 || sky.air.mist > 0.55)
    text('conditions', sky.condition + '  ·  ' + sky.surface)
    text(
      'notice',
      clock < -3
        ? lang === 'zh'
          ? '准备发车'
          : 'GET READY'
        : clock < 0
          ? String(Math.ceil(-clock))
          : clock < 0.8 && mode !== 1
            ? 'GO!'
            : '',
    )
    const delta = mode === 0 && clock > 1 && snap.delta !== null && !raceControl.pits.active
      ? (lang === 'zh' ? '个人最佳 ' : 'PB ') + 'Δ ' + (snap.delta > 0 ? '+' : '') + snap.delta.toFixed(2) + 's'
      : ''
    const driftScore = inCity() && chain.points > 0
      ? 'DRIFT ' + Math.round(chain.points) + ' ×' + chain.multiplier
      : ''
    text('bonus', elapsed < feedbackUntil ? feedback : driftScore || warning || delta)
    $('flash').style.opacity = String(Math.max(0, (impactUntil - elapsed) / 0.28))
    show('combo', !isFormulaId(fleet[selected].id) && chain.points > 0)
    if (chain.points > 0) {
      comboLabel.textContent = 'DRIFT    ' + Math.round(chain.points) + '    ×' + chain.multiplier
      comboBar.style.transform = 'scaleX(' + chain.grace / 1.35 + ')'
    }
    const g = relay.target
    show('guide', mode === 3 && !!g)
    if (mode === 3 && g) {
      const dx = g.x - hero.group.position.x,
        dz = g.z - hero.group.position.z
      const next = route[relay.index + 1]
      const turn = next ? g.dx * next.dz - g.dz * next.dx : 0
      guideArrow.style.transform = 'rotate(' + (Math.atan2(dx, -dz) - angle) + 'rad)'
      guideLabel.textContent =
        Math.ceil(Math.hypot(dx, dz)) +
        ' m  ' +
        (turn === 1 ? '↱ RIGHT' : turn === -1 ? '↰ LEFT' : next ? '↑' : 'FINISH')
    }
    $('stats').classList.toggle('urgent', mode === 3 && relay.left < 4)
    text('rpm', Math.round(box.rpm / 50) * 50 + ' RPM')
    text('gear', box.reverse ? 'R' : String(box.gear))
    const up = rev > 0.89 && box.gear < 8 && !box.reverse
    text(
      'shiftHint',
      shiftText || (up ? 'SHIFT ↑' : box.manual ? keys.primary('downshift') + ' / ' + keys.primary('upshift') : ''),
    )
    $('speed').classList.toggle('redline', rev > 0.9)
    $('tach').style.setProperty('--unused', 100 * (1 - rev) + '%')
    digits.textContent = String(Math.round(speed * 3.6))
    meter.style.transform = 'scaleX(' + fuel / cfg.capacity + ')'
    minimap()
  }
  const aim = new T.Vector3()
  let mirrorTime = -Infinity
  let lastResizeW = 0,
    lastResizeH = 0,
    lastResizeDpr = 0
  function fitFinishOverlay() {
    const ov = $('overlay')
    if (ov.hidden || !ov.classList.contains('hasBoard')) return
    const section = ov.querySelector('section')!
    const header = document.querySelector('header')!
    // Reserve the camera controls, including their zoom and any safe-area inset.
    const top = Math.ceil(header.getBoundingClientRect().bottom) + 8
    ov.style.setProperty('--results-top', top + 'px')
    const style = getComputedStyle(ov)
    const height = ov.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    const width = ov.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    // Layout dimensions ignore the last transform, so repeated resizes don't compound it.
    const scale = Math.min(1, height / section.offsetHeight, width / section.offsetWidth)
    if (scale > 0) ov.style.setProperty('--results-scale', String(scale))
  }
  if (typeof ResizeObserver !== 'undefined') {
    const fitResults = new ResizeObserver(fitFinishOverlay)
    fitResults.observe($('overlay').querySelector('section')!)
    fitResults.observe(document.querySelector('header')!)
  }
  function resize() { resizeBuffer(true) }
  function resizeBuffer(repaint: boolean) {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight),
      dpr = graphics.ratio(w, h, devicePixelRatio)
    // Continuous proportional UI scale across mobile, compact laptops, 1080p, 1440p, ultrawide, 4K & TVs
    const uiScale = clamp(Math.min(w / 1520, h / 860), 0.56, 2.65)
    document.documentElement.style.setProperty('--ui-scale', uiScale.toFixed(3))
    fitFinishOverlay()
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (w !== lastResizeW || h !== lastResizeH || dpr !== lastResizeDpr) {
      lastResizeW = w
      lastResizeH = h
      lastResizeDpr = dpr
      renderer.setDrawingBufferSize(w, h, dpr)
      // Repaint synchronously so resizing or zooming never flashes a cleared black frame
      if (repaint) renderer.render(scene, camera)
    }
  }
  addEventListener('resize', resize)
  visualViewport?.addEventListener('resize', resize)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(document.documentElement)
  const watchDpr = () => {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        resize()
        watchDpr()
      },
      { once: true },
    )
  }
  watchDpr()
  resize()

  // ── 360° F1 Circular Showroom Stage (11 cars nose-outward, lazy-built) ────
  const showroomY = 620
  const showroomRadius = 11.4
  let showroomGroup: THREE.Group | null = null
  let showroomEnvTick: ((dt: number) => void) | null = null
  const showroomAngles = new Map<number, number>()
  let showroomFocusAngle = 0
  let showroomLookPos = new THREE.Vector3(0, showroomY + 0.7, 0)
  function ensureShowroom(): THREE.Group {
    if (showroomGroup) return showroomGroup
    const grp = new THREE.Group()
    grp.position.set(0, showroomY, 0)

    // Matte dark-carbon circular floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 0.4, 72),
      new THREE.MeshStandardMaterial({ color: 0x0c1018, roughness: 0.36, metalness: 0.55 }),
    )
    floor.position.y = -0.2
    grp.add(floor)

    // Subtle enclosing cyclorama wall so the track sky never distracts
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 28, 16, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x06080f, side: THREE.BackSide }),
    )
    wall.position.y = 7.6
    grp.add(wall)

    // Outer F1 Racing Red ring & inner subtle cyan ring
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(16.6, 16.95, 96),
      new THREE.MeshBasicMaterial({ color: 0xe10600, side: THREE.DoubleSide }),
    )
    outerRing.rotation.x = -Math.PI / 2
    outerRing.position.y = 0.02
    grp.add(outerRing)

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.02, 96),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide }),
    )
    innerRing.rotation.x = -Math.PI / 2
    innerRing.position.y = 0.02
    grp.add(innerRing)

    // Central dark podium hub
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.8, 0.55, 48),
      new THREE.MeshStandardMaterial({ color: 0x151b28, roughness: 0.32, metalness: 0.72 }),
    )
    podium.position.y = 0.275
    grp.add(podium)

    // Dedicated bright studio showroom lighting
    const topLight = new THREE.PointLight(0xffffff, 1100, 62, 1.25)
    topLight.position.set(0, 12.5, 0)
    grp.add(topLight)
    const rimLightA = new THREE.PointLight(0xe10600, 220, 46, 1.4)
    rimLightA.position.set(16, 5.5, 16)
    grp.add(rimLightA)
    const rimLightB = new THREE.PointLight(0x00e5ff, 210, 46, 1.4)
    rimLightB.position.set(-16, 5.5, -16)
    grp.add(rimLightB)
    const amb = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.9)
    grp.add(amb)

    // Place all loaded F1 cars evenly around the circle, noses pointing OUTWARD,
    // with each team's glowing logo pylon mounted on the center podium directly behind it!
    const texLoader = new THREE.TextureLoader()
    const findTeamMark = (carName: string) => {
      const lower = carName.toLowerCase()
      if (lower.includes('vcarb') || lower.includes('racing bulls'))
        return teamMarks.find(([t]) => t === 'Racing Bulls')
      return teamMarks.find(([t]) => lower.includes(t.toLowerCase()))
    }
    const logoRadius = 5.55
    const f1Entries = fleet
      .map((spec, idx) => ({ spec, idx, mesh: cars[idx] }))
      .filter((e) => isFormulaId(e.spec.id) && !!e.mesh)
    const count = Math.max(1, f1Entries.length)
    const teamHexes: number[] = []
    f1Entries.forEach((e, k) => {
      const theta = (k / count) * Math.PI * 2
      const cx = Math.sin(theta) * showroomRadius
      const cz = Math.cos(theta) * showroomRadius
      const clone = e.mesh!.group.clone(true)
      clone.visible = true
      clone.position.set(cx, 0.02, cz)
      // Local forward is -Z -> rotateY(theta + PI) points nose radially OUTWARD (+sin(theta), 0, +cos(theta))
      clone.rotation.set(0, theta + Math.PI, 0)
      grp.add(clone)
      showroomAngles.set(e.spec.id, theta)

      // Matching Team Logo display pylon on the center podium directly behind this car
      const mark = findTeamMark(e.spec.name)
      teamHexes.push(mark ? Number(mark[2]) : 0xe10600)
      if (mark) {
        const [, logoSrc, teamHex] = mark
        const panelGrp = new THREE.Group()
        panelGrp.position.set(Math.sin(theta) * logoRadius, 2.05, Math.cos(theta) * logoRadius)
        panelGrp.rotation.y = theta

        const back = new THREE.Mesh(
          new THREE.BoxGeometry(2.65, 2.65, 0.14),
          new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.35, metalness: 0.65 }),
        )
        panelGrp.add(back)

        const stripeGeo = new THREE.BoxGeometry(2.65, 0.1, 0.18)
        const stripeMat = new THREE.MeshBasicMaterial({ color: teamHex })
        const topBar = new THREE.Mesh(stripeGeo, stripeMat)
        topBar.position.y = 1.36
        const botBar = new THREE.Mesh(stripeGeo, stripeMat)
        botBar.position.y = -1.36
        panelGrp.add(topBar, botBar)

        const logoTex = texLoader.load(logoSrc)
        logoTex.colorSpace = THREE.SRGBColorSpace
        logoTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
        logoTex.generateMipmaps = false
        logoTex.minFilter = THREE.LinearFilter
        logoTex.magFilter = THREE.LinearFilter
        const logoPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.92, 1.92),
          new THREE.MeshBasicMaterial({ map: logoTex, transparent: true }),
        )
        logoPlane.position.z = 0.08
        panelGrp.add(logoPlane)
        grp.add(panelGrp)
      }
    })
    void import('./showroom-env.ts').then(({ buildShowroomEnvironment }) => {
      showroomEnvTick = buildShowroomEnvironment(grp, count, teamHexes)
    })

    grp.visible = false
    scene.add(grp)
    showroomGroup = grp
    return grp
  }

  function follow(dt: number) {
    if (state === 'menu' && hub.preview()) {
      const sr = ensureShowroom()
      sr.visible = true
      showroomEnvTick?.(dt)
      const selId = fleet[selected].id
      const baseTheta = showroomAngles.get(selId) ?? 0
      const targetErr = Math.atan2(
        Math.sin(baseTheta - showroomFocusAngle),
        Math.cos(baseTheta - showroomFocusAngle),
      )
      showroomFocusAngle += targetErr * (1 - Math.exp(-dt * 5.2))
      if (
        shopDragX === undefined &&
        dragX === undefined &&
        Math.abs(previewTarget - Math.round(previewTarget / (Math.PI / 2)) * (Math.PI / 2)) > 0.05
      ) {
        previewSpin += dt * 0.06
      }
      const goal = previewTarget - previewOrbit + previewSpin
      const err = Math.atan2(Math.sin(goal - previewAngle), Math.cos(goal - previewAngle))
      previewAngle += err * (1 - Math.exp(-dt * 7))
      const carX = Math.sin(showroomFocusAngle) * showroomRadius
      const carZ = Math.cos(showroomFocusAngle) * showroomRadius
      const targetLook = new THREE.Vector3(carX, showroomY + 0.68, carZ)
      showroomLookPos.lerp(targetLook, 1 - Math.exp(-dt * 6.5))
      const portrait = innerWidth < 820 && (innerHeight > 520 || innerWidth < 620)
      const isRear = Math.cos(previewAngle) < -0.65
      const baseDist = isRear ? 5.2 : portrait ? 7.8 : 6.7
      const dist = baseDist * previewZoom
      const horiz = dist * Math.cos(previewPitch)
      const camY = showroomY + Math.max(0.55, 0.68 + dist * Math.sin(previewPitch))
      const viewTheta = showroomFocusAngle + previewAngle
      camera.position.set(
        showroomLookPos.x + Math.sin(viewTheta) * horiz,
        camY,
        showroomLookPos.z + Math.cos(viewTheta) * horiz,
      )
      camera.lookAt(showroomLookPos)
      if (!portrait && !document.body.classList.contains('srCollapsed')) {
        const panelW = tourEl.getBoundingClientRect().width || Math.min(innerWidth * 0.36, 540)
        camera.rotateY(Math.atan((0.36 * panelW) / innerHeight))
      }
      return
    }
    if (showroomGroup) showroomGroup.visible = false
    if (state === 'menu') {
      menuTime += dt * 0.18
      const narrow = innerWidth < 590 || camera.aspect < 1.12
      const t = orbit + (narrow ? 0.52 : 0.81) + 0.09 * Math.sin(menuTime)
      const dist = (narrow ? Math.max(11.8, 7.6 / camera.aspect) : Math.max(8.4, 13.1 / camera.aspect)) * menuZoom
      const horiz = dist * Math.cos(menuPitch)
      camera.position.set(
        -Math.sin(t) * horiz,
        Math.max(0.42, 0.78 + dist * Math.sin(menuPitch) + (narrow ? 0 : Math.sin(menuTime * 0.75) * 0.1)),
        Math.cos(t) * horiz,
      )
      camera.lookAt(0, 0.78, 0)
      camera.rotateY(narrow ? 0 : Math.atan(0.14 * camera.aspect))
      camera.rotateX(narrow ? 0.135 : -0.052)
    } else {
      const followError = angle + handling.cameraOffset - camAngle
      camAngle += Math.atan2(Math.sin(followError), Math.cos(followError)) * (1 - Math.exp(-dt * 6))
      const isF1 = isFormulaId(fleet[selected].id)
      const back = (isF1 ? [6.3, 8.8, 0.25] : [7.8, 10.4, 1.4])[view],
        up = (isF1 ? [2.15, 4.2, 1.18] : [3.45, 5.9, 1.72])[view]
      const a = view === 2 ? angle : camAngle
      camera.position
        .copy(hero.group.position)
        .add(new T.Vector3(-Math.sin(a) * back, up, Math.cos(a) * back))
      aim
        .copy(hero.group.position)
        .add(
          new T.Vector3(
            Math.sin(a) * (isF1 && view === 2 ? 18 : 8),
            view === 2 ? (isF1 ? 0.62 : 1.05) : isF1 ? 0.52 : 0.68,
            -Math.cos(a) * (isF1 && view === 2 ? 18 : 8),
          ),
        )
      if (!inCity()) {
        const slope = course.laneGrade(progress.distance, 0) * Math.cos(a - course.yaw(progress.distance))
        cameraGrade += (slope - cameraGrade) * (1 - Math.exp(-dt * 12))
        camera.position.y -= back * cameraGrade
        aim.y += 8 * cameraGrade
      }
      if (inCity() && view !== 2) {
        const origin = hero.group.position
        const ray = new R.Ray(origin, { x: -Math.sin(a), y: 0, z: Math.cos(a) })
        const hit = physics.castRay(ray, back, true, R.QueryFilterFlags.ONLY_FIXED)
        if (hit) {
          const offset = Math.max(0.1, hit.timeOfImpact - 0.4)
          camera.position.set(origin.x - offset * Math.sin(a), up, origin.z + offset * Math.cos(a))
          aim.lerp(origin, 0.8)
        }
      }
      const pit=raceControl.pits
      const entering=pit.active && pit.needsBox && pit.gap<6 && pit.gap>0 && pit.warning!=='BOX OCCUPIED'
      const watch=mode===0 && !reducedMotion.matches && (pit.locked || entering)
      pitView += ((watch?1:0)-pitView)*(1-Math.exp(-dt*(watch?6:8)))
      if (pitView>.001 && view!==2) {
        // Trackside three-quarter view. Leave the T-cam under driver control.
        const side=-pit.layout.side*pit.layout.garage
        const arc=pit.stage==='PIT_SERVICE'?1-pit.remaining/pit.serviceTime:pit.stopped&&pit.serviceTime?1:0
        const room=Math.max(1,1.46/camera.aspect)
        const eye=new T.Vector3(side*(5.35+.52*arc),3.25+.44*arc,4.3-1.1*arc)
          .multiplyScalar(room).applyQuaternion(hero.group.quaternion).add(hero.group.position)
        camera.position.lerp(eye,pitView)
        aim.lerp(hero.group.position.clone().add(new T.Vector3(0,.54,0)),pitView)
      }
      camera.lookAt(aim)
      // Speed drives the view, so releasing boost does not zoom in at full pace.
      const baseFov = isF1 ? 66 : 61
      const drsOpen = isF1 && raceControl.drsOpen
      const targetFov =
        baseFov +
        Math.min(speed * (isF1 ? 0.22 : 0.18), isF1 ? 24 : 18) +
        (boost ? 3.5 : 0) +
        (drsOpen ? 3 : 0)
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * (boost || drsOpen ? 5.5 : 2.8)))
      camera.updateProjectionMatrix()
    }
  }
  // Top-center virtual rear-view mirror (renders backward view into RT, blitted flipped inside scissor rect).
  const mirrorCam = new T.PerspectiveCamera(38, 3.6, 0.5, 420)
  const mirrorRt = new T.WebGLRenderTarget(960, 260, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  })
  const mirrorScene = new T.Scene()
  const mirrorOrtho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mirrorQuad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      map: mirrorRt.texture,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  mirrorQuad.scale.x = -1 // true horizontal mirror reflection with zero winding artifacts
  mirrorScene.add(mirrorQuad)

  function renderWithMirror() {
    const mirrorEl = $('rearMirror')
    const showMirror = state === 'drive' && !document.hidden && (view===2 || pitView<.08)
    show('rearMirror', showMirror)
    if (!showMirror) {
      mirrorTime = -Infinity
      renderer.render(scene, camera)
      return
    }
    const r = mirrorEl.getBoundingClientRect()
    const cw = renderer.domElement.clientWidth
    const ch = renderer.domElement.clientHeight
    if (r.width < 10 || r.height < 10 || cw < 10 || ch < 10) {
      renderer.render(scene, camera)
      return
    }
    const inset = 2
    const mx = r.left + inset
    const my = ch - r.bottom + inset
    const mw = r.width - inset * 2
    const mh = r.height - inset * 2
    mirrorCam.aspect = mw / Math.max(mh, 1)
    mirrorCam.updateProjectionMatrix()
    const hp = hero.group.position
    mirrorCam.position.set(hp.x - Math.sin(angle) * 0.9, hp.y + 1.55, hp.z + Math.cos(angle) * 0.9)
    mirrorCam.lookAt(hp.x - Math.sin(angle) * 40, hp.y + 1.0, hp.z + Math.cos(angle) * 40)

    const now = performance.now()
    if (now - mirrorTime >= graphics.mirrorInterval - 1) {
      mirrorTime = now
      const prevVis = hero.group.visible
      const skyPrev = world.sky.position.clone()
      const target = renderer.getRenderTarget()
      try {
        hero.group.visible = false
        world.sky.position.copy(mirrorCam.position)
        renderer.setRenderTarget(mirrorRt)
        renderer.clear()
        renderer.render(scene, mirrorCam)
      } finally {
        renderer.setRenderTarget(target)
        world.sky.position.copy(skyPrev)
        hero.group.visible = prevVis
      }
    }

    renderer.setViewport(0, 0, cw, ch)
    renderer.setScissorTest(false)
    renderer.render(scene, camera)

    renderer.autoClear = false
    renderer.setScissorTest(true)
    renderer.setViewport(mx, my, mw, mh)
    renderer.setScissor(mx, my, mw, mh)
    renderer.render(mirrorScene, mirrorOrtho)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, cw, ch)
    renderer.autoClear = true
  }

  let filmTime = 0
  const shotCamera = new T.PerspectiveCamera()
  const fade = $('filmFade'),
    logo = $('filmLogo'),
    caption = $('filmCaption'),
    broadcast = $('filmBroadcast')
  const progressBar = $('filmProgress')
  // Three drifting puffs per tyre, sampled where the contact patch was
  // at emission. Share the countdown pool without advancing its clock.
  function launchSmoke(seconds: number, slot: number) {
    const period = .32
    for (let j = 0; j < 6; j++) {
      const sp = burnoutPuffs[slot * 6 + j].sp
      if (seconds >= 2) {
        sp.visible = false
        continue
      }
      const sign = j % 2 ? 1 : -1
      const pulse = seconds / period - (slot * .37 + sign * .17)
      const age = (pulse - Math.floor(pulse) + Math.floor(j / 2)) * period
      const k = age / (3 * period)
      const source = launchPose(seconds - age, slot)
      sp.visible = source.slip > 0
      if (!sp.visible) continue
      const p = course.point(source.d - 1.7 - k * 2.5, source.lane + sign * (.83 + .36 * k))
      sp.position.set(p.x, p.y + .21 + k * .96, p.z)
      sp.scale.setScalar(1.35 + 2.9 * k)
      sp.material.opacity = .95 * source.slip * T.MathUtils.smoothstep(k, 0, .15) * (1 - k ** 1.5) ** 2
    }
  }
  const setOpeningPack = (visible: boolean) => {
    if (!visible) {
      for (const puff of burnoutPuffs) puff.sp.visible = false
      for (const item of showcaseList) {
        item.model.wheels.forEach((wheel, i) => (wheel.rotation.x = item.wheelAngles[i]))
        for (const jet of item.model.exhaust) jet.visible = false
        if ('rearLight' in item.model) item.model.rearLight(false)
        if (item.group !== hero.group) item.group.visible = false
      }
      const slots = Math.min(19, f1Models.length + extraBots.length)
      for (let i = 0; i < slots; i++) {
        const m = i < 4 ? f1Models[i] : extraBots[i - 4]?.model
        if (m) m.group.visible = false
      }
    }
  }
  let opener: ReturnType<typeof openingPlan>
  let lastBeat = -1
  let composite: ReturnType<typeof openingComposite> | undefined
  let releaseTitle: (() => void) | undefined
  let lastShowcaseIdx = -1
  const showcaseList: { group: T.Group; model: typeof hero; wheelAngles: number[]; name: string; color: string; tag: string }[] = []
  const buildShowcase = () => {
    setOpeningPack(false)
    showcaseList.length = 0
    lastShowcaseIdx = -1
    // Ensure the player's separate selected car mesh never overlaps W17 at course.point(0) during showcase.
    for (const m of cars) if (m) m.group.visible = false
    for (const id of showcaseOrder) {
      const i = fleet.findIndex(f => f.id === id)
      const spec = fleet[i]
      // Each slot already has a team-coloured Formula model if both attempts failed.
      const loaded = cars[i]!
      // The opener uses factory wings even for an upgraded player car. menu() restores the kit.
      dress.get(loaded.group)?.(stockLook(), 0)
      const meta = f1TeamMeta[spec.name]
      const slot = showcaseList.length
      const d = gridD(slot), side = gridLane(slot), h = course.yaw(d)
      loaded.group.position.copy(course.point(d, side))
      pose(loaded.group, h, h, course.laneGrade(d, side))
      loaded.group.visible = true
      showcaseList.push({
        group: loaded.group,
        model: loaded,
        wheelAngles: loaded.wheels.map(wheel => wheel.rotation.x),
        name: spec.name.toUpperCase(),
        color: meta?.color ?? '#33f5ff',
        tag: slot === 0 ? 'P1 · POLE' : 'P' + (slot + 1) + ' · 2026 GRID',
      })
    }
  }
  const preloadEl = $('filmPreload')
  const fpLights = Array.from(preloadEl.querySelectorAll('.fpLights i'))
  const fpFill = $('fpFill')
  const fpStart = $('fpStart')
  let introStage: 'lights' | 'cars' = 'cars'
  let lightsTime = 0
  let lightsReady = false
  const warmupShowcaseGPU = () => {
    try {
      const savedPos = camera.position.clone()
      const savedQuat = camera.quaternion.clone()
      const savedFov = camera.fov
      // Upload the full grid behind the opaque curtain before the first cut.
      camera.position.set(0, 24, 58)
      camera.fov = 68
      camera.lookAt(0, 0, 18)
      camera.updateProjectionMatrix()
      renderer.compile(scene, camera)
      renderer.render(scene, camera)
      camera.position.copy(savedPos)
      camera.quaternion.copy(savedQuat)
      camera.fov = savedFov
      camera.updateProjectionMatrix()
    } catch {
      /* Non-fatal if browser defers compilation */
    }
  }
  const launchShowcaseFromCurtain = () => {
    if (state !== 'opening' || introStage !== 'lights') return
    if (!lightsReady) return
    opener = openingPlan(showcaseList.length, get('openingHero') - 1)
    if (opener.shots.length) set('openingHero', opener.shots[0][0] + 1)
    lastBeat = -1
    frameSplitHud($('splitHud'))
    // The skip action occupies the lower right. Keep progress up in the letterbox.
    Object.assign($('filmPercent').style, { top: 'max(10px, 3vh)', bottom: 'auto' })
    broadcast.style.transform = 'skew(-10deg)'
    broadcast.style.bottom = 'max(46px, 10vh)'
    $('fbCarName').style.setProperty('font-size', 'min(4.8vw, 8vh, 82px)', 'important')
    composite = openingComposite(renderer)
    introStage = 'cars'
    filmTime = 0
    last = performance.now()
    show('fpStart', false)
    show('skipFilm', true)
    show('filmPercent', true)
    text('filmPercent', '0%')
    releaseArt?.()
    preloadEl.style.transitionDuration = '.32s'
    preloadEl.classList.remove('on')
    // Unlock audio smoothly on first user click.
    if (sound && audio) void audio.resume().catch(() => {})
    setTimeout(() => {
      if (introStage !== 'lights') show('filmPreload', false)
    }, 340)
  }
  fpStart.onclick = launchShowcaseFromCurtain
  function beginFilm(kind: Film) {
    state = kind
    syncMenuBgm()
    filmTime = 0
    lastShowcaseIdx = -1
    last = performance.now()
    keys.clear()
    document.body.classList.add('filming')
    for (const id of ['menu', 'garage', 'help', 'hud', 'pause']) show(id, false)
    line.hide()
    show('film', true)
    show('filmLogo', kind === 'opening')
    show('filmCaption', kind === 'grid')
    show('filmBroadcast', kind === 'opening')
    fade.style.opacity = kind === 'opening' ? '1' : '0'
    caption.style.opacity = logo.style.opacity = broadcast.style.opacity = '0'
    progressBar.style.transform = 'scaleX(0)'
    if (kind === 'opening') {
      releaseTitle = mountOpeningTitle(logo)
      box.reset(fleet[selected].id, cfg.boost)
      introStage = 'lights'
      lightsTime = 0
      lightsReady = false
      show('fpStart', false)
      fpLights.forEach((el) => el.classList.remove('lit', 'go'))
      fpFill.style.transform = 'scaleX(0)'
      text('fpStatus', lang === 'zh' ? '正在准备 2026 车阵…' : 'PREPARING 2026 GRID…')
      text('fpStart', lang === 'zh' ? '点击开始' : 'CLICK TO START')
      show('skipFilm', false)
      show('filmPercent', false)
      show('filmPreload', true)
      preloadEl.classList.add('on')
    } else {
      introStage = 'cars'
      show('skipFilm', true)
      show('filmPercent', false)
      preloadEl.classList.remove('on')
      show('filmPreload', false)
      text(
        'filmLabel',
        course.id === 'bay'
          ? 'NEON RUSH'
          : course.id === 'bahrain'
            ? 'SAKHIR · BAHRAIN'
            : course.style.toUpperCase(),
      )
      text('filmTitle', event?.[0] ?? course.name)
      const detail: string[] = event
        ? [formats[event[1]], course.name, skies[weather][1], goals(event)[0][0]]
        : [modes[mode], skies[weather][1]]
      if (!inCity()) detail.push((course.length / 1000).toFixed(3) + ' km')
      text('filmDetail', detail.join('   /   '))
    }
  }
  function finishFilm() {
    if (state !== 'opening' && state !== 'grid') return
    document.body.classList.remove('filming')
    introStage = 'cars'
    preloadEl.classList.remove('on')
    show('filmPreload', false)
    show('filmPercent', false)
    composite?.dispose()
    composite = undefined
    releaseTitle?.()
    releaseTitle = undefined
    show('splitHud', false)
    splitShot = null
    show('film', false)
    motor?.mute()
    last = performance.now()
    if (state === 'opening') {
      setOpeningPack(false)
      hero.group.position.copy(course.point(0))
      const h0 = course.yaw(0)
      pose(hero.group, h0, h0, course.profile.grade(0))
      hero.group.visible = true
      menuBgmArmed = true
      menu()
      if (realF1Pool.length > 1) shuffleAiF1Grid()
      document.body.classList.add('revealGarage')
      $('shade').onanimationend = () => document.body.classList.remove('revealGarage')
    } else {
      // Keep dynamic weather's first clear stretch independent of skip time.
      if (weather === 9) sky.reset(weather, mode === 0 ? course.length : 0)
      drive()
    }
  }
  $('skipFilm').onclick = finishFilm
  let splitShot: {
    a: { group: T.Group; name: string; color: string; tag: string }
    b: { group: T.Group; name: string; color: string; tag: string }
    smooth: number
    idx: number
  } | null = null
  const filmDuration = (kind: Film) => kind === 'opening' ? opener.duration : duration[kind]
  function playFilm(kind: Film, dt: number) {
    const t = filmTime
    const car = hero.group
    const preview = kind === 'opening'
    const intro = grid(t)
    const pct = clamp(t / Math.max(0.01, filmDuration(kind)), 0, 1)
    progressBar.style.transform = 'scaleX(' + pct + ')'
    if (kind === 'opening') {
      text('filmPercent', Math.round(pct * 100) + '%')
      const title = openingTitle(t, opener.duration, opener.hold)
      fade.style.opacity = String(title.fade)
      logo.style.opacity = String(title.alpha)
      logo.style.transform = 'scale(' + (1.06 - title.alpha * 0.06) + ')'
      if (title.covered) {
        // No 3D rendering behind the opaque title.
        if (composite) {
          // The audio clock continues the receding engine tail under the title.
          motor?.mute(0.34)
          composite.dispose()
          composite = undefined
          splitShot = null
          show('splitHud', false)
          broadcast.style.opacity = '0'
        }
        return false
      }
    }
    if (sky.advance(dt) && sound) motor?.thunder()
    if (preview) {
      const { showcaseEnd: windowEnd, release: burnoutEnd, shots } = opener
      const { index: idx, u, elapsed, remaining } = openingShot(t)
      const beat = Math.floor(t / beatSeconds)
      if (t < windowEnd && beat !== lastBeat) {
        lastBeat = beat
        if (sound && audio) openingPulse(audio, beat)
      }
      const smooth = T.MathUtils.smoothstep(u, 0, 1)
      const blip = openingRev(idx, u)
      const activeIds = shots[idx] ?? []
      const entry = showcaseList[activeIds[0]]
      const entryB = activeIds.length > 1 ? showcaseList[activeIds[1]] : undefined
      splitShot = null
      const aerialEnd = burnoutEnd - burnoutDur
      if (t >= windowEnd && t < aerialEnd && showcaseList.length > 0) {
        for (const {model} of showcaseList) {
          for (const jet of model.exhaust) jet.visible = false
          if ('rearLight' in model) model.rearLight(false)
        }
        const fp = T.MathUtils.smoothstep(t, windowEnd, aerialEnd)
        const pFirst = showcaseList[0].group.position
        const pLast = showcaseList[showcaseList.length - 1].group.position
        // Keep both ends of the starting grid inside the letterbox.
        const middle = pFirst.clone().lerp(pLast, .5)
        const direction = pFirst.clone().sub(pLast).normalize()
        const across = new T.Vector3(direction.z, 0, -direction.x)
        const wide = camera.aspect >= 1.25
        const radius = pFirst.distanceTo(pLast) * .5 + 6
        const offset = wide ? across : direction
        camera.position.copy(middle).addScaledVector(offset, radius * .48)
        camera.position.y += radius * (wide ? 1.98 / camera.aspect : 2.24) * (1.05 - .12 * fp)
        camera.fov = 57
        camera.lookAt(middle)
        camera.updateProjectionMatrix()
      } else if (t >= aerialEnd && showcaseList.length > 0) {
        const seconds = t - burnoutEnd
        for (let i = 0; i < showcaseList.length; i++) {
          const { group, model, wheelAngles } = showcaseList[i]
          const { d, lane, rollAngle, extraSpin, pitch, slip } = launchPose(seconds, i)
          const heading = course.yaw(d)
          group.position.copy(course.point(d, lane))
          pose(group, heading, heading, course.laneGrade(d, lane), 0, pitch)
          model.wheels.forEach((wheel, wi) => {
            wheel.rotation.x = wheelAngles[wi] - rollAngle - (wi >= 2 ? extraSpin : 0)
          })
          if ('rearLight' in model) model.rearLight(slip > .1, .65 + .35 * slip)
          launchSmoke(seconds, i)
        }
        launchCamera(camera, course, seconds, showcaseList.length)
      } else if (entry) {
        if (idx !== lastShowcaseIdx) {
          lastShowcaseIdx = idx
          if (!entryB) {
            const bar = $('fbTeamBar')
            text('fbCarName', entry.name)
            text('fbMeta', entry.tag)
            bar.style.background = entry.color
            bar.style.color = entry.color
          }
        }
        for (const item of entryB ? [entry, entryB] : [entry]) {
          if (item.model && 'exhaust' in item.model) {
            for (const jet of item.model.exhaust) jet.visible = blip.pop
          }
          if (item.model && 'rearLight' in item.model && typeof item.model.rearLight === 'function') {
            item.model.rearLight(true, 0.45 + 0.4 * blip.rev)
          }
        }
        if (entryB) {
          // Activate true F1 split-screen: independent hero camera per half-screen!
          splitShot = { a: entry, b: entryB, smooth, idx }
          const barA = $('splitBarA')
          const barB = $('splitBarB')
          barA.style.background = entry.color
          barA.style.color = entry.color
          barB.style.background = entryB.color
          barB.style.color = entryB.color
          text('splitNameA', entry.name)
          text('splitMetaA', entry.tag)
          text('splitNameB', entryB.name)
          text('splitMetaB', entryB.tag)
        } else {
          detailCamera(camera, entry.group, idx, 1, smooth)
        }
      }
      if (sound) {
        const shot = t < windowEnd ? blip : packSound(t - burnoutEnd, showcaseList.length)
        motor?.update(box, shot.throttle > 0.15, false, sky, 0, shot)
      }
      const inDualShot = Boolean(entryB && t < windowEnd)
      show('splitHud', inDualShot)
      const opacity = t < windowEnd ? T.MathUtils.smoothstep(Math.min(elapsed, remaining), 0, shotBlendSeconds) : 0
      $('splitHud').style.opacity = String(inDualShot ? opacity : 0)
      broadcast.style.opacity = String(inDualShot ? 0 : opacity)
    } else {
      filmCamera(camera, kind, t, mode)
      caption.style.opacity = String(intro.caption)
      caption.style.transform = 'translateY(' + (1 - intro.caption) * 14 + 'px)'
      if (intro.blend > 0) {
        // Blend into the actual selected gameplay view, including the hood camera.
        shotCamera.copy(camera)
        camera.fov = 61
        follow(0)
        camera.position.lerp(shotCamera.position, 1 - intro.blend)
        camera.quaternion.slerp(shotCamera.quaternion, 1 - intro.blend)
        camera.fov = T.MathUtils.lerp(shotCamera.fov, 61, intro.blend)
        camera.updateProjectionMatrix()
      }
    }
    if (sound && !preview) {
      const rev = intro.rev
      motor?.update(box, rev > 0.16, false, sky, 0, {
        rev,
        distance: camera.position.distanceTo(car.position),
      })
    }
    world.environment(
      sky,
      car,
      -4,
      preview ? { lights: [0, 0], lens: lenses[fleet[selected].id] } : undefined,
    )
    return true
  }
  let last = performance.now()
  function loop(now: number) {
    const elapsed = Math.max(0, (now - last) / 1000)
    let dt = Math.min(elapsed, .05)
    last = now
    if (document.hidden) {
      requestAnimationFrame(loop)
      return
    }
    pollPad()
    if ((state === 'drive' || state === 'menu') && graphics.sample(elapsed)) resizeBuffer(false)
    if (sound) {
      const customMenuPlaying = menuBgmState === 'menu' && menuBgmAvailable && !menuBgm.paused
      music?.(
        customMenuPlaying || state === 'paused' || state === 'opening'
          ? 0
          : state === 'drive'
            ? 0.105
            : 0.195,
      )
    }
    if (state === 'opening' && introStage === 'lights') {
      lightsTime += Math.min(dt, 0.05)
      const totalTeams = showcaseOrder.length
      const loadedTeams = Math.min(totalTeams, loadedF1Map.size)
      const litCount = Math.min(5, Math.floor(lightsTime / 0.6))
      fpFill.style.transform = 'scaleX(' + (fleetReady ? 1 : loadedTeams / totalTeams) + ')'
      if (!lightsReady) {
        fpLights.forEach((el, idx) => el.classList.toggle('lit', idx < litCount))
        text(
          'fpStatus',
          loadedTeams >= totalTeams
            ? lang === 'zh'
              ? '全部 2026 赛车已就绪'
              : 'ALL 2026 CARS READY'
            : (lang === 'zh' ? '正在加载 2026 车阵  ·  ' : 'LOADING 2026 GRID  ·  ') +
              loadedTeams +
              ' / ' +
              totalTeams,
        )
        const minLightsDone = lightsTime >= 3.0
        if (fleetReady && minLightsDone) {
          buildShowcase()
          lightsReady = true
          fpLights.forEach((el) => {
            el.classList.remove('lit')
            el.classList.add('go')
          })
          text('fpStatus', loadedTeams === totalTeams
            ? (lang === 'zh' ? '准备就绪  ·  全部 2026 赛车已加载' : 'READY  ·  ALL 2026 CARS LOADED')
            : (lang === 'zh' ? '车阵就绪 · 备用模型 ' : 'GRID READY · FALLBACKS ') + (totalTeams - loadedTeams))
          text('fpStart', lang === 'zh' ? '点击开始' : 'CLICK TO START')
          warmupShowcaseGPU()
          show('fpStart', true)
        }
      }
      requestAnimationFrame(loop)
      return
    }
    if (state === 'opening' || state === 'grid') {
      filmTime += state === 'opening' ? Math.min(elapsed, .15) : dt
      if (filmTime >= filmDuration(state)) {
        finishFilm()
        dt = 0
      } else {
        if (!playFilm(state, dt)) {
          requestAnimationFrame(loop)
          return
        }
        if (splitShot && state === 'opening' && composite) {
          const { a, b, smooth, idx } = splitShot
          const w = innerWidth
          const h = innerHeight
          const savedFov = camera.fov
          const drawCar = (item: { group: T.Group }, shiftX: number, sign: number) => {
            camera.setViewOffset(w, h, shiftX, 0, w, h)
            detailCamera(camera, item.group, idx, sign, smooth)
            world.sky.position.copy(camera.position)
            renderer.render(scene, camera)
          }
          // Both views are composited in the same animation frame, under
          // the common letterbox, divider and name cards.
          drawCar(a, w * 0.25, idx % 2 === 0 ? 1 : -1)
          composite.captureLeft()
          drawCar(b, -w * 0.25, idx % 2 === 0 ? -1 : 1)
          camera.clearViewOffset()
          camera.fov = savedFov
          camera.updateProjectionMatrix()
        } else {
          world.sky.position.copy(camera.position)
          renderer.render(scene, camera)
        }
        if (state === 'opening' && composite && opener.shots.length && filmTime < opener.showcaseEnd + shotBlendSeconds) {
          const { index, elapsed, remaining } = openingShot(filmTime)
          composite.present(!!splitShot, index, elapsed, remaining)
        }
        requestAnimationFrame(loop)
        return
      }
    }
    if (state === 'drive') {
      // Recover ordinary 10–20 fps frames without simulating a long tab suspension.
      accumulator += dt ? Math.min(elapsed, .1) : 0
      while (accumulator >= fixed && state === 'drive') {
        step()
        accumulator -= fixed
      }
      if (state === 'drive') {
        trails.render(dt)
        drawHUD()
      }
    } else if (state === 'finished' && cooldown) {
      showResults(cooldown, dt)
    }
    if (sound && state === 'drive') {
      const gas = (brakeAssist.throttleScale > 0 && !key('brake') && flag!=='red' && !raceControl.pits.locked && key('throttle') && clock >= 0) || (clock < 0 && key('throttle') && key('brake'))
      motor?.update(box, gas, boost || (gas && launchBoost > 0), sky, speed)
    }
    if (state === 'drive') {
      if (useLine && !inCity() && !raceControl.pits.active) {
        const water=mode===0 && !raceControl.qualifying ? raceControl.pits.localWater : sky.wet
        line.show(course, progress.distance, speed, water, cfg, raceControl.grip(water))
      }
      else line.hide()
    }
    if (state === 'drive' || state === 'menu') {
      follow(dt)
      world.sky.position.copy(camera.position)
      if (state === 'menu') sky.advance(dt)
      world.environment(sky, hero.group, state === 'menu' ? 0 : clock)
      if (state === 'drive') fx.render(camera)
      try {
        showCrews()
        renderWithMirror()
      } finally {
        crews.clear()
      }
    }
    requestAnimationFrame(loop)
  }
  menuBgmArmed = !films
  menu()
  // Warm up shaders & GPU buffers before revealing the opening shot.
  if (films) beginFilm('opening')
  try {
    renderer.compile(scene, camera)
  } catch {
    /* Non-fatal if browser defers compilation */
  }
  document.body.classList.remove('loading')
  last = performance.now()
  requestAnimationFrame(loop)
}
init().catch((err) => {
  console.error(err)
  document.body.classList.remove('loading', 'filming')
  show('film', false)
  show('error', true)
})
