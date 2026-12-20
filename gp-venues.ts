import * as T from 'three'
import type { Circuit } from './race.ts'
import type { venue } from './venues.ts'
import { terrain } from './terrain.ts'
import { calendar } from './calendar.ts'
import { settings } from './calendar-venues.ts'
import { zones } from './overtaking.ts'
import { landmarks, shore, shapeLandscape } from './gp-landmarks.ts'

type Location = {
  kerb: string
  stripe: string
  apron: number
  verge: number
  wall: number[]
  sign: string
  accent: number
  shirts: number[]
  // Lap distance, signed setback and number of seating bays. Negative counts have no roof.
  stands: [number, number, number][]
}

export const gpLocations: Record<string, Location> = {
  ...Object.fromEntries(
    calendar.map(({ id, colors }) => {
      const { stands, wall, kerb, stripe, apron, verge, sign } = settings[id]
      const accent = parseInt(colors[0].slice(1), 16)
      const shirts = [accent, parseInt(colors[1].slice(1), 16), wall[0], 0xf6eded, 0x172c41]
      return [id, { stands, wall, kerb, stripe, apron, verge, sign, accent, shirts }]
    }),
  ),
  spielberg: {
    kerb: '#d82a32',
    stripe: '#faf7eb',
    apron: 0x3b8061,
    verge: 0xb7a687,
    wall: [0xc52b32, 0xece8de],
    sign: '#ad2035',
    accent: 0xde302e,
    shirts: [0xff7324, 0xf85613, 0xff8829, 0x303851, 0xf4efde],
    stands: [
      [0, -22, 29],
      [310, -43, -8],
      [515, -27, 15],
      [720, -35, -12],
      [1180, -38, 12],
      [1410, -34, -9],
      [2005, -38, 10],
      [2570, 39, -8],
      [3610, -30, 9],
      [3890, -40, -7],
    ],
  },
  interlagos: {
    kerb: '#138555',
    stripe: '#ffdc41',
    apron: 0x248674,
    verge: 0x548154,
    wall: [0x27755f, 0xffffff, 0xe6b932],
    sign: '#126144',
    accent: 0xf6ce36,
    shirts: [0xffdb24, 0xffcc15, 0x20a969, 0x2458bd, 0xf1eadb],
    stands: [
      [0, -22, 31],
      [221, -25, 8],
      [335, 38, 7],
      [680, 34, -10],
      [1150, 33, -12],
      [1410, 40, 7],
      [1940, -32, -7],
      [3210, 38, -8],
      [3660, 31, 12],
      [3940, 30, 11],
    ],
  },
  melbourne: {
    kerb: '#186944',
    stripe: '#ffd14b',
    apron: 0x2b817b,
    verge: 0x74865b,
    wall: [0x18755d, 0xfbc847, 0x136c5d],
    sign: '#125481',
    accent: 0x10a9c4,
    shirts: [0x2282be, 0xffcf36, 0xe85738, 0x234777, 0xe8f5ef],
    stands: [
      [-15, -21, 31],
      [280, -30, 12],
      [477, 27, -10],
      [965, -24, 14],
      [1210, 33, -7],
      [1870, -31, 10],
      [3330, -39, -9],
      [4000, -32, 13],
      [4390, -31, 9],
      [4770, -34, 9],
      [5040, -25, -10],
    ],
  },
  austin: {
    kerb: '#dd283a',
    stripe: '#ffffff',
    apron: 0xc0363c,
    verge: 0x214880,
    wall: [0x22477f, 0xf5f3e8, 0xc22638],
    sign: '#a81e37',
    accent: 0xdd2337,
    shirts: [0xc33234, 0xf4ece0, 0x216aba, 0x173b77, 0xff8128],
    stands: [
      [-12, -22, 25],
      [314, 39, 10],
      [620, -33, -9],
      [910, -36, -9],
      [1580, -34, -8],
      [2210, 49, -11],
      [3380, 35, 16],
      [3610, 34, -9],
      [3940, 41, 11],
      [4700, 40, -9],
      [4980, 35, 10],
    ],
  },
}

export function venueGround(course: Circuit, group: T.Group) {
  if (course.id !== 'suzuka') return terrain(course, group)
  // At the crossover pin the terrain below the lower road and let the bridge
  // span the cutting. Trees and the visible ground use the same height field.
  const under = course.point(2340)
  const samples = course.samples.map(p => {
    const r = Math.hypot(p.x - under.x, p.z - under.z)
    return r >= 85 ? p : p.clone().setY(Math.min(p.y, 6.65 + 18 * T.MathUtils.smoothstep(r, 47, 85)))
  })
  return terrain({ ...course, samples }, group)
}

export function buildGrandPrix(...[course, group, box, random, canvas]: Parameters<typeof venue>) {
  const { point, yaw, near, id } = course
  const style = gpLocations[id]
  const { accent, shirts } = style
  const ground = venueGround(course, group)
  shapeLandscape(group, course)
  const white = 0xf3f4ef,
    steel = 0x687584,
    dark = 0x162332,
    glass = 0x245067
  const lit = new T.MeshLambertMaterial()
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  const beam = (a: T.Vector3, b: T.Vector3, size: number, color: number) => {
    const v = b.clone().sub(a)
    box(
      a.clone().lerp(b, 0.5),
      size,
      size,
      v.length(),
      color,
      Math.atan2(v.x, -v.z),
      lit,
      Math.atan2(v.y, Math.hypot(v.x, v.z)),
    )
  }
  const part = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    box(V(x, y, z), w, h, d, color, 0, lit)
  const label = (title: string, bg: string) =>
    new T.MeshBasicMaterial({
      map: canvas(1024, 128, (c) => {
        c.fillStyle = bg
        c.fillRect(0, 0, 1024, 128)
        c.fillStyle = 'white'
        c.font = 'italic 900 84px Arial'
        c.textAlign = 'center'
        c.fillText(title, 512, 94, 955)
      }),
    })
  const title = label(course.name.toUpperCase(), style.sign)
  const drs = new T.MeshBasicMaterial({
    map: canvas(256, 128, (c) => {
      c.fillStyle = '#10272d'
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#f8fffd'
      c.fillRect(5, 5, 246, 118)
      c.fillStyle = '#10272d'
      c.font = '900 92px Arial'
      c.fillText('DRS', 25, 98, 206)
    }),
  })
  for (const [, d] of zones[id]) {
    const p = point(d, -13.7)
    box(p.clone().add(V(0, 1, 0)), 0.16, 4.6, 0.16, steel, yaw(d), lit)
    box(p.clone().add(V(0, 3.4, 0)), 2.8, 1.4, 0.15, white, yaw(d), drs)
  }
  const reserves: [number, number, number][] = []
  function reserve(x: number, z: number, r: number) {
    reserves.push([x, z, r])
  }
  function free(x: number, z: number, r: number) {
    return (
      !(Math.abs(x) < 60 + r && Math.abs(z) < 174 + r) &&
      !reserves.some(([a, b, s]) => (a - x) ** 2 + (b - z) ** 2 < (s + r) ** 2)
    )
  }
  // Keep the service apron on the right to match RaceControl's pit entry.
  // Garage fleet behind the timing suite, visible on the camera flyover.
  for (let i = -6; i <= 4; i++) {
    const z = -21 * i
    const color = shirts[(i + 6) % shirts.length]
    part(52, 1.65, z, 3.8, 4.3, 14, white)
    part(52, 1.75, z, 3.95, 1.25, 14.1, color)
    part(52, 1.26, z + 8.4, 3.85, 3.5, 3, color)
    part(52, 2.26, z + 9.94, 3.52, 0.9, 0.14, glass)
    for (const k of [-5, 4, 8]) part(52, 0.02, z + k, 4.18, 1.35, 1.2, dark)
  }
  const end = id === 'austin' ? 10 : 14
  for (let i = -14; i < end; i++) {
    const z = -10 * i
    part(22, -0.6, z, 18, 1.2, 10, 0x727577)
    for (const x of [16, 23]) part(x, 0.035, z, 0.2, 0.04, 10, white)
    part(36, 3, z, 18, 14, 10, 0xb9c3c7)
    part(26.9, 2.45, z, 0.35, 4.9, 8.9, dark)
    for (let j = 0; j < 6; j++) part(26.67, 1 + j * 0.6, z, 0.12, 0.05, 8.8, steel)
    const team = shirts[Math.floor((i + 14) / 3) % shirts.length]
    part(26.5, 5, z, 1, 0.65, 9.95, team)
    part(25.9, 5.6, z, 3, 0.37, 10, white)
    part(26.5, 7.8, z, 1.2, 3.8, 10, glass)
    for (let k = -2; k <= 2; k++) part(25.8, 7.8, z + k * 2, 0.3, 3.9, 0.13, steel)
    part(34, 10, z, 22, 0.7, 10, white)
    part(22.95, 10, z, 0.15, 0.56, 10, accent)
    if (i % 3 === 0) {
      part(14.9, 1.15, z, 2.1, 2.3, 6, dark)
      part(14.9, 2.5, z, 2.7, 0.2, 6.4, team)
      for (let j = -1; j <= 1; j++) {
        part(13.8, 1.5, z + 1.9 * j, 0.12, 0.8, 1.6, 0x5b919a)
        part(20, 0.05, z + 2.8 * j, 4, 0.03, 0.14, team)
      }
      part(29, 13, z, 0.1, 6, 0.1, steel)
      part(29, 15.1, z + 1.42, 0.09, 1.6, 2.8, style.wall[0])
      part(29, 15.1, z + 1.42, 0.12, 0.48, 2.8, style.wall[1])
    }
  }
  // Glazed timing suite, cantilevered podium and roof antenna.
  for (let j = 0; j < 3; j++) {
    part(32, 12 + j * 3.3, -69, 16 + j, 3.25, 20, glass)
    part(32, 13.6 + j * 3.3, -69, 17 + j, 0.35, 21, white)
  }
  part(32, 24, -69, 0.3, 9, 0.3, steel)
  part(32, 28.6, -69, 0.45, 0.45, 0.45, 0xff301b)
  part(19, 8, -69, 14, 1, 12, accent)
  for (const z of [-64, -74]) beam(V(13, 7.8, z), V(25, 3, z), 0.47, steel)
  box(V(32, 16, -58.7), 18, 2.4, 0.35, white, 0, title)
  for (const side of [-1, 1]) part(14 * side, 4, -31, 0.55, 12, 0.55, steel)
  part(0, 9.7, -31, 29, 0.55, 0.65, steel)
  box(V(0, 11.25, -31), 28, 2.7, 0.6, white, 0, title)
  part(0, 8.05, -31, 7.8, 2.8, 0.62, dark)
  const lens = new T.CircleGeometry(0.45, 14)
  const bulbs = Array.from({ length: 5 }, (_, i) => {
    const mat = new T.MeshBasicMaterial({ color: 0x391213 })
    for (const y of [7.45, 8.65]) {
      const bulb = new T.Mesh(lens, mat)
      bulb.position.set((i - 2) * 1.5, y, -30.66)
      group.add(bulb)
    }
    return mat
  })
  // Texture one seating block per country, with real beams, aisles and a relief front row.
  const crowd = new T.MeshBasicMaterial({
    map: canvas(512, 512, (c) => {
      c.fillStyle = '#273441'
      c.fillRect(0, 0, 512, 512)
      for (let j = 0; j < 17; j++)
        for (let k = 0; k < 24; k++) {
          if (random() < 0.09) continue
          const x = k * 20 + random() * 3,
            y = 30 * j
          c.fillStyle = '#' + shirts[Math.floor(random() * shirts.length)].toString(16).padStart(6, '0')
          c.fillRect(x, y + 9, 18, 17)
          c.fillStyle = random() < 0.5 ? '#e8b38a' : '#a57355'
          c.fillRect(x + 4, y, 10, 10)
          c.fillStyle = random() < 0.5 ? '#292430' : '#f3eadd'
          c.fillRect(x + 3, y, 12, 4)
        }
      c.fillStyle = '#aeb4b2'
      for (let j = 0; j < 34; j++) c.fillRect(482, 15 * j, 30, 12)
    }),
  })
  crowd.map!.anisotropy = 8
  for (const [d, offset, bays] of style.stands) {
    const a = yaw(d),
      side = Math.sign(offset)
    const right = V(Math.cos(a) * side, 0, Math.sin(a) * side),
      ahead = V(Math.sin(a), 0, -Math.cos(a))
    for (let j = 0; j < Math.abs(bays); j++) {
      const step = (j - (Math.abs(bays) - 1) / 2) * 10
      const origin = point(d, offset).addScaledVector(ahead, step)
      const pad = origin.clone().addScaledVector(right, 9)
      if (near(pad.x, pad.z).distance < 28 || shore(id, pad.x, pad.z) < 22) continue
      reserve(pad.x, pad.z, 15)
      origin.y = Math.max(point(d + step).y, ground(pad.x, pad.z))
      const at = (x: number, y: number, z = 0) =>
        origin
          .clone()
          .addScaledVector(right, x)
          .addScaledVector(ahead, z)
          .add(V(0, y, 0))
      const block = (x: number, y: number, w: number, h: number, color: number) =>
        box(at(x, y), w, h, 10.02, color, a, lit)
      block(9, -8, 18, 19, steel)
      block(16, 5.7, 4, 9, dark)
      block(0.15, 1.8, 0.35, 1, accent)
      box(at(8, 6.4), 10.02, 0.5, 19, white, a + (side * Math.PI) / 2, crowd, 0.56)
      if (Math.abs(d) < 50)
        for (let seat = 0; seat < 12; seat++) {
          const z = seat * 0.8 - 4.4
          box(at(1.7, 2.85, z), 0.47, 0.76, 0.46, shirts[Math.floor(random() * shirts.length)], a, lit)
          box(at(1.7, 3.36, z), 0.32, 0.34, 0.32, 0xc69472, a, lit)
        }
      if (bays > 0) {
        block(8, 16.3, 22, 0.55, white)
        block(-3, 16, 0.34, 0.85, accent)
        box(at(17, 10), 0.54, 19, 0.55, steel, a, lit)
        beam(at(17, 11), at(2, 16), 0.31, steel)
        beam(at(17, 19), at(-2, 16.6), 0.16, steel)
      }
    }
  }
  landmarks({ course, group, ground, lit, box, beam, random, reserve, free })
  return {
    signals(clock: number) {
      bulbs.forEach((m, i) => m.color.setHex(clock < 0 && clock >= -3 + i * 0.55 ? 0xff1808 : 0x391213))
    },
  }
}
