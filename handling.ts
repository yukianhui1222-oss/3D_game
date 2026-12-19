import { clamp, type tunes } from './race.ts'
import { gripFactor, brakingFactor } from './weather.ts'
import { cruiseSpeed, type Gearbox } from './gearbox.ts'

type Tune = (typeof tunes)[number] & {
  brakes?: number
  turbo?: number
  aero?: number
  tyres?: number
}
type Road = { angle: number; offset: number; grade?: number } | null
type Controls = {
  turn: number
  throttle: boolean
  brake: boolean
  handbrake: boolean
  nitro: boolean
}
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
function ramp(x: number) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

// Use the velocity returned by Rapier each step so a collision also ends the slide naturally.
export class Handling {
  steer = 0
  slide = 0
  yawRate = 0
  cameraOffset = 0
  roll = 0
  pitch = 0
  private rollRate = 0
  private pitchRate = 0
  private recovery = 0

  reset() {
    this.steer = this.slide = this.yawRate = this.cameraOffset = this.recovery = 0
    this.roll = this.pitch = this.rollRate = this.pitchRate = 0
  }

  step(
    dt: number,
    cfg: Tune,
    angle: number,
    velocity: { x: number; z: number },
    controls: Controls,
    road: Road,
    box?: Gearbox,
    wet = 0,
    tyreGrip = 1,
    speedGain = 0,
  ) {
    const { turn, throttle, brake, handbrake, nitro } = controls
    const forward = velocity.x * Math.sin(angle) - velocity.z * Math.cos(angle)
    const lateral = velocity.x * Math.cos(angle) + velocity.z * Math.sin(angle)
    const speed = Math.abs(forward)
    const moving = clamp(speed * 0.26, 0, 1)
    const slipAngle = Math.atan2(lateral, Math.max(forward, 4))
    const countersteer = turn * slipAngle > 0.06 && forward > 0
    this.steer += (turn - this.steer) * ease(countersteer ? 17 : 11, dt)

    // Build rear slip only while cornering. Ease out more slowly than we enter.
    const corner = ramp(Math.max(Math.abs(this.steer), Math.abs(slipAngle) * 2) / 0.55)
    const target = handbrake ? ramp((forward - 6) / 7) * corner : 0
    this.slide += (target - this.slide) * ease(target > this.slide ? 9 : 5.2, dt)
    const blend = this.slide
    const boost = nitro && forward > 3
    const steering = (this.steer * cfg.turn * (1.48 + 0.49 * blend)) / (1 + speed * 0.011)
    // Feed in road alignment progressively. Never snap the heading at the guardrail.
    let assist = 0
    let edgeAssist = 0
    if (road) {
      const error = road.angle - angle
      const edge = ramp((Math.abs(road.offset) - 9.2) / 0.95)
      if (forward > 0) assist = Math.sin(error) * 0.86 * (1 - blend) * ramp((Math.cos(error) - 0.4) / 0.3)
      // Also let a stopped car pull away from the rail when the driver accelerates.
      if (forward > 0 || throttle) edgeAssist = Math.sin(error) * 1.2 * edge
    }
    const align = forward > 0 ? clamp(slipAngle, -0.6, 0.6) * (1 - target) * blend * 2.3 : 0
    this.recovery += (align - this.recovery) * ease(16, dt)
    const yawTarget = moving * (Math.sign(forward) * steering + assist + this.recovery) + edgeAssist
    this.yawRate += (yawTarget - this.yawRate) * ease(countersteer ? 23 : 17, dt)
    angle += this.yawRate * dt

    const sx = Math.sin(angle),
      cz = Math.cos(angle)
    let along = velocity.x * sx - velocity.z * cz
    let side = velocity.x * cz + velocity.z * sx
    // Net longitudinal acceleration in m/s². Above cruising speed, ease off
    // the excess only, so holding the throttle carries momentum out of nitro.
    const base = cruiseSpeed(cfg.boost)
    const cruise = base + (throttle && !brake && !handbrake ? speedGain : 0)
    let accel: number
    if (throttle) {
      if (along < 0) accel = 29
      else if (along > cruise) accel = -0.24 * (along - cruise)
      else
        accel =
          15 * cfg.acc * (1 + (cfg.turbo ?? 0) * ramp((along - 25) / 25)) * (1 - (along / cruise) ** 3)
    } else if (brake) {
      accel =
        (along > 0 ? -28 * brakingFactor(wet) * (cfg.brakes ?? 1) : -9) - 0.0039 * along * Math.abs(along)
    } else {
      // Keep low-speed engine braking, but let the car coast at highway speeds.
      accel = -0.0011 * along * Math.abs(along)
      if (!boost) accel -= along * (0.42 - 0.385 * ramp(speed / 45))
    }
    // Resolve gravity along the vehicle heading, including reversing and sliding.
    const grade = road?.grade ? road.grade * Math.cos(road.angle - angle) : 0
    const gravity = (9.81 * grade) / Math.hypot(1, grade)
    const power = accel + (boost ? 23 : 0)
    const drive = power > 0 && along >= 0 ? power * (box?.torque ?? 1) : power
    along += (drive - gravity * ramp(speed / 2)) * dt
    along *= Math.exp(-0.13 * blend * dt)
    // Redirect a portion of lateral momentum through the corner instead of dumping it on release.
    // Sprung mass lags the steering and brake inputs. Smooth load transfer
    // through changes of direction instead of applying instant grip loss.
    const rollTarget = clamp(this.yawRate * forward * 0.0018, -0.075, 0.075)
    const pitchTarget = clamp(drive * 0.00135, -0.05, 0.04)
    this.rollRate += ((rollTarget - this.roll) * 144 - 18 * this.rollRate) * dt
    this.pitchRate += ((pitchTarget - this.pitch) * 169 - 21 * this.pitchRate) * dt
    this.roll += this.rollRate * dt
    this.pitch += this.pitchRate * dt
    const load = ramp(Math.abs(this.roll) / 0.075)
    // Preserve the workshop's low-speed baseline below 25 m/s.
    const pressure = clamp((speed ** 2 - 25 ** 2) / (70 ** 2 - 25 ** 2), 0, 1)
    const downforce = 1 + (0.055 + (cfg.aero ?? 0)) * pressure
    const balance = 1 - load * (0.045 + 0.035 * blend + 0.035 * wet)
    const slideGrip = 2.6 * (1 + (cfg.tyres ?? 0) * 0.6)
    const grip = (cfg.grip + (slideGrip - cfg.grip) * blend) * gripFactor(wet) * downforce * balance * tyreGrip
    const remaining = side * Math.exp(-grip * dt)
    if (along > 0) along = Math.sqrt(along * along + 0.72 * blend * (side * side - remaining * remaining))
    side = remaining
    const limit = Math.min(base + 16, box?.ceiling ?? Infinity)
    if (along > limit) along = Math.max(limit, Math.min(forward, along))
    along = Math.max(-12, along)
    const slip = along > 6 ? Math.abs(side) * blend : 0
    // Bias the chase view towards travel while the rear steps out.
    this.cameraOffset += (clamp(slipAngle, -0.6, 0.6) * blend * 0.42 - this.cameraOffset) * ease(7, dt)
    return { angle, along, side, slip, boost, x: along * sx + side * cz, z: -along * cz + side * sx }
  }
}
