import { pathSide, pitLimit, pitLayout } from './pit-rules.ts'
import { MathUtils, type PerspectiveCamera } from 'three'
import { clamp, type Circuit } from './race.ts'
import { gripFactor } from './weather.ts'

type Rival = { finish: number; d: number; pace: number }
export const views = ['Orbit', 'Front', 'Crane', 'Side', 'Chase'] as const
const shotSeconds = 4.6

export function circuitKey(id: string, laps: number) {
  return 'circuit.' + id + '.' + laps + 'laps'
}

export function projectedFinish(finishLine: number, elapsed: number, rival: Rival) {
  return rival.finish || elapsed + Math.max(0, finishLine - rival.d) / Math.max(1, rival.pace)
}

// Project pending finishes only for the penalty window. No changes to the
// opponents' clocks or to the result as cars pass each other on the run-out.
export function circuitResult(course: Circuit, elapsed: number, penalty: number, rivals: Rival[], laps = 2) {
  const total = elapsed + penalty
  const ahead = rivals.filter(car =>
    (car.finish || penalty > 0) && projectedFinish(course.length * laps, elapsed, car) <= total)
  const place = ahead.length + 1
  const suffix = place >= 11 && place <= 13 ? 'TH' : ['ST', 'ND', 'RD'][place % 10 - 1] ?? 'TH'
  return { total, place, label: place + suffix }
}

// Separate from Progress, Rapier and the race clock. All motion after the
// chequered flag is visual, so the results can stay open for unlimited laps.
export class CooldownLap {
  course: Circuit
  distance: number
  side: number
  speed: number
  heading: number
  age = 0
  cinematic: boolean
  automatic: boolean
  view: number
  private shotStart = 0
  private offset: number
  private startD: number
  private yawError: number

  constructor(course: Circuit, d: number, side: number, speed: number, angle: number, cinematic: boolean) {
    this.course = course
    this.distance = d
    this.offset = this.side = side
    this.startD = d
    this.speed = speed
    this.heading = angle
    const error = angle - course.yaw(d)
    this.yawError = Math.atan2(Math.sin(error), Math.cos(error))
    this.cinematic = cinematic
    this.automatic = cinematic
    this.view = cinematic ? 0 : views.length - 1
  }

  select(step: number) {
    this.view = (this.view + step + views.length) % views.length
    this.shotStart = this.age
    this.automatic = false
  }

  toggleAuto() {
    this.automatic = !this.automatic
    this.shotStart = this.age
  }

  tick(dt: number, wet: number) {
    this.age += dt
    if (this.automatic && this.age - this.shotStart >= shotSeconds) {
      this.view = (this.view + 1) % views.length
      this.shotStart += shotSeconds
    }
    const rate = this.cinematic ? 0.22 + 0.78 * MathUtils.smoothstep(this.age, 0.85, 2.65) : 1
    const seconds = dt * rate
    const target = Math.min(34, this.course.pace(this.distance, 0) * 0.84) * Math.sqrt(gripFactor(wet))
    this.speed += clamp(target - this.speed, -18 * seconds, 6 * seconds)
    const l = pitLayout(this.course.id)
    const fromPit = this.offset*l.side > 12 && this.distance - this.startD < l.exit+32
    if (fromPit && this.distance - this.startD < l.limitOut) this.speed = Math.min(this.speed, pitLimit(this.course.id)/3.6)
    this.distance += this.speed * seconds
    const blend = MathUtils.smoothstep(this.age, 0, 3.2)
    const s = this.distance - this.startD
    this.side = fromPit ? (pathSide(s,l) + (this.offset - l.side*l.fast) * (1-MathUtils.smoothstep(s,0,19))) *
      (1-MathUtils.smoothstep(s,l.exit,l.exit+32)) : this.offset * (1 - blend)
    const yaw = this.course.yaw(this.distance)
    this.heading = yaw + this.yawError * (1 - MathUtils.smoothstep(this.age, 0, 1.25))
    return seconds
  }

  frame(camera: PerspectiveCamera) {
    const { course, distance, side, age } = this
    const portrait = camera.aspect < 1
    // Aim from the open side when the driver finishes close to a barrier.
    const inward = this.offset > 0 ? -1 : 1
    const wave = this.cinematic || this.automatic ? Math.sin(age * 0.64) : 0
    let orbit = 0, height = 2.65, radius = 8.4, fov = 47
    switch (views[this.view]) {
      case 'Orbit': {
        const sweep = MathUtils.smoothstep(age, 0, 4.25)
        orbit = inward * (2.42 * (1 - sweep) + 2.55 * Math.sin(Math.max(0, age - 4.25) * 0.38))
        height = 1.12 + sweep * (1.22 + 0.54 * wave)
        radius = 7.9
        break
      }
      case 'Front':
        orbit = inward * (Math.PI - 0.44 - 0.24 * wave)
        height = 0.82 + 0.22 * wave
        radius = 7.5
        fov = 39
        break
      case 'Crane':
        orbit = inward * (0.52 + 0.45 * wave)
        height = 4.95 + 0.48 * wave
        radius = 6.2
        fov = 54
        break
      case 'Side':
        orbit = inward * (Math.PI / 2 + 0.34 * wave)
        height = 1.26 + 0.48 * wave
        radius = 8.7
        break
      case 'Chase':
        orbit = inward * 0.17 * wave
        height = 2.65 + 0.45 * wave
        break
    }
    if (portrait) radius = 9.35
    const x = clamp(side + radius * Math.sin(orbit), -9.8, 9.8)
    const position = course.point(distance - radius * Math.cos(orbit), x)
    position.y += height
    const target = course.point(distance, side)
    target.y += 0.69
    camera.position.copy(position)
    camera.fov = portrait ? Math.max(52, 65 + 75 * (0.46 - camera.aspect))
      : fov + 24 * Math.max(0, 1.65 - camera.aspect)
    camera.lookAt(target)
    // Reserve the left third (lower third in portrait) for the result.
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2))
    if (portrait) camera.rotateX(-Math.atan(0.34 * half))
    else camera.rotateY(Math.atan(0.36 * half * camera.aspect))
    camera.updateProjectionMatrix()
  }
}
