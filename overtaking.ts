import { clamp, type Circuit } from './race.ts'
import { calendar } from './calendar.ts'

export type Traffic = { d: number; side: number; pace: number }
type Zone = readonly [detection: number, opening: number, closing: number]

// Arcade zones measured on our splines, in metres from the second-lap line.
// Leave room for braking before the next turn, including for a boosted car.
export const zones: Record<string, readonly Zone[]> = {
  ...Object.fromEntries(calendar.map(c => [c.id, c.drs])),
  bay: [[5, 30, 95]],
  spielberg: [
    [8, 55, 176],
    [440, 515, 1050],
    [1345, 1420, 1860],
  ],
  interlagos: [
    [725, 800, 1170],
    [3510, 3610, 3920],
  ],
  melbourne: [
    [545, 610, 886],
    [2600, 2700, 3120],
    [3530, 3600, 3900],
  ],
  austin: [
    [8, 55, 165],
    [2380, 2460, 3200],
  ],
  bahrain: [
    [8, 55, 280],
    [2710, 2780, 3040],
    [4140, 4220, 4500],
  ],
  silverstone: [
    [1250, 1320, 1560],
    [4120, 4200, 4660],
  ],
  monza: [
    [8, 55, 350],
    [2980, 3060, 3390],
    [3870, 3950, 4590],
  ],
  spa: [
    [350, 435, 710],
    [1460, 1560, 1970],
  ],
}

type Wing = 'off' | 'armed' | 'open'
function driver() {
  return {
    draft: 0,
    drs: 'off' as Wing,
    gain: 0,
    lastD: NaN,
    crossed: [] as number[],
    detector: -1,
    stop: 0,
    open: 0,
  }
}

// One detector per car. Store actual crossing times instead of estimating
// a time gap from distance, which is unreliable when leaving a slow corner.
export class Overtaking {
  private drivers = Array.from({ length: 5 }, driver)

  reset() {
    this.drivers = this.drivers.map(driver)
  }

  resetPlayer() {
    // A return to a checkpoint must not grant a second attempt at a detector.
    this.drivers[4] = { ...driver(), crossed: this.player.crossed }
  }

  get player() {
    return this.drivers[4]
  }

  detect(course: Circuit, traffic: Traffic[], dt: number, elapsed: number) {
    const gates = zones[course.id] ?? []
    // Record all passages first so a photo finish at detection is independent
    // of which car happens to have the lower array index.
    for (let i = 0; i < traffic.length; i++) {
      const car = traffic[i]
      const state = this.drivers[i === traffic.length - 1 ? 4 : i]
      state.detector = -1
      const cur = car.d - course.length
      const prev = state.lastD
      if (cur > prev && cur - prev <= 10) {
        for (let z = 0; z < gates.length; z++) {
          const line = gates[z][0]
          if (prev < line && cur >= line && state.crossed[z] === undefined) {
            state.crossed[z] = elapsed - (dt * (cur - line)) / (cur - prev)
            state.detector = z
          }
        }
      }
      state.lastD = cur
    }
  }

  evaluate(
    course: Circuit,
    traffic: Traffic[],
    index: number,
    dt: number,
    wet: number,
    accelerating: boolean,
    target = Infinity,
  ) {
    const car = traffic[index]
    const state = this.drivers[index === traffic.length - 1 ? 4 : index]
    const distance = car.d - course.length
    const speed = clamp((car.pace - 15) / 25, 0, 1)
    let wake = 0
    if (accelerating && speed && distance < course.length) {
      for (const other of traffic) {
        if (other === car || other.pace < 18 || other.d >= 2 * course.length) continue
        const gap = course.delta(other.d, car.d)
        if (gap <= 4 || gap >= 60) continue
        const alignment = clamp(1 - Math.abs(other.side - car.side) / 3.2, 0, 1)
        wake = Math.max(wake, alignment * clamp((60 - gap) / 45, 0, 1) * clamp((gap - 4) / 5, 0, 1))
      }
    }
    state.draft += (wake * speed - state.draft) * (1 - Math.exp(-dt * (wake ? 5 : 10)))
    if (state.draft < 0.001 || !accelerating || !speed) state.draft = 0
    const z = state.detector
    if (z >= 0) {
      const time = state.crossed[z]
      const close = this.drivers.some(
        (other) => time > other.crossed[z] && time - other.crossed[z] <= 1 + 1e-8,
      )
      if (close) {
        const gates = zones[course.id]
        state.drs = 'armed'
        state.open = gates[z][1]
        state.stop = gates[z][2]
      }
    }
    if (
      wet > 0.07 ||
      !accelerating ||
      car.pace < 20 ||
      distance >= state.stop ||
      car.pace > target + state.gain + 0.1
    )
      state.drs = 'off'
    else if (state.drs === 'armed' && distance >= state.open) state.drs = 'open'

    // Additional target speed in m/s, capped independently of the nitro limiter.
    state.gain = 3 * state.draft + (state.drs === 'open' ? 5 * speed : 0)
    return state.gain
  }
}
