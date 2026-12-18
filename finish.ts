import { MathUtils, type PerspectiveCamera } from 'three'
import { clamp, type Circuit } from './race.ts'
import { gripFactor } from './weather.ts'

type Rival = { finish: number; d: number; pace: number }

// Project pending finishes only for the penalty window. No changes to the
// opponents' clocks or to the result as cars pass each other on the run-out.
export function circuitResult(course: Circuit, elapsed: number, penalty: number, rivals: Rival[]) {
  const total = elapsed + penalty
  const ahead = rivals.filter(({ finish, d, pace }) => {
    if (finish) return finish <= total
    return penalty > 0 && (course.length * 2 - d) / Math.max(1, pace) <= penalty
  })
  const place = ahead.length + 1
  const suffix = ['ST', 'ND', 'RD'][place - 1] ?? 'TH'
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
  private offset: number
  private yawError: number

  constructor(course: Circuit, d: number, side: number, speed: number, angle: number, cinematic: boolean) {
    this.course = course
    this.distance = d
    this.offset = this.side = side
    this.speed = speed
    this.heading = angle
    const error = angle - course.yaw(d)
    this.yawError = Math.atan2(Math.sin(error), Math.cos(error))
    this.cinematic = cinematic
  }

  tick(dt: number, wet: number) {
    this.age += dt
    const rate = this.cinematic ? 0.22 + 0.78 * MathUtils.smoothstep(this.age, 0.85, 2.65) : 1
    const seconds = dt * rate
    const target = Math.min(34, this.course.pace(this.distance, 0) * 0.84) * Math.sqrt(gripFactor(wet))
    this.speed += clamp(target - this.speed, -18 * seconds, 6 * seconds)
    this.distance += this.speed * seconds
    const blend = MathUtils.smoothstep(this.age, 0, 3.2)
    this.side = this.offset * (1 - blend)
    const yaw = this.course.yaw(this.distance)
    this.heading = yaw + this.yawError * (1 - MathUtils.smoothstep(this.age, 0, 1.25))
    return seconds
  }

  frame(camera: PerspectiveCamera) {
    const { course, distance, side, age } = this
    const portrait = camera.aspect < 1
    const sweep = this.cinematic ? MathUtils.smoothstep(age, 0, 4.25) : 1
    const drift = this.cinematic ? Math.sin(Math.max(0, age - 4.25) * 0.33) : 0
    // Start on the infield side of the car, even when it finishes near a wall.
    const orbit = (this.offset > 0 ? -1 : 1) * (2.42 * (1 - sweep) + 0.91 * drift)
    const radius = portrait ? 9.35 : 7.2 + 1.05 * sweep
    const x = clamp(side + radius * Math.sin(orbit), -9.8, 9.8)
    const position = course.point(distance - radius * Math.cos(orbit), x)
    position.y += 1.12 + sweep * (1.64 + 0.5 * drift)
    const target = course.point(distance, side)
    target.y += 0.69
    camera.position.copy(position)
    camera.fov = portrait ? 64 : 44 + 6 * sweep + 18 * Math.max(0, 1.62 - camera.aspect)
    camera.lookAt(target)
    // Reserve the left third (lower third in portrait) for the result.
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2))
    if (portrait) camera.rotateX(-Math.atan(0.34 * half))
    else camera.rotateY(Math.atan(0.36 * half * camera.aspect))
    camera.updateProjectionMatrix()
  }
}
