import { f1Pace } from './collision.ts'
import { clamp, type Circuit } from './race.ts'
import { brakingFactor, gripFactor } from './weather.ts'
import { Overtaking, type Traffic } from './overtaking.ts'

export type Rival = { d: number; side: number; pace: number; finish: number }
// Distances are metres. A late braker takes smaller gaps but runs wide more often.
const drivers = [
  { attack: 2, defend: 8, error: 0.05, line: 1.1 },
  { attack: 5, defend: 16, error: 0.12, line: 1.6 },
  { attack: 8, defend: 10, error: 0.2, line: 2 },
  { attack: 6, defend: 13, error: 0.08, line: 2.4 },
]
function brain() {
  return { target: 0, hold: 0, check: 0, mistake: 0, wide: 0, decision: 'line' }
}

function targetPace(course: Circuit, d: number, driver: number, wet: number, scale: number, formula = false) {
  const grade = course.profile.grade(d)
  const gravity = (9.81 * grade) / Math.hypot(1, grade)
  if (formula) return {
    pace: (f1Pace(course, d, driver) - gravity * 1.4) * scale * Math.sqrt(gripFactor(wet)),
    accel: 31 - gravity,
    brake: 32 * brakingFactor(wet) + gravity,
  }
  return {
    pace: (course.pace(d, driver) * scale - gravity * 1.6) * Math.sqrt(gripFactor(wet)),
    accel: 19.5 - gravity,
    brake: 26 * brakingFactor(wet) + gravity,
  }
}

// Standing-start reference lap with the same power, slope and corner limits as the race.
export function qualifyingTimes(course: Circuit, wet: number, count = drivers.length, formula = false) {
  return Array.from({ length: count }, (_, i) => {
    // Spread a larger grid across the same pace range as the four driving styles.
    const style = count <= drivers.length ? i : i * (drivers.length - 1) / (count - 1)
    let d = 0,
      v = 0,
      t = 0
    const dt = 0.1
    while (d < course.length) {
      const goal = targetPace(course, d, formula ? i : style, wet, 1, formula)
      v += clamp(goal.pace - v, -goal.brake * dt, goal.accel * dt)
      d += v * dt
      t += dt
    }
    return t - (d - course.length) / v
  })
}

export class RivalField {
  readonly overtaking = new Overtaking()
  private plans = drivers.map(brain)
  private seed = 1

  reset(seed: number) {
    this.overtaking.reset()
    this.seed = seed >>> 0
    this.plans = drivers.map(brain)
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  step(
    course: Circuit,
    rivals: Rival[],
    player: Traffic,
    dt: number,
    elapsed: number,
    wet: number,
    scale: number,
    accelerating = false,
    totalLaps = 2,
    pitControlled: boolean[] = [],
    tyrePace: number[] = [],
    limits: number[] = [],
    additional: Traffic[] = [],
    conditions?: { formula: boolean; water: number[]; penalty: (i: number) => number },
  ) {
    // All four drivers decide from one pre-step snapshot. Reserve planned lanes
    // as well as current ones so two cars don't dive into the same opening.
    const traffic: Traffic[] = [...rivals, player, ...additional]
    // Overtaking indexes the player last. The collision pass expects the player directly after rivals.
    const aero = additional.length ? [...rivals, ...additional, player] : traffic
    this.overtaking.detect(course, aero, dt, elapsed)
    const gain = this.overtaking.evaluate(course, aero, aero.length - 1, dt, wet, accelerating)
    const next = rivals.map((car, i) => {
      const style = drivers[i],
        plan = this.plans[i]
      const water = conditions?.water[i] ?? wet
      const goal = targetPace(course, car.d, i, water, scale, conditions?.formula)
      goal.pace *= tyrePace[i] ?? 1
      const bend = Math.sin(course.yaw(car.d + 36) - course.yaw(car.d))
      goal.pace += this.overtaking.evaluate(
        course,
        aero,
        i,
        dt,
        water,
        Math.abs(bend) < 0.16 && !plan.mistake,
        goal.pace,
      )
      const line = clamp(bend * 4, -1, 1) * style.line
      let leader: Traffic | undefined,
        gap = 100,
        threat: Traffic | undefined,
        threatGap = -100
      const clear = (target: number) =>
        traffic.every((other, j) => {
          if (other === car) return true
          const ahead = course.delta(other.d, car.d)
          if (ahead < -7 - Math.max(0, other.pace - car.pace) * 0.5 || ahead > 13) return true
          return (
            Math.abs(target - other.side) > 3.2 &&
            (!this.plans[j]?.hold || Math.abs(target - this.plans[j].target) > 3.2)
          )
        })
      for (const other of traffic) {
        if (other === car) continue
        const ahead = course.delta(other.d, car.d)
        if (ahead > 0 && ahead < gap && Math.abs(other.side - car.side) < 3.2) {
          leader = other
          gap = ahead
        }
        if (ahead < -5.5 && ahead > -(style.defend + 16) && other.pace > car.pace + 0.55 && ahead > threatGap) {
          threat = other
          threatGap = ahead
        }
      }

      plan.hold = Math.max(0, plan.hold - dt)
      plan.mistake = Math.max(0, plan.mistake - dt)
      plan.check -= dt
      if (plan.check <= 0 && Math.abs(bend) > 0.28 && car.pace > 18) {
        plan.check = 7 + 5 * this.random()
        if (this.random() < style.error * (1 + water)) {
          plan.mistake = 1.2
          plan.wide = -Math.sign(bend) * 5
          plan.hold = 0
        }
      }
      if (plan.mistake > 0) {
        plan.decision = 'wide'
        plan.target = plan.wide
        goal.pace *= 0.74
      } else if (!plan.hold) {
        plan.target = line
        plan.decision = 'line'
        if (leader && gap < 10 + style.attack && goal.pace > leader.pace + 0.5) {
          const first = leader.side > 0 ? -1 : 1
          for (const sign of [first, -first]) {
            const target = clamp(leader.side + sign * 4.6, -7, 7)
            if (clear(target)) {
              plan.target = target
              plan.hold = 1.8
              plan.decision = 'pass'
              break
            }
          }
        } else if (threat) {
          const bendAhead = Math.sin(course.yaw(car.d + 72) - course.yaw(car.d + 22))
          const coverCorner = Math.abs(bend) > 0.12 || Math.abs(bendAhead) > 0.18
          const apexSign = Math.sign(Math.abs(bend) > 0.08 ? bend : bendAhead)
          const blockLane = coverCorner
            ? clamp(apexSign * 4.1, -6.5, 6.5)
            : clamp(threat.side, -6.3, 6.3)
          if (clear(blockLane)) {
            plan.target = blockLane
            plan.hold = 1.35
            plan.decision = 'defend'
          }
        }
      }
      if (leader) goal.pace = Math.min(goal.pace, Math.max(0, leader.pace + (gap - 6) * 1.6))
      const pace = car.pace + clamp(goal.pace - car.pace, -goal.brake * dt, goal.accel * dt)
      const limit = (3.8 + style.attack * 0.25) * gripFactor(water) * dt
      const side = car.side + clamp((plan.target - car.side) * 3 * dt, -limit, limit)
      return { pace, side }
    })

    // Resolve side-by-side moves in pairs before committing any positions.
    for (let i = 0; i < rivals.length; i++) {
      const car = rivals[i],
        move = next[i]
      for (let j = i + 1; j < traffic.length; j++) {
        const otherIndex = j === rivals.length ? -1 : j > rivals.length ? j - 1 : j
        if (pitControlled[i] || pitControlled[otherIndex]) continue
        const other = traffic[j],
          future = next[j] ?? other
        const gap = course.delta(other.d, car.d)
        if (Math.abs(gap) > 8) continue
        if (Math.abs(gap) < 6 && Math.abs(move.side - future.side) < 3) {
          const dir = Math.sign(car.side - other.side) || 1
          move.side = clamp(car.side + dir * 4 * dt, -7, 7)
          if (next[j]) next[j].side = clamp(other.side - dir * 4 * dt, -7, 7)
        }
        if (Math.abs(move.side - future.side) < 3 && next[j]) {
          const front = gap > 0 ? future : move,
            back = gap > 0 ? move : future
          back.pace = Math.min(back.pace, front.pace + Math.max(0, Math.abs(gap) - 5.5) / dt)
        }
      }
    }
    rivals.forEach((car, i) => {
      if (pitControlled[i]) return
      Object.assign(car, next[i])
      car.pace = Math.min(car.pace,limits[i]??Infinity)
      car.d += car.pace * dt
      if (!car.finish && car.d >= course.length * totalLaps)
        car.finish = elapsed - (car.d - course.length * totalLaps) / Math.max(car.pace, 1) + (conditions?.penalty(i) ?? 0)
    })
    return gain
  }
}
