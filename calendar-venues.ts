import * as T from 'three'
import type { Site } from './gp-landmarks.ts'

type Setting = {
  stands: [number, number, number][]
  wall: number[]
  kerb: string
  stripe: string
  apron: number
  verge: number
  sign: string
  grass: number
  trees: number
  water?: [number, number, number, number, number]
  bridges: number[]
}
const snow = 0xf4f2e9,
  red = 0xd92737,
  blue = 0x244a96,
  yellow = 0xf9ba2a,
  aqua = 0x08a99e,
  ink = 0x192c43,
  steel = 0x637889
const asphalt = 0x6e7881
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
function venue(
  wall: number[],
  apron: number,
  grass: number,
  trees: number,
  bridges: number[],
  stands: Setting['stands'],
  water?: Setting['water'],
): Setting {
  return {
    wall,
    apron,
    grass,
    trees,
    bridges,
    stands: [[0, -22, 26], ...stands],
    water,
    kerb: hex(wall[0]),
    stripe: hex(wall[1]),
    verge: trees > 0.17 ? 0xae9d7a : asphalt,
    sign: hex(wall[0]),
  }
}
export const settings: Record<string, Setting> = {
  shanghai: venue(
    [red, snow],
    0x42825d,
    0x62904e,
    0.19,
    [1600, 4120],
    [
      [410, -32, 16],
      [1460, -42, 9],
      [2400, 41, -11],
      [3050, 36, -12],
      [4600, -32, 19],
      [5030, 36, 9],
    ],
  ),
  suzuka: venue(
    [red, snow, 0x268957],
    0x398356,
    0x45804c,
    0.35,
    [712, 3300, 4930],
    [
      [486, -38, 15],
      [875, 34, -9],
      [1500, 34, -10],
      [2030, -36, -10],
      [2700, 44, 9],
      [3810, 38, -11],
      [5190, -37, 13],
    ],
  ),
  jeddah: venue(
    [0x008373, snow],
    0x278898,
    0xbdb09b,
    0,
    [1160, 3450, 4850],
    [
      [350, 29, 12],
      [1800, 32, 11],
      [2990, 35, 10],
      [4450, -31, 10],
      [5470, 37, 9],
    ],
    [730, -1510, 230, 830, 0.2],
  ),
  miami: venue(
    [0x087e98, 0xff8fae, snow],
    0x2298aa,
    0x699458,
    0.13,
    [730, 2440, 3850],
    [
      [340, -34, 10],
      [1460, -36, 12],
      [3080, 35, 10],
      [3460, -33, 9],
      [4760, 38, 11],
      [5100, -28, -9],
    ],
    [-37, -512, 86, 59, -2.1],
  ),
  montreal: venue(
    [red, snow],
    0x457a62,
    0x557b44,
    0.36,
    [840, 1940, 3490],
    [
      [330, 36, 12],
      [522, -40, -10],
      [1480, 38, -8],
      [2250, -31, -9],
      [2920, -44, 13],
      [4060, -36, 8],
    ],
    [-274, 645, 174, 1180, -3],
  ),
  monaco: venue(
    [red, snow],
    asphalt,
    0xa9a494,
    0.05,
    [604],
    [
      [211, -35, 6],
      [2330, 27, -10],
      [2490, 38, -7],
      [2740, 28, 7],
      [3000, -33, -7],
    ],
    [454, -33, 191, 129, -3],
  ),
  barcelona: venue(
    [red, snow, yellow],
    0x48794c,
    0x87924b,
    0.24,
    [565, 2945, 4440],
    [
      [660, -33, 12],
      [910, -46, -9],
      [1580, -42, -8],
      [2350, 36, -9],
      [3280, 34, 15],
      [3960, -35, 11],
    ],
  ),
  hungaroring: venue(
    [red, snow, 0x248654],
    0x388e67,
    0x639244,
    0.34,
    [1080, 3060],
    [
      [257, -32, 13],
      [874, 36, 9],
      [1530, 38, -8],
      [2010, -35, -11],
      [2470, -38, -9],
      [3560, 34, 10],
      [3850, -33, 14],
    ],
  ),
  zandvoort: venue(
    [0xdd5721, snow, 0xf09329],
    0x686d70,
    0xc5ac7f,
    0.076,
    [540, 1830, 3400],
    [
      [368, -32, 16],
      [800, -36, -9],
      [1620, -29, -8],
      [2530, 37, 11],
      [3150, -41, 13],
      [3790, -34, -14],
    ],
    [-222, -48, 130, 688, -4],
  ),
  madrid: venue(
    [0x9c213a, yellow, snow],
    0x476f89,
    0xae9a75,
    0.07,
    [830, 1510, 3700],
    [
      [296, 39, 10],
      [1370, 35, -9],
      [1850, 34, 11],
      [2450, -33, 14],
      [2620, -35, 13],
      [3170, 35, 10],
      [4660, 39, 9],
    ],
  ),
  baku: venue(
    [blue, snow, red],
    asphalt,
    0xb8af9d,
    0.09,
    [820, 2010, 5210],
    [
      [280, 33, 10],
      [1500, 34, 10],
      [3700, 34, -10],
      [4140, 35, 12],
      [4830, 36, -11],
      [5660, 32, 14],
    ],
    [620, 1050, 125, 1150, -3],
  ),
  singapore: venue(
    [red, snow, 0x2860a2],
    0x357e72,
    0x508367,
    0.075,
    [560, 1130, 2920, 4270],
    [
      [292, 36, 10],
      [726, 34, 8],
      [1450, 36, 12],
      [2000, -31, -9],
      [3410, 30, 12],
      [4010, -34, 8],
    ],
    [685, 552, 385, 201, -2],
  ),
  mexico: venue(
    [0x197352, snow, red],
    0x398976,
    0x709442,
    0.18,
    [760, 1650, 3350],
    [
      [910, -28, 15],
      [1170, -36, 11],
      [2040, 38, -9],
      [2760, 36, -11],
      [3510, -30, 11],
      [3620, 40, 9],
      [3800, -37, 11],
      [3990, -31, 9],
    ],
  ),
  vegas: venue(
    [0x943682, snow, 0x245ac4],
    0x414656,
    0x777883,
    0,
    [790, 2460, 3920, 5550],
    [
      [277, 38, 10],
      [1490, -38, 12],
      [2200, 38, 9],
      [3140, 34, 10],
      [4940, 32, 13],
      [5890, 30, 10],
    ],
  ),
  lusail: venue(
    [0x8e234d, snow],
    0x3c888f,
    0xc69f74,
    0,
    [728, 2260, 4110],
    [
      [376, -24, 19],
      [580, -35, 12],
      [1450, -38, -8],
      [2400, -42, 10],
      [3520, -36, -9],
      [4710, -37, 14],
    ],
  ),
  yas: venue(
    [0x007e8e, snow],
    0x1f9db1,
    0xc8b58a,
    0.035,
    [685, 1820, 3160],
    [
      [230, 33, 12],
      [1320, 41, 14],
      [2520, 38, 12],
      [3500, 42, 13],
      [4020, -35, -8],
      [5030, -32, 8],
    ],
    [394, -245, 124, 82, -2],
  ),
}

export function waterfront(id: string, x: number, z: number) {
  const water = settings[id]?.water
  if (!water) return Infinity
  const [a, b, w, h] = water
  return (Math.hypot((x - a) / w, (z - b) / h) - 1) * Math.min(w, h)
}

export function buildLocation(
  site: Site,
  skyline: (site: Site, x: number, z: number, h: number, w: number) => void,
  bridge: (site: Site, d: number, c: number) => void,
) {
  const { course, box, lit, ground, group, beam, free, reserve, random } = site
  const { id, point, yaw, near } = course
  const { wall, bridges, water } = settings[id]
  const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  for (const d of bridges) bridge(site, d, wall[0])
  if (water) {
    const [x, z, w, h, y] = water
    const lake = new T.Mesh(
      new T.CircleGeometry(1, 96),
      new T.MeshPhongMaterial({ color: 0x237ea0, shininess: 38, specular: 0x7cc3c5 }),
    )
    lake.rotation.x = -Math.PI / 2
    lake.position.set(x, y, z)
    lake.scale.set(w * 1.043, h * 1.043, 1)
    group.add(lake)
    for (let j = 0; j < 115; j++) {
      const u = x + (random() * 2 - 1) * w,
        t = z + (random() * 2 - 1) * h
      if (waterfront(id, u, t) < -12) box(v(u, y + 0.04, t), 6 * random() + 3, 0.04, 0.42, 0x87c9d4, 0.19)
    }
    if (['miami', 'yas', 'monaco', 'singapore', 'jeddah'].includes(id)) {
      for (let j = -3; j <= 3; j++) {
        const a = x + j * w * 0.205,
          b = z + (j % 2) * h * 0.25
        box(v(a, y + 0.66, b), 6, 1.6, 20, snow, 0, lit)
        box(v(a, y + 1.7, b), 5, 1, 12, blue, 0, lit)
        box(v(a, y + 2.4, b), 5.5, 0.4, 13, snow, 0, lit)
        box(v(a, y + 3, b + 2), 4, 1.3, 6, snow, 0, lit)
        beam(v(a, y + 3, b), v(a, y + 9, b + 2), 0.22, steel)
      }
    }
  }
  // Landmarks are anchored in the road frame. Reserve their footprint and sightline.
  function anchor(d: number, side: number, size: number) {
    const p = point(d, side),
      a = yaw(d)
    p.y = ground(p.x, p.z)
    reserve(p.x, p.z, size)
    const view = point(d - 43, side * 0.48)
    reserve(view.x, view.z, 22)
    const at = (x: number, h: number, z: number) =>
      v(p.x + Math.cos(a) * x - Math.sin(a) * z, p.y + h, p.z + Math.sin(a) * x + Math.cos(a) * z)
    const part = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      l: number,
      color: number,
      glow = false,
    ) => box(at(x, y, z), w, h, l, color, a, glow ? undefined : lit)
    return { at, part, a, p }
  }
  function wheel(d: number, side: number, r: number) {
    const { at, part } = anchor(d, side, r + 11)
    const rim = (i: number, offset = 0) =>
      at(Math.cos((i * Math.PI) / 16) * r, r + 9 + Math.sin((i * Math.PI) / 16) * r, offset)
    for (const s of [-1, 1]) {
      beam(at(0, r + 9, s * 3), at(12 * s, 0, s * 9), 1.8, snow)
      beam(at(0, r + 9, s * 3), at(-12 * s, 0, s * 9), 1.8, snow)
    }
    for (let j = 0; j < 32; j++) {
      for (const s of [-2, 2]) beam(rim(j, s), rim(j + 1, s), 0.75, snow)
      const q = rim(j)
      beam(q, at(0, r + 9, 0), 0.27, steel)
      if (j % 2 === 0) {
        box(q, 4, 3.7, 5.4, j % 4 ? red : blue, yaw(d), lit)
        box(q.clone().add(v(0, 0.6, 0)), 4.2, 1.45, 5.6, 0x84c8d9, yaw(d), lit)
      }
    }
    part(0, r + 9, 0, 6, 6, 9, red)
  }
  function hall(d: number, side: number, l: number, height: number, color: number) {
    const { part } = anchor(d, side, l * 0.58)
    part(0, height / 2 - 3, 0, 24, height + 6, l, ink)
    for (let j = 3; j < height; j += 4) {
      part(0, j, 0, 25, 2.7, l + 0.6, 0x47778e)
      part(0, j + 1.5, 0, 26, 0.45, l + 1, snow)
    }
    part(0, height, 0, 29, 1, l + 3, color)
    for (let j = -l / 2; j < l / 2; j += 8) part(0, height / 2, j, 26, height, 1, color)
  }
  function stadium(d: number, side: number) {
    const { at, part, a } = anchor(d, side, 78)
    part(0, 3, 0, 90, 14, 110, steel)
    for (let k = 0; k < 3; k++) {
      part(0, 11 + k * 6, 0, 93 + k * 4, 6, 113 + k * 4, 0x225674)
      part(0, 14 + k * 6, 0, 98 + k * 4, 1, 116 + k * 4, snow)
    }
    for (const s of [-1, 1]) {
      part(47 * s, 31, 0, 16, 2, 136, snow)
      part(0, 31, 60 * s, 100, 2, 16, snow)
      for (const t of [-1, 1]) {
        part(49 * s, 21, 59 * t, 2, 54, 2, snow)
        for (let j = -2; j < 3; j++)
          beam(at(49 * s, 48, 59 * t), at(48 * s, 32, 59 * t + j * 12), 0.38, snow)
      }
    }
    box(at(0, 32, 0), 49, 1, 65, 0x2b885d, a, lit)
  }
  function dome(d: number, side: number, r: number, color: number) {
    const { at } = anchor(d, side, r + 14)
    const mesh = new T.Mesh(new T.SphereGeometry(r, 32, 20), new T.MeshLambertMaterial({ color }))
    mesh.position.copy(at(0, r * 0.8, 0))
    group.add(mesh)
    for (let i = -5; i <= 5; i++) {
      const h = i * r * 0.15
      const ring = new T.Mesh(
        new T.TorusGeometry(Math.sqrt(r * r - h * h), 0.53, 5, 48),
        new T.MeshBasicMaterial({ color: i % 2 ? 0x2cddec : 0xff62a9 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.copy(at(0, r * 0.8 + h, 0))
      group.add(ring)
    }
  }
  if (id === 'shanghai') {
    // Elevated hospitality wings and a row of circular parasol roofs.
    for (const z of [94, -105]) {
      // Grounded outer support towers placed cleanly behind the grandstand & pit building
      // (never floating inside the seats or clipping through the pit canopy).
      for (const s of [-1, 1]) box(v(s * 46, 13.5, z), 6, 27, 11, steel, 0, lit)
      box(v(0, 23, z), 96, 7, 14, 0x285b71, 0, lit)
      for (const y of [19, 27]) box(v(0, y, z), 100, 1, 17, snow, 0, lit)
      for (let i = -12; i <= 12; i++) box(v(i * 3.9, 23, z + 7), 0.28, 7, 0.33, steel, 0, lit)
    }
    for (let k = 0; k < 9; k++) {
      const p = point(4640 + (k - 4) * 24, -59)
      if (near(p.x, p.z).distance < 33) continue
      reserve(p.x, p.z, 14)
      const roof = new T.Mesh(
        new T.CylinderGeometry(13, 2, 3, 18),
        new T.MeshLambertMaterial({ color: snow }),
      )
      p.y += 20
      roof.position.copy(p)
      group.add(roof)
      box(p.clone().add(v(0, -11, 0)), 1.2, 21, 1.2, steel, 0, lit)
    }
  } else if (id === 'suzuka') {
    wheel(5355, -77, 33)
    // The collision layers are separate. Span the open cut without pillars in the underpass.
    for (let d = 4646; d <= 4776; d += 4) {
      const p = point(d)
      p.y -= 1.08
      box(p, 34.7, 1.6, 4.9, steel, yaw(d), lit, Math.atan(course.profile.grade(d)))
      for (const side of [-1, 1]) {
        const q = point(d, 17 * side)
        q.y -= 0.62
        box(q, 0.56, 1.28, 5.2, snow, yaw(d), lit)
      }
    }
    for (const d of [4664, 4758]) {
      const p = point(d)
      p.y -= 12
      box(p, 31, 20, 3, steel, yaw(d), lit)
    }
  } else if (id === 'jeddah') {
    const { part, at } = anchor(2300, 84, 50)
    for (let j = 0; j < 9; j++) {
      part(0, 2 + j * 4, 0, 30 - j, 4, 32 - j, 0x2c5069)
      part(0, 4 + j * 4, 0, 33 - j, 0.65, 35 - j, j % 2 ? snow : aqua, true)
    }
    beam(at(0, 36, 0), at(0, 58, 0), 0.7, snow)
    for (let i = -3; i <= 3; i++) beam(at(0, 54, 0), at((15 * i) / 3, 39, 13), 0.27, snow)
  } else if (id === 'miami') {
    stadium(1520, 120)
    hall(3200, -88, 54, 21, 0x38adb4)
  } else if (id === 'montreal') {
    const { at } = anchor(1250, -89, 39)
    const shell = new T.Mesh(
      new T.IcosahedronGeometry(31, 2),
      new T.MeshBasicMaterial({ wireframe: true, color: 0xb1c8cd }),
    )
    shell.position.copy(at(0, 24, 0))
    group.add(shell)
    for (let j = 0; j < 5; j++) box(at(0, 3 + j * 4, 0), 23, 3, 23, j % 2 ? steel : snow, 0, lit)
  } else if (id === 'monaco') {
    hall(874, -53, 41, 25, 0xe4c797)
    for (let d = 1500; d <= 1910; d += 5) {
      const a = yaw(d),
        pitch = Math.atan(course.profile.grade(d))
      const roof = point(d)
      roof.y += 10.2
      box(roof, 32, 1.2, 6.3, 0x7d827d, a, lit, pitch)
      for (const s of [-1, 1]) {
        if (s > 0 || d % 20 === 0) {
          const post = point(d, s * 14.7)
          post.y += 3.5
          box(post, 1.35, 13, s < 0 ? 1.5 : 6.4, 0x989792, a, lit)
        }
        const light = point(d, s * 6)
        light.y += 9.4
        box(light, 0.36, 0.16, 4.3, 0xffdd9a, a)
      }
    }
  } else if (id === 'barcelona') {
    // The long red grandstand roof has an undulating truss over the front row.
    const { at, part } = anchor(475, -52, 72)
    part(0, 5, 0, 22, 19, 126, 0x8a3930)
    for (let i = -6; i <= 6; i++) {
      const h = 23 + 3 * Math.cos(i * 0.7)
      part(0, h, i * 10, 27, 1, 10.2, red)
      beam(at(-8, 10, i * 10), at(10, h, i * 10), 0.7, snow)
      part(11, 9, i * 10, 0.8, 6, 9, 0x2d465d)
    }
  } else if (id === 'hungaroring') {
    const { part, at } = anchor(1760, -75, 45)
    for (let i = -3; i <= 3; i++) {
      part(0, 2, i * 11, 9, 5, 10, snow)
      for (const s of [-1, 1]) beam(at(0, 8, i * 11), at(0, 5, i * 11 + s * 5), 1.6, red)
    }
    for (let i = 0; i < 7; i++) part(0, 9 + i * 4, 0, 7 + i * 0.55, 3.7, 7 + i * 0.55, i % 2 ? ink : snow)
  } else if (id === 'zandvoort') {
    for (let d = 920; d < 4150; d += 125) {
      const p = point(d, -100 - random() * 63)
      if (near(p.x, p.z).distance < 75 || waterfront(id, p.x, p.z) < 75 || !free(p.x, p.z, 40)) continue
      const mound = new T.Mesh(
        new T.IcosahedronGeometry(1, 1),
        new T.MeshLambertMaterial({ color: 0xd6bc88, flatShading: true }),
      )
      mound.position.set(p.x, ground(p.x, p.z) - 4, p.z)
      mound.scale.set(63, 16 + random() * 13, 51)
      group.add(mound)
      reserve(p.x, p.z, 53)
    }
    const { part } = anchor(388, -78, 19)
    for (let j = 0; j < 9; j++) part(0, j * 4, 0, 9 - j * 0.49, 4.2, 9 - j * 0.49, j % 2 ? snow : red)
    part(0, 35, 0, 7, 3, 7, 0xffdd84, true)
    part(0, 37, 0, 9, 1, 9, red)
  } else if (id === 'madrid') {
    for (const d of [548, 691, 840]) hall(d, -92, 109, 19, red)
    for (let d = 2320; d < 2720; d += 12) {
      const a = yaw(d),
        p = point(d, -64)
      if (near(p.x, p.z).distance < 36) continue
      p.y += 8
      box(p, 11, 24, 20, 0x953028, a, lit)
      box(p.clone().add(v(0, 13, 0)), 16, 2, 21, yellow, a, lit)
      reserve(p.x, p.z, 14)
    }
  } else if (id === 'baku') {
    const { part } = anchor(2780, 48, 36)
    part(0, 6, 0, 11, 24, 54, 0xc8a371)
    for (const z of [-23, 23]) {
      part(0, 9, z, 15, 33, 15, 0xbfa27d)
      for (let i = -2; i <= 2; i++) part(0, 26, z + i * 3, 16, 2.3, 1.65, 0xddc3a3)
      for (let y = 6; y < 25; y += 6) part(0, y, z, 15.1, 3, 1.4, ink)
    }
    for (let j = 0; j < 3; j++) {
      const { part: tower } = anchor(3620 + j * 82, -207, 36)
      for (let k = 0; k < 21; k++) {
        const width = 38 - k * 0.95
        tower(Math.pow(k / 21, 3) * 24, k * 5, 0, width, 5.1, width, 0x24587b)
        tower(
          Math.pow(k / 21, 3) * 24,
          k * 5 + 2,
          0,
          width + 1,
          0.5,
          width + 1,
          k % 3 ? 0xff9870 : blue,
          true,
        )
      }
    }
  } else if (id === 'singapore') {
    wheel(4210, -96, 44)
    const { part } = anchor(3470, -121, 96)
    for (const z of [-49, 0, 49]) {
      part(0, 40, z, 22, 96, 34, 0x355870)
      for (let k = 0; k < 20; k++) part(0, 4 + k * 4.3, z, 23, 0.6, 35, snow)
    }
    part(0, 91, 0, 38, 6, 184, 0xccccbf)
    part(0, 94.4, 0, 37, 0.95, 182, 0x4cfaff, true)
  } else if (id === 'mexico') {
    const { part } = anchor(3690, 85, 52)
    for (let i = 0; i < 9; i++) {
      part(0, 1 + i * 2, 0, 55 - i * 4, 2, 55 - i * 4, i % 2 ? 0xa27b54 : 0xc99d6e)
    }
    part(0, 21, 0, 17, 6, 16, 0xc98449)
    part(0, 25, 0, 20, 2, 19, 0xe9ce9c)
    for (const d of [3490, 3890]) bridge(site, d, 0x16945e)
  } else if (id === 'vegas') {
    dome(2070, -115, 58, 0x7627ca)
    const { at, part } = anchor(4260, 98, 57)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        beam(at(s * 24, 0, t * 24), at(s * 6, 63, t * 6), 2.2, yellow)
        beam(at(s * 6, 63, t * 6), at(0, 114, 0), 1.7, yellow)
        for (let k = 0; k < 6; k++)
          beam(
            at(s * (24 - 3 * k), k * 10, t * (24 - 3 * k)),
            at(-s * (21 - 3 * k), 10 + k * 10, t * (21 - 3 * k)),
            0.7,
            yellow,
          )
      }
    for (const [y, w] of [
      [24, 39],
      [63, 21],
      [108, 8],
    ])
      part(0, y, 0, w, 4, w, 0xffcc76, true)
  } else if (id === 'lusail') {
    const { part } = anchor(378, 62, 41)
    for (let j = 0; j < 8; j++) {
      part(0, j * 4, 0, 20 + j, 4, 31 + j, 0x443854)
      part(0, j * 4 + 2, 0, 24 + j, 0.8, 36 + j, j % 2 ? 0xff79b1 : snow, true)
    }
  } else if (id === 'yas') {
    hall(4600, 79, 72, 26, 0x5a429c)
    const { at } = anchor(4600, 79, 54)
    for (let j = -9; j <= 9; j++) {
      const arch = (k: number) =>
        at(Math.cos((k * Math.PI) / 14) * 24, 9 + Math.sin((k * Math.PI) / 14) * 24, j * 4.4)
      for (let k = 0; k < 14; k++) beam(arch(k), arch(k + 1), 0.6, j % 2 ? 0x95dce5 : 0x9035ce)
    }
    bridge(site, 4598, 0xb93aff)
  }
  // Dense street frontage, parkland and floodlit desert use different sight distances.
  const city = ['vegas', 'singapore', 'monaco', 'baku', 'jeddah', 'madrid'].includes(id)
  const desert = ['jeddah', 'lusail', 'yas'].includes(id)
  if (city || id === 'montreal' || id === 'miami') {
    for (let j = 0; j < (city ? 123 : 34); j++) {
      const d = random() * course.length,
        s = random() > 0.5 ? 1 : -1
      if (id === 'monaco' && s < 0 && d > 1380 && d < 2600) continue
      const { x, z } = point(d, s * (city ? 52 + random() * 176 : 150 + random() * 150))
      if (!free(x, z, 19) || near(x, z).distance < 45 || waterfront(id, x, z) < 35) continue
      const h = 18 + random() * (id === 'monaco' || id === 'madrid' ? 28 : 95)
      skyline(site, x, z, h, 14 + random() * 13)
      if (id === 'vegas' || id === 'singapore') {
        const y = ground(x, z)
        box(v(x, y + h, z), 28, 1.8, 28, [0xfb3482, 0x47caff, 0xfede34, 0x62ffac][j % 4])
      }
    }
  }
  if (desert || id === 'miami' || id === 'singapore') {
    for (let d = 200; d < course.length - 210; d += 32) {
      const p = point(d, d % 3 ? 29 : -29)
      if (!free(p.x, p.z, 6) || near(p.x, p.z).distance < 23 || waterfront(id, p.x, p.z) < 13) continue
      p.y = ground(p.x, p.z)
      const top = p.clone().add(v(1, 9 + random() * 5, 0))
      beam(p, top, 0.48, 0x896645)
      for (let j = 0; j < 8; j++)
        beam(
          top,
          top.clone().add(v(4 * Math.sin(j * 0.785), j % 2 ? 1 : -1, 4 * Math.cos(j * 0.785))),
          0.73,
          0x487d43,
        )
    }
  }
  if (desert || id === 'singapore' || id === 'vegas') {
    for (let d = 212; d < course.length - 200; d += 54) {
      const side = (d - 212) % 108 ? -1 : 1,
        p = point(d, side * 17)
      if (near(p.x, p.z).distance < 16) continue
      const top = p.clone().add(v(0, 17, 0))
      beam(p.clone().add(v(0, -3, 0)), top, 0.27, steel)
      box(top, 5, 2, 0.6, ink, yaw(d), lit)
      for (let j = -2; j <= 2; j++)
        box(
          top.clone().add(v(0.95 * j * Math.cos(yaw(d)), 0, 0.95 * j * Math.sin(yaw(d)))),
          0.8,
          1.55,
          0.68,
          0xfff5cd,
          yaw(d),
        )
    }
  }
}
