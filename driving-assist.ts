import { clamp, type Circuit } from './race.ts'
import { brakingFactor, gripFactor } from './weather.ts'

// Sample the centreline once. AI pace also contains driver skill, a straight-line
// speed cap and a braking zone, none of which should limit the player's throttle.
const profiles = new WeakMap<Circuit, Float32Array>()
function radii(course: Circuit) {
  let data = profiles.get(course)
  if (!data) {
    data = new Float32Array(Math.ceil(course.length / 4))
    for (let i = 0; i < data.length; i++) {
      const d = i * course.length / data.length
      const delta = course.yaw(d + 9) - course.yaw(d - 9)
      const bend = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))
      data[i] = 18 / Math.max(.0001, bend)
    }
    profiles.set(course, data)
  }
  return data
}

export class BrakeAssist {
  pressure = 0
  throttleScale = 1

  reset() {
    this.pressure = 0
    this.throttleScale = 1
  }

  step(dt: number, course: Circuit, d: number, speed: number, formula: boolean,
    wet: number, grip: number, slip: number, brakes = 1) {
    if (speed <= 12) {
      this.reset()
      return 0
    }
    const radiiM = radii(course)
    const step = course.length / radiiM.length
    const start = Math.floor(d / step)
    let i = ((start % radiiM.length) + radiiM.length) % radiiM.length
    const surface = gripFactor(wet) * grip * (1 - .2 * slip)
    const decel = (formula ? 30 : 23) * brakes * brakingFactor(wet) * grip * (1 - .18 * slip)
    // v² = apex² + 2as. Reserve reaction time for the pressure ramp, scan past
    // the line and interpolate distance continuously between centreline samples.
    const margin = 3 + speed * .14
    const horizon = Math.min(course.length, 600, margin + speed ** 2 / (2 * decel))
    let limitSq = Infinity
    for (let ahead = start * step - d; ahead <= horizon; ahead += step) {
      const radius = radiiM[i]
      const lateral = formula ? clamp(20 + .105 * radius, 22, 47) : 16
      const apexSq = Math.max(16 ** 2, radius * lateral * surface)
      limitSq = Math.min(limitSq, apexSq + 2 * decel * Math.max(0, ahead - margin))
      i = (i + 1) % radiiM.length
    }
    // Ease out of the throttle before engaging the brakes. On a constant
    // radius the car can settle on partial power instead of cycling every tick.
    const reserve = Math.sqrt(limitSq) - speed
    this.throttleScale = clamp((reserve - 1.6) / 3, 0, 1)
    const demand = clamp((1.5 - reserve) / 5, 0, 1)
    this.pressure += clamp(demand - this.pressure, -8 * dt, 10 * dt)
    return this.pressure
  }
}
