import { CatmullRomCurve3, Vector3, Path, Vector2 } from 'three'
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

// Each corner joins tangent straights with a circular arc. The start lies on
// the northbound straight at the origin so every layout shares the same grid.
type Vertex = [number, number, number]
function rounded(corners: Vertex[]) {
  const path = new Path()
  const pts = corners.map(([x, z]) => new Vector2(x, z))
  path.moveTo(0, 0)
  let lastExit = new Vector2()
  corners.forEach(([, , radius], i) => {
    const here = pts[i]
    const incoming = here
      .clone()
      .sub(pts[(i + pts.length - 1) % pts.length])
      .normalize()
    const outgoing = pts[(i + 1) % pts.length].clone().sub(here).normalize()
    const sweep = Math.atan2(incoming.cross(outgoing), incoming.dot(outgoing))
    const trim = radius * Math.tan(Math.abs(sweep) / 2)
    const entry = here.clone().addScaledVector(incoming, -trim)
    if (entry.clone().sub(lastExit).dot(incoming) < -0.001)
      throw Error('Overlapping turns at ' + here.toArray())
    const center = entry
      .clone()
      .addScaledVector(new Vector2(-incoming.y, incoming.x), Math.sign(sweep) * radius)
    const start = Math.atan2(entry.y - center.y, entry.x - center.x)
    path.lineTo(entry.x, entry.y)
    path.absarc(center.x, center.y, radius, start, start + sweep, sweep < 0)
    lastExit = here.clone().addScaledVector(outgoing, trim)
  })
  if (lastExit.y < 0) throw Error('Start must lie on a straight')
  path.lineTo(0, 0)
  return path
}

function circuit(
  id: string,
  name: string,
  style: string,
  description: string,
  colors: [string, string],
  corners?: Vertex[],
) {
  const path = corners ? rounded(corners) : null
  const length = path ? path.getLength() : curve.getLength()
  const count = path ? Math.ceil(length / 1.65) : 900,
    spacing = length / count
  const wrap = (d: number) => ((d % length) + length) % length
  const delta = (a: number, b: number) => wrap(a - b + length / 2) - length / 2
  function position(d: number) {
    const t = wrap(d) / length
    if (!path) return curve.getPointAt(t)
    const p = path.getPoint(t)
    return new Vector3(p.x, 0, p.y)
  }
  function yaw(d: number) {
    const v = position(d + 0.15).sub(position(d - 0.15))
    return Math.atan2(v.x, -v.z)
  }
  function point(d: number, offset = 0) {
    const p = position(d)
    if (offset) {
      const a = yaw(d)
      p.x += Math.cos(a) * offset
      p.z += Math.sin(a) * offset
    }
    return p
  }
  const samples = Array.from({ length: count }, (_, i) => position(i * spacing))
  const angles = samples.map((_, i) => yaw(i * spacing))
  function bend(d: number) {
    if (!path) return Math.abs(Math.sin(yaw(d + 44) - yaw(d)))
    const index = Math.round(wrap(d) / spacing) % count
    const first = angles[index],
      mid = angles[(index + Math.round(33 / spacing)) % count],
      last = angles[(index + Math.round(66 / spacing)) % count]
    return Math.min(1, Math.max(Math.abs(Math.sin(mid - first)), Math.abs(Math.sin(last - mid))) * 1.52)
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
  function near(x: number, z: number) {
    let min = Infinity,
      idx = 0
    for (let i = 0; i < count; i++) {
      const p = samples[i],
        sq = (p.x - x) ** 2 + (p.z - z) ** 2
      if (sq < min) {
        min = sq
        idx = i
      }
    }
    const angle = angles[idx],
      dx = x - samples[idx].x,
      dz = z - samples[idx].z
    return {
      d: wrap(idx * spacing + dx * Math.sin(angle) - dz * Math.cos(angle)),
      offset: dx * Math.cos(angle) + dz * Math.sin(angle),
      angle,
      distance: Math.sqrt(min),
    }
  }
  return {
    id,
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
    bend,
  }
}
export const circuits = [
  circuit('bay', 'Bay City', 'Mixed', 'The original neon waterfront loop.', ['#39fbff', '#ff227e']),
  circuit(
    'switchback',
    'Ember Ridge',
    'Hairpins',
    'Brake early for nine back-to-back hairpins.',
    ['#ffbd52', '#ff542e'],
    [
      [0, -500, 70],
      [420, -500, 51],
      [420, -382, 51],
      [125, -382, 48],
      [125, -264, 48],
      [420, -264, 51],
      [420, -146, 51],
      [125, -146, 48],
      [125, -28, 48],
      [420, -28, 51],
      [420, 90, 51],
      [125, 90, 48],
      [125, 208, 48],
      [420, 208, 51],
      [420, 326, 51],
      [125, 326, 48],
      [125, 444, 48],
      [420, 444, 51],
      [420, 562, 51],
      [0, 562, 70],
    ],
  ),
  circuit(
    'slalom',
    'Jade Forest',
    'S-bends',
    'Link alternating bends through a neon pine forest.',
    ['#65ffb9', '#b188ff'],
    [
      [0, -160, 68],
      [135, -300, 66],
      [270, -160, 66],
      [405, -300, 66],
      [540, -160, 66],
      [675, -300, 66],
      [820, -155, 65],
      [700, 0, 65],
      [820, 155, 65],
      [675, 300, 66],
      [540, 160, 66],
      [405, 300, 66],
      [270, 160, 66],
      [135, 300, 66],
      [0, 160, 68],
    ],
  ),
  circuit(
    'velocity',
    'Solar Speedway',
    'Top speed',
    'Two 1.3 km straights with sweeping turns.',
    ['#fff08d', '#ff7e36'],
    [
      [0, -1050, 160],
      [380, -1050, 160],
      [380, 570, 160],
      [0, 570, 160],
    ],
  ),
  circuit(
    'port',
    'Port Express',
    'Long straights',
    'Six flat-out sections through the container docks.',
    ['#45caff', '#ff64cb'],
    [
      [0, -820, 100],
      [1120, -820, 105],
      [1120, -180, 100],
      [575, -180, 85],
      [575, 525, 96],
      [0, 525, 100],
    ],
  ),
]
export type Circuit = (typeof circuits)[number]

export class Progress {
  course: Circuit
  constructor(course = circuits[0]) {
    this.course = course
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
    return clamp(1 + Math.floor(this.high / this.course.length), 1, 2)
  }
  get finished() {
    return this.high >= 2 * this.course.length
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
