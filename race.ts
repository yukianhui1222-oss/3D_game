import { elevation } from './elevation.ts'
import { CatmullRomCurve3, Vector3, Vector2 } from 'three'
import { monza, silverstone, spa, bahrain } from './gp-lines.ts'
import { spielberg, interlagos, melbourne, austin } from './gp-expansion.ts'
import { calendarLines } from './calendar-lines.ts'
import { calendar } from './calendar.ts'
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

const curve = new CatmullRomCurve3(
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

// Uniform spacing keeps the smoothing radius in metres, even on sparse straights.
function resample(points: Vector2[], count: number, offset = 0) {
  const end = points.length
  const distances = [0]
  for (let i = 0; i < end; i++)
    distances.push(distances[i] + points[i].distanceTo(points[(i + 1) % end]))
  const length = distances[end]
  let j = 0
  return Array.from({ length: count }, (_, i) => {
    const d = ((length * i) / count + offset) % length
    if (d < distances[j]) j = 0
    while (distances[j + 1] <= d) j++
    return points[j]
      .clone()
      .lerp(points[(j + 1) % end], (d - distances[j]) / (distances[j + 1] - distances[j]))
  })
}

function grandPrix(
  coords: [number, number][],
  metres: number,
  radius: number,
  widen: number,
  start = 0,
  gridBack = 0,
) {
  const count = Math.round(metres / 2)
  const span = Math.ceil(radius * 1.5)
  const weights = Array.from({ length: span * 2 + 1 }, (_, i) =>
    Math.exp(-2 * ((i - span) / radius) ** 2),
  )
  const sum = weights.reduce((a, b) => a + b)
  function smooth(line: Vector2[]) {
    return line.map((_, i) => {
      const p = new Vector2()
      for (let j = 0; j < weights.length; j++)
        p.addScaledVector(line[(i + j - span + count) % count], weights[j] / sum)
      return p
    })
  }
  const raw = coords.map(([x, z]) => new Vector2(x, z))
  const line = smooth(resample(raw, count, start))
  // Open up hairpins before rounding them so the inside kerb never doubles back.
  const wide = line.map((p, i) => {
    const at = (n: number) => line[(i + n + count) % count]
    const tangent = at(3).clone().sub(at(-3)).normalize()
    const incoming = p.clone().sub(at(-38)),
      outgoing = at(38).clone().sub(p)
    const turn = Math.atan2(incoming.cross(outgoing), incoming.dot(outgoing))
    return p.clone().addScaledVector(new Vector2(tangent.y, -tangent.x), widen * Math.tanh(turn * 1.35))
  })
  const route = resample(smooth(resample(wide, count)), Math.round(metres / 6))
  const heading = route[1].clone().sub(route.at(-1)!).angle() + Math.PI / 2
  const origin = route[0].clone()
  const pts = route.map((p, i) => {
    p.sub(origin).rotateAround(new Vector2(), -heading)
    // Align surveyed grid noise with the pit wall, blending out before either bend.
    if (gridBack) {
      const d = (i * metres) / route.length
      const t = clamp(Math.min(d - 160, metres - d - gridBack) / 105, 0, 1)
      p.x *= t * t * (3 - 2 * t)
    }
    return new Vector3(p.x, 0, p.y)
  })
  const path = new CatmullRomCurve3(pts, true)
  path.arcLengthDivisions = count * 3
  const scale = metres / path.getLength()
  for (const p of pts) p.multiplyScalar(scale)
  path.updateArcLengths()
  return path
}

function circuit(
  id: string,
  name: string,
  style: string,
  description: string,
  colors: [string, string],
  path?: CatmullRomCurve3,
) {
  const length = path ? Math.round(path.getLength()) : curve.getLength()
  const count = path ? Math.ceil(length / 1.45) : 900,
    spacing = length / count
  const profile = elevation(id, length)
  const wrap = (d: number) => ((d % length) + length) % length
  const delta = (a: number, b: number) => wrap(a - b + length / 2) - length / 2
  function position(d: number) {
    const t = wrap(d) / length
    return (path ?? curve).getPointAt(t)
  }
  function yaw(d: number) {
    const v = position(d + 0.15).sub(position(d - 0.15))
    return Math.atan2(v.x, -v.z)
  }
  function point(d: number, offset = 0) {
    const p = position(d)
    p.y = profile.height(d)
    if (offset) {
      const a = yaw(d)
      p.x += Math.cos(a) * offset
      p.z += Math.sin(a) * offset
    }
    return p
  }
  const samples = Array.from({ length: count }, (_, i) => point(i * spacing))
  const angles = samples.map((_, i) => yaw(i * spacing))
  // Estimate the corner speed, then propagate braking backwards along the lap.
  const reach = Math.round(10 / spacing)
  const limits = angles.map((a, i) => {
    const curve =
      Math.abs(Math.sin(angles[(i + reach) % count] - angles[(i + count - reach) % count])) /
      (2 * reach * spacing)
    return clamp(Math.sqrt(14 / Math.max(0.001, curve)), 17, 75)
  })
  for (let j = count * 2 - 1; j >= 0; j--) {
    const i = j % count
    limits[i] = Math.min(limits[i], Math.sqrt(limits[(i + 1) % count] ** 2 + 2 * 15 * spacing))
  }
  function pace(d: number, driver: number) {
    if (!path) return 41 + driver * 2.1 - Math.abs(Math.sin(yaw(d + 44) - yaw(d))) * 18
    return limits[Math.round(wrap(d) / spacing) % count] * (0.9 + driver * 0.033)
  }
  const boards = new Map<number, number>()
  if (path)
    for (let i = 0; i < count; i++) {
      if (limits[i] > 32 || limits[(i + count - 1) % count] <= 32) continue
      for (const metres of [50, 100, 150]) {
        const index = (i + count - Math.round(metres / spacing)) % count
        if (
          limits[index] < 34 ||
          Math.abs(Math.sin(angles[index] - angles[(index + reach) % count])) > 0.1
        )
          break
        boards.set(index, metres)
      }
    }
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z)
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs)
  const scale = Math.min(306 / (maxX - minX), 248 / (maxZ - minZ))
  const project = (p: { x: number; z: number }) =>
    [180 + (p.x - (minX + maxX) / 2) * scale, 150 + (p.z - (minZ + maxZ) / 2) * scale] as const
  // The inner lane covers less horizontal distance for the same rise.
  function laneGrade(d: number, offset: number) {
    const slope = profile.grade(d)
    if (!slope || !offset) return slope
    const curvature = Math.sin(yaw(d + 1) - yaw(d - 1)) / 2
    return slope / Math.max(0.55, 1 - offset * curvature)
  }
  // Pre-index the neighbouring cells too, so the common driving query needs
  // only one lookup. Beyond a cell's width fall back to the full circuit.
  const cellSize = 32
  const buckets = new Map<number, number[]>()
  const cell = (x: number, z: number) => Math.floor(x / cellSize) + 65536 * Math.floor(z / cellSize)
  samples.forEach((p, i) => {
    const key = cell(p.x, p.z)
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const k = key + dx + dz * 65536
        const bucket = buckets.get(k)
        if (bucket) bucket.push(i)
        else buckets.set(k, [i])
      }
    }
  })
  // Both Suzuka decks share XZ. A progress hint selects the correct road for
  // a moving car, while scenery queries still see the closest of either deck.
  function near(x: number, z: number, progress?: number) {
    let min = Infinity,
      idx = 0
    const hint = id === 'suzuka' && progress !== undefined ? wrap(progress) : -1
    const local = Math.abs(hint - 2340) < 110 || Math.abs(hint - 4711) < 110
    const nearby = !local && buckets.get(cell(x, z))
    if (nearby) {
      for (const i of nearby) {
        const p = samples[i], sq = (p.x - x) ** 2 + (p.z - z) ** 2
        if (sq < min) {
          min = sq
          idx = i
        }
      }
    }
    if (min >= cellSize ** 2) {
      const first = local ? Math.floor((hint - 80) / spacing) : 0
      const end = local ? Math.ceil((hint + 80) / spacing) : count
      min = Infinity
      for (let i = first; i < end; i++) {
        const p = samples[i], sq = (p.x - x) ** 2 + (p.z - z) ** 2
        if (sq < min) {
          min = sq
          idx = i
        }
      }
    }
    let angle = angles[idx],
      dx = x - samples[idx].x,
      dz = z - samples[idx].z
    let d = idx * spacing + dx * Math.sin(angle) - dz * Math.cos(angle)
    // Correct the tangent approximation near the inside and outside of tight corners.
    if (path && min < 16 ** 2) {
      for (let pass = 0; pass < 2; pass++) {
        const p = position(d)
        angle = yaw(d)
        dx = x - p.x
        dz = z - p.z
        d += dx * Math.sin(angle) - dz * Math.cos(angle)
      }
    }
    const offset = dx * Math.cos(angle) + dz * Math.sin(angle)
    return {
      d: wrap(d),
      height: profile.height(d),
      grade: laneGrade(d, offset),
      offset,
      angle,
      distance: Math.sqrt(min),
    }
  }
  // Static barriers away from the bridge accept both layers. Dynamic cars
  // change layer well before the approach so there is no gap at the join.
  function collisionGroups(d: number, barrier = false) {
    if (id !== 'suzuka') return 0x00030003
    const at = wrap(d)
    const range = barrier ? 65 : 100
    const mask = Math.abs(at - 4711) < range ? 2 : Math.abs(at - 2340) < range ? 1 : 3
    return (mask << 16) | mask
  }
  return {
    id,
    collisionGroups,
    name,
    style,
    description,
    colors,
    length,
    count,
    samples,
    point,
    yaw,
    near,
    delta,
    project,
    pace,
    boards,
    profile,
    laneGrade,
  }
}
export const circuits = [
  circuit('bay', 'Bay City', 'Mixed', 'The original neon waterfront loop.', ['#39fbff', '#ff227e']),
  circuit(
    'bahrain',
    'Bahrain',
    'Sakhir',
    'Brake hard for Turn 1 and the tightening Turn 10.',
    ['#ffcb68', '#ff4e42'],
    grandPrix(bahrain, 5412, 22, 25),
  ),
  // The source starts at the old pits. Move the grid to Hamilton Straight.
  circuit(
    'silverstone',
    'Silverstone',
    'Great Britain',
    'Link Maggotts and Becketts onto Hangar Straight.',
    ['#6adaff', '#ff527c'],
    grandPrix(silverstone, 5891, 24, 20, 3165),
  ),
  circuit(
    'monza',
    'Monza',
    'Italy',
    'Full throttle through the park, then brake for the chicanes.',
    ['#59ffbc', '#ff4b51'],
    grandPrix(monza, 5793, 24, 16),
  ),
  circuit(
    'spa',
    'Spa-Francorchamps',
    'Belgium',
    'Round La Source and build speed for the Kemmel Straight.',
    ['#ffdc65', '#60d8ff'],
    grandPrix(spa, 7004, 33, 31),
  ),
  circuit(
    'spielberg',
    'Red Bull Ring',
    'Austria',
    'Climb to the hairpin, then dive back into the valley.',
    ['#ff6541', '#f4fafc'],
    grandPrix(spielberg, 4318, 25, 22, 0, 180),
  ),
  circuit(
    'interlagos',
    'Interlagos',
    'Brazil',
    'Attack the Senna S and carry speed up the hill to the line.',
    ['#ffe245', '#35e2a0'],
    grandPrix(interlagos, 4309, 21, 17, 0, 155),
  ),
  circuit(
    'melbourne',
    'Albert Park',
    'Australia',
    'Thread the lakeside chicane between the park and skyline.',
    ['#50e3ff', '#ffcf41'],
    grandPrix(melbourne, 5278, 21, 16, 0, 326),
  ),
  circuit(
    'austin',
    'Circuit of the Americas',
    'Austin, USA',
    'Brake uphill at Turn 1 and link the fast Texas esses.',
    ['#ff525f', '#47abff'],
    grandPrix(austin, 5513, 30, 27, 0, 185),
  ),
  ...calendar.map(({ id, name, region, description, colors, length, radius, widen, start }) =>
    circuit(id, name, region, description, colors, grandPrix(calendarLines[id], length, radius, widen, start, 160)),
  ),
]
export type Circuit = (typeof circuits)[number]

export class Progress {
  course: Circuit
  laps = 2
  constructor(course = circuits[0], laps = 2) {
    this.course = course
    this.laps = clamp(Math.round(laps), 1, 20)
  }
  distance = 0
  high = 0
  update(d: number) {
    const change = this.course.delta(d, this.distance)
    if (Math.abs(change) > 10) return
    this.distance += change
    this.high = Math.max(this.high, this.distance)
  }
  get lap() {
    return clamp(1 + Math.floor(this.high / this.course.length), 1, this.laps)
  }
  get finished() {
    return this.high >= this.laps * this.course.length
  }
  get checkpoint() {
    return this.high < 0 ? this.high : Math.floor(this.high / 75) * 75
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
