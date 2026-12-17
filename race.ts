import { CatmullRomCurve3, Vector3 } from 'three'

export const curve = new CatmullRomCurve3(
  [
    [0, 0],
    [0, -165],
    [48, -260],
    [215, -294],
    [325, -246],
    [390, -110],
    [520, -50],
    [560, 60],
    [490, 141],
    [325, 154],
    [239, 215],
    [130, 260],
    [24, 194],
    [0, 100],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
)
curve.arcLengthDivisions = 1600
export const length = curve.getLength(),
  count = 900,
  spacing = length / count,
  limit = 11.5
export const wrap = (d: number) => ((d % length) + length) % length
export const samples = curve.getSpacedPoints(count).slice(0, -1)
export function point(d: number, offset = 0) {
  const u = wrap(d) / length
  const p = curve.getPointAt(u)
  if (offset) {
    const t = curve.getTangentAt(u)
    p.x -= t.z * offset
    p.z += t.x * offset
  }
  return p
}
export function yaw(d: number) {
  const t = curve.getTangentAt(wrap(d) / length)
  return Math.atan2(t.x, -t.z)
}
export function near(x: number, z: number) {
  let min = Infinity,
    idx = 0
  for (let i = 0; i < count; i++) {
    const p = samples[i],
      sq = (p.x - x) ** 2 + (p.z - z) ** 2
    if (sq < min) {
      idx = i
      min = sq
    }
  }
  const a = samples[(idx + count - 1) % count],
    b = samples[(idx + 1) % count]
  const angle = Math.atan2(b.x - a.x, a.z - b.z),
    dx = x - samples[idx].x,
    dz = z - samples[idx].z
  return {
    d: wrap(idx * spacing + dx * Math.sin(angle) - dz * Math.cos(angle)),
    offset: dx * Math.cos(angle) + dz * Math.sin(angle),
    angle,
  }
}
export const delta = (a: number, b: number) => wrap(a - b + length / 2) - length / 2
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
export class Progress {
  distance = 0
  high = 0
  update(d: number) {
    const change = delta(d, this.distance)
    if (Math.abs(change) > 10) return
    this.distance += change
    this.high = Math.max(this.high, this.distance)
  }
  get lap() {
    return clamp(1 + Math.floor(this.high / length), 1, 2)
  }
  get finished() {
    return this.high >= 2 * length
  }
  get checkpoint() {
    return Math.floor(this.high / 75) * 75
  }
  reset() {
    this.distance = this.checkpoint
  }
}
export const modes = ['Circuit race', 'Free drive', 'Hot pursuit', 'Neon relay']
export const tunes = [
  { name: 'Street', grip: 7, turn: 1, acc: 1, boost: 1 },
  { name: 'Drift', grip: 4.8, turn: 1.15, acc: 0.94, boost: 1 },
  { name: 'Turbo', grip: 6, turn: 0.95, acc: 1.14, boost: 1.16 },
]
