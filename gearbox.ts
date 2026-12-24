import { clamp } from './race.ts'
import type { Spec } from './garage.ts'

// Synthetic arcade profiles, not factory measurements. Harmonics use crankshaft speed.
export const engines = {
  1: { idle: 850, red: 7400, cylinders: 4, tone: [0.23, 1, 0.14, 0.47, 0.12, 0.22], filter: 710 },
  2: {
    idle: 1000,
    red: 9000,
    cylinders: 6,
    tone: [0.16, 0.39, 1, 0.12, 0.13, 0.56, 0.12, 0.09, 0.35],
    filter: 1450,
  },
  3: {
    idle: 1100,
    red: 9600,
    cylinders: 12,
    tone: [0.08, 0.1, 0.57, 0.09, 0.11, 1, 0, 0.09, 0.27, 0, 0, 0.5],
    filter: 1950,
  },
  4: {
    idle: 1200,
    red: 10200,
    cylinders: 10,
    tone: [0.07, 0.24, 0.11, 0.26, 1, 0.25, 0.06, 0, 0.05, 0.65],
    filter: 2200,
  },
  5: {
    idle: 800,
    red: 7700,
    cylinders: 8,
    tone: [0.47, 0.89, 0.52, 1, 0.24, 0.22, 0.26, 0.4],
    filter: 690,
  },
  6: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.57, 0.03, 0.02, 0.35, 0, 0.01, 0.16],
    filter: 4200,
  },
  7: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.58, 0.03, 0.02, 0.34, 0, 0.01, 0.16],
    filter: 4200,
  },
  8: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.56, 0.03, 0.02, 0.36, 0, 0.01, 0.16],
    filter: 4200,
  },
  9: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.55, 0.03, 0.02, 0.37, 0, 0.01, 0.16],
    filter: 4200,
  },
  10: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.54, 0.03, 0.02, 0.38, 0, 0.01, 0.16],
    filter: 4200,
  },
  11: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.53, 0.03, 0.02, 0.39, 0, 0.01, 0.16],
    filter: 4200,
  },
  12: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.52, 0.03, 0.02, 0.4, 0, 0.01, 0.16],
    filter: 4200,
  },
  13: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.51, 0.03, 0.02, 0.41, 0, 0.01, 0.16],
    filter: 4200,
  },
  14: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.5, 0.03, 0.02, 0.42, 0, 0.01, 0.16],
    filter: 4200,
  },
  15: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.49, 0.03, 0.02, 0.43, 0, 0.01, 0.16],
    filter: 4200,
  },
  16: {
    idle: 3700,
    red: 12800,
    cylinders: 6,
    tone: [0.09, 0.14, 1, 0.08, 0.04, 0.48, 0.03, 0.02, 0.44, 0, 0.01, 0.16],
    filter: 4200,
  },
} satisfies Record<
  Spec['id'],
  { idle: number; red: number; cylinders: number; tone: number[]; filter: number }
>

// Fractions of top speed at redline. Eighth includes headroom for a full nitro charge.
const ratios = [0.236, 0.374, 0.504, 0.635, 0.765, 0.88, 0.995, 1.14]
const formulaRatios = [0.275, 0.37, 0.453, 0.534, 0.617, 0.702, 0.793, 1.0]
export function cruiseSpeed(boost: number) {
  return 78 * (1 + 0.7 * (boost - 1))
}
export class Gearbox {
  gear = 1
  rpm = 0
  reverse = false
  cut = 0
  blip = 0
  flash = 0
  private delay = 0
  private loaded = false
  private request = 0
  private lockout = 0
  limit = 94
  engine = engines[2]
  private ratios = ratios
  get formula() {
    return (
      this.engine === engines[6] ||
      this.engine === engines[7] ||
      this.engine === engines[8] ||
      this.engine === engines[9] ||
      this.engine === engines[10] ||
      this.engine === engines[11] ||
      this.engine === engines[12] ||
      this.engine === engines[13] ||
      this.engine === engines[14] ||
      this.engine === engines[15] ||
      this.engine === engines[16]
    )
  }
  manual = false
  reset(id: Spec['id'], boost: number) {
    this.engine = engines[id]
    this.ratios = this.formula ? formulaRatios : ratios
    this.limit = cruiseSpeed(boost) + 16
    this.gear = 1
    this.reverse = this.loaded = false
    this.rpm = this.engine.idle
    this.cut = this.blip = this.delay = this.flash = this.request = this.lockout = 0
  }
  shift(dir: 1 | -1) {
    if (this.manual && !this.reverse) this.request = dir
  }
  get ceiling() {
    return this.limit * this.ratios[this.gear - 1]
  }
  recommendedGear(forward: number): number {
    const v = Math.max(0, forward)
    if (this.reverse) return 1
    let g = this.gear
    while (g < 8 && v >= this.limit * this.ratios[g - 1] * 0.955) g++
    while (g > 1 && v < this.limit * this.ratios[g - 2] * (this.formula ? 0.84 : 0.78)) g--
    return g
  }
  gearForSpeed(forward: number): number {
    const v = Math.max(0, forward)
    for (let g = 1; g <= 8; g++) {
      if (v <= this.limit * this.ratios[g - 1] * 0.92) return g
    }
    return 8
  }
  get torque() {
    const load = this.rpm / this.engine.red
    const low = this.gear === 1 ? 1 : 0.44 + 0.56 * clamp((load - 0.15) / 0.45, 0, 1)
    return low * (1 - (this.formula ? 0.18 : 0.54) * this.cut)
  }
  tick(dt: number, forward: number, gas: boolean, boost: boolean, wheelspin = 0) {
    const v = Math.max(0, forward)
    this.reverse = forward < -0.5
    this.cut = Math.max(0, this.cut - dt / (this.formula ? 0.045 : 0.09))
    this.blip = Math.max(0, this.blip - dt / (this.formula ? 0.105 : 0.16))
    this.delay = Math.max(0, this.delay - dt)
    this.flash = Math.max(0, this.flash - dt)
    this.lockout = Math.max(0, this.lockout - dt)
    const prev = this.gear
    let next = prev
    if (this.reverse) next = 1
    else if (this.manual) next = clamp(prev + this.request, 1, 8)
    else if (!this.delay || v < 5) {
      if (v >= this.ceiling * 0.955 && prev < 8) next++
      while (next > 1 && v < this.limit * this.ratios[next - 2] * (this.formula ? 0.84 : 0.78)) {
        next--
        if (this.formula && v > 5) break
      }
    }
    this.request = 0
    if (next !== prev && (next > prev || v <= this.limit * this.ratios[next - 1])) {
      this.gear = next
      this.delay = this.formula ? 0.045 : 0.14
      if (next > prev) this.cut = 1
      else if (v > 7) this.blip = 1
    }
    const firing = gas || boost
    const pop =
      !this.lockout &&
      !this.reverse &&
      this.loaded &&
      this.rpm > this.engine.red * 0.65 &&
      (this.gear > prev || !firing)
    if (pop) {
      this.flash = 0.115
      this.lockout = 0.32
    }
    this.loaded = firing
    const { red, idle } = this.engine
    const launch = this.formula && gas && !this.reverse && this.gear === 1
    // Slip raises engine speed, but road speed still controls automatic shifts.
    const drivenSpeed = this.formula && (gas || boost) ? v * (1 + wheelspin) : v
    const target = clamp(
      (this.reverse ? -forward / 13 : drivenSpeed / this.ceiling) * red +
        this.blip * (this.formula ? 1100 : 550),
      launch ? 6200 + 135 * v + wheelspin * 2800 : idle,
      red,
    )
    const response = this.formula ? (launch && v < 5 ? 13 : 54) : 29
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt * response))
    return pop
  }
}
