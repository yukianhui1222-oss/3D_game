// Road centres are 32 metres apart. Each gate spans a single street.
export const route = [
  [0, -96],
  [0, -224],
  [192, -224],
  [416, -224],
  [416, 64],
  [192, 64],
  [192, 256],
  [-64, 256],
].map(([x, z], i, all) => {
  const [px, pz] = all[i - 1] ?? [0, 0]
  return { x, z, dx: Math.sign(x - px), dz: Math.sign(z - pz) }
})
export type Gate = (typeof route)[number]
export const relayTime = 12
export const extension = 9
export const gateRange = 6.5

export class Relay {
  index = 0
  left = relayTime
  get finished() {
    return this.index === route.length
  }
  get target() {
    return route[this.index]
  }
  update(dt: number, x: number, z: number) {
    if (this.finished || this.left <= 0) return false
    this.left = Math.max(0, this.left - dt)
    if (!this.left || Math.hypot(this.target.x - x, this.target.z - z) > gateRange) return false
    this.index++
    if (!this.finished) this.left += extension
    return true
  }
}

// Test a real crossing, in either direction. Merely waiting beside a gate never scores.
export function crosses(g: Gate, x: number, z: number, nx: number, nz: number) {
  const a = (x - g.x) * g.dx + (z - g.z) * g.dz
  const b = (nx - g.x) * g.dx + (nz - g.z) * g.dz
  if (!((a < 0 && b >= 0) || (a > 0 && b <= 0))) return false
  const t = a / (a - b)
  return Math.abs((x - g.x + (nx - x) * t) * g.dz - (z - g.z + (nz - z) * t) * g.dx) < gateRange
}

export class DriftChain {
  points = 0
  sliding = 0
  grace = 0
  best = 0
  total = 0
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.sliding / 0.75))
  }
  clear() {
    this.points = this.sliding = this.grace = 0
  }
  update(dt: number, slip: number, impact: boolean) {
    if (impact) {
      const lost = this.points
      this.clear()
      return -Math.round(lost)
    }
    if (slip > 3) {
      this.points += dt * slip * 15 * this.multiplier
      this.sliding += dt
      this.grace = 1.35
    } else if (this.grace > 0) {
      this.grace -= dt
      if (this.grace <= 0) {
        const scored = Math.round(this.points)
        this.best = Math.max(this.best, scored)
        this.total += scored
        this.clear()
        return scored
      }
    }
    return 0
  }
}
