import * as T from 'three'
import type { Circuit } from './race.ts'

export type Box = (
  pos: T.Vector3,
  w: number,
  h: number,
  d: number,
  color: number,
  angle?: number,
  material?: T.Material,
  pitch?: number,
) => void
type Texture = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => T.Texture

// Grandstands are anchored by lap distance, side, number of 10 m bays, roof and setback.
const stands: Record<string, number[][]> = {
  monza: [
    [25, -1, 31, 1, 19],
    [555, -1, 13, 0, 24],
    [683, 1, 8, 0, 31],
    [1800, 1, 7, 0, 28],
    [3560, -1, 11, 0, 26],
    [3700, 1, 7, 0, 32],
    [4770, -1, 15, 0, 26],
    [4970, -1, 12, 0, 29],
    [5440, -1, 13, 0, 21],
  ],
  silverstone: [
    [-36, -1, 20, 1, 21],
    [311, -1, 10, 1, 31],
    [750, -1, 8, 0, 26],
    [1800, 1, 11, 1, 30],
    [2060, -1, 12, 1, 36],
    [2650, -1, 19, 1, 26],
    [2940, -1, 14, 1, 28],
    [3770, 1, 11, 1, 32],
    [4930, -1, 12, 0, 30],
    [5550, -1, 12, 1, 30],
  ],
  spa: [
    [-8, -1, 23, 1, 21],
    [241, -1, 8, 0, 29],
    [550, -1, 16, 0, 24],
    [757, -1, 15, 1, 24],
    [1020, -1, 17, 1, 39],
    [2220, -1, 8, 0, 31],
    [3690, 1, 9, 0, 32],
    [6570, -1, 9, 1, 27],
  ],
  bahrain: [
    [0, -1, 34, 1, 23],
    [517, -1, 16, 1, 34],
    [1320, -1, 12, 1, 36],
    [3260, 1, 15, 1, 39],
    [4760, -1, 9, 1, 36],
  ],
}
export function venue(course: Circuit, group: T.Group, box: Box, random: () => number, canvas: Texture) {
  const { id, point, yaw, near } = course
  const monza = id === 'monza',
    silver = id === 'silverstone',
    spa = id === 'spa',
    gulf = id === 'bahrain'
  const snow = 0xf3f4ef,
    steel = 0x758292,
    ink = 0x1e2b39,
    glass = 0x285065,
    red = 0xd32533
  const accent = monza ? red : silver ? 0x236ab0 : spa ? 0xffc131 : 0xc21e3d
  const lit = new T.MeshLambertMaterial()
  const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
    m: T.Material = lit,
  ) => box(vec(x, y, z), w, h, l, c, 0, m)
  const beam = (a: T.Vector3, b: T.Vector3, width: number, c: number) => {
    const v = b.clone().sub(a)
    box(
      a.clone().lerp(b, 0.5),
      width,
      width,
      v.length(),
      c,
      Math.atan2(v.x, -v.z),
      lit,
      Math.atan2(v.y, Math.hypot(v.x, v.z)),
    )
  }
  const round = (
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    h: number,
    color: number,
    n = 24,
  ) => {
    const obj = new T.Mesh(
      new T.CylinderGeometry(rt, rb, h, n),
      new T.MeshLambertMaterial({ color, flatShading: true }),
    )
    obj.position.set(x, y, z)
    group.add(obj)
  }
  // Fabric canopies and the Wing use continuous folded surfaces, with visible edge beams.
  const skin: number[] = [],
    tints: number[] = []
  function face(a: T.Vector3, b: T.Vector3, c: T.Vector3, col: number) {
    const tint = new T.Color(col)
    for (const v of [a, b, c]) {
      skin.push(v.x, v.y, v.z)
      tints.push(tint.r, tint.g, tint.b)
    }
  }
  function quad(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, color: number) {
    face(a, b, c, color)
    face(a, c, d, color)
  }
  function tent(x: number, y: number, z: number, w: number, l: number, a = 0) {
    const top = vec(x, y + 5.6, z)
    const corners = [
      [-w, -l],
      [w, -l],
      [w, l],
      [-w, l],
    ].map(([u, v]) =>
      vec(x + u * Math.cos(a) - v * Math.sin(a), y, z + u * Math.sin(a) + v * Math.cos(a)),
    )
    for (let k = 0; k < 4; k++) {
      face(corners[k], corners[(k + 1) % 4], top, k % 2 ? snow : 0xe3e3d9)
      beam(corners[k], top, 0.12, steel)
    }
    block(x, y + 4, z, 0.23, 7, 0.23, steel)
  }
  const banner = (word: string, bg: string, fg = '#ffffff') =>
    new T.MeshBasicMaterial({
      map: canvas(1024, 128, (c) => {
        c.fillStyle = bg
        c.fillRect(0, 0, 1024, 128)
        c.fillStyle = fg
        c.textAlign = 'center'
        c.font = 'italic 900 88px Arial'
        c.fillText(word, 512, 96, 944)
      }),
    })
  const title = banner(
    monza ? 'AUTODROMO   MONZA' : silver ? 'SILVERSTONE' : spa ? 'SPA - FRANCORCHAMPS' : 'BAHRAIN',
    monza ? '#af2031' : silver ? '#183557' : spa ? '#182531' : '#a62237',
  )
  const flag = monza
    ? [0x139152, snow, red]
    : spa
      ? [0x191a1c, 0xffd52b, red]
      : silver
        ? [0x213f78, snow, red]
        : [snow, red, red]
  function flags(x: number, y: number, z: number) {
    block(x, y + 2.7, z, 0.105, 5.4, 0.105, steel)
    const corner = (u: number, v: number) => vec(x + 2.76 * u, y + 5.3 - 1.55 * v, z)
    if (silver || gulf) {
      const stripe = (a: number, b: number, c: number, d: number, color: number, depth: number) => {
        const pts = [corner(a, b), corner(c, b), corner(c, d), corner(a, d)]
        pts.forEach((p) => (p.z += depth))
        quad(pts[0], pts[1], pts[2], pts[3], color)
      }
      stripe(0, 0, 1, 1, gulf ? red : 0x172e66, 0)
      if (gulf) {
        stripe(0, 0, 0.26, 1, snow, 0.02)
        for (let j = 0; j < 5; j++)
          face(
            corner(0.26, j / 5).setZ(z + 0.02),
            corner(0.26, (j + 1) / 5).setZ(z + 0.02),
            corner(0.42, (j + 0.5) / 5).setZ(z + 0.02),
            snow,
          )
      } else {
        for (const s of [-1, 1]) {
          beam(corner(0, 0).setZ(z + s * 0.03), corner(1, 1).setZ(z + s * 0.03), 0.135, snow)
          beam(corner(0, 1).setZ(z + s * 0.03), corner(1, 0).setZ(z + s * 0.03), 0.135, snow)
          stripe(0.4, 0, 0.6, 1, snow, s * 0.11)
          stripe(0, 0.35, 1, 0.65, snow, s * 0.12)
          stripe(0.45, 0, 0.55, 1, red, s * 0.13)
          stripe(0, 0.41, 1, 0.59, red, s * 0.14)
        }
      }
      return
    }
    for (let i = 0; i < 3; i++) {
      const a = vec(x + i * 0.92, y + 5.3, z + Math.sin(i) * 0.36),
        b = vec(x + (i + 1) * 0.92, y + 5.3, z + Math.sin(i + 1) * 0.36)
      quad(a, b, b.clone().setY(y + 3.75), a.clone().setY(y + 3.75), flag[i])
    }
  }
  // Pit apron, individual shutters, hospitality windows and timing screens.
  const end = spa ? 13 : silver ? 19 : 18
  for (let i = -15; i < end; i++) {
    const z = -10 * i
    block(21, -0.27, z, 19, 0.55, 10, 0x666974)
    block(18, 0.04, z, 0.18, 0.025, 10, snow)
    block(24, 0.04, z, 0.25, 0.025, 10, accent)
    block(36, 3.25, z, 18, 14.5, 10, spa ? 0x76828a : 0xc1c8c9)
    block(26.9, 2.4, z, 0.3, 4.8, 9, ink)
    for (let j = 0; j < 4; j++) block(26.68, 0.7 + j * 0.95, z, 0.1, 0.065, 8.9, steel)
    block(26.65, 5.1, z, 0.8, 0.52, 9.7, i % 4 === 0 ? accent : ink)
    block(26, 5.65, z, 3, 0.45, 10, snow)
    block(26.55, 8, z, 1, 3.9, 10, glass)
    for (let j = -2; j < 3; j++) block(25.96, 8, z + 2 * j, 0.18, 4, 0.12, steel)
    block(25.8, 7, z, 0.3, 0.14, 10, snow)
    block(35, 10.35, z, 22, 0.65, 10, snow)
    block(23.94, 10.35, z, 0.13, 0.49, 10, accent)
    if (i % 3 === 0) {
      block(15.2, 1.1, z, 2, 2.3, 6.8, ink)
      block(15.2, 2.6, z, 2.85, 0.22, 7.1, 0xb3bcc4)
      for (let k = -1; k <= 1; k++) block(14.13, 1.56, z + 2 * k, 0.12, 0.74, 1.45, 0x517693)
    }
    if (gulf && i % 2 === 0) tent(35, 10.8, z, 11, 10)
    if (!gulf && !silver && i % 4 === 0) flags(26, 10.6, z)
    if (spa) {
      block(36, 12.3, z, 16, 3.7, 10, ink)
      block(27.9, 12.3, z, 0.5, 2.5, 9.3, glass)
      block(35, 14.35, z, 20, 0.5, 10, snow)
    }
  }
  // Landmark buildings beside the starting straight.
  if (silver) {
    // Silverstone Wing and the hotel facing it across the Hamilton Straight.
    const ridge = [
      [-155, 16],
      [-87, 23],
      [-26, 16],
      [22, 25],
      [75, 16],
      [126, 23],
      [167, 16],
      [185, 28],
    ]
    for (let i = 1; i < ridge.length; i++) {
      const [s, h] = ridge[i - 1],
        [t, k] = ridge[i]
      const a = vec(21, h, -s),
        b = vec(21, k, -t),
        c = vec(49, 14, -t),
        d = vec(49, 14, -s)
      quad(a, b, c, d, snow)
      quad(a, b, vec(24, 10, -t), vec(24, 10, -s), i % 2 ? 0x31586d : 0x233f52)
      beam(a, b, 0.75, snow)
      beam(a, d, 0.44, steel)
      for (let j = 0; j < 8; j++)
        beam(a.clone().lerp(b, j / 8), vec(24, 10, -s - ((t - s) * j) / 8), 0.16, steel)
    }
    face(vec(21, 28, -185), vec(49, 14, -185), vec(24, 10, -185), ink)
    for (let j = 0; j < 14; j++) {
      const z = -78 - j * 8
      block(-34, 8, z, 20, 24, 8, 0xb7b8b4)
      for (let floor = 0; floor < 5; floor++) {
        block(-23.8, 2 + floor * 4, z, 1, 3, 7.5, glass)
        block(-23, 3.8 + floor * 4, z, 2.3, 0.45, 8, snow)
        block(-23, 2 + floor * 4, z, 0.3, 3.3, 0.25, steel)
      }
    }
    block(0, 12.8, -96, 53, 4.8, 6, glass)
    for (const y of [10.2, 15.4]) block(0, y, -96, 54, 0.55, 6.5, snow)
    for (let j = -6; j < 7; j++)
      beam(vec(j * 4 - 2, 10.2, -92.86), vec(j * 4 + 2, 15.4, -92.86), 0.27, steel)
    block(0, 12.8, -92.44, 29, 3.95, 0.28, snow, title)
  } else if (monza) {
    // Circular cantilevered podium and the glazed race control tower.
    block(29, 10, -82, 14, 22, 16, snow)
    for (let j = 0; j < 4; j++) {
      block(28, 12 + j * 3, -82, 16, 2.5, 18, glass)
      block(28, 13.33 + j * 3, -82, 17, 0.34, 19, snow)
    }
    block(15, 9, -82, 22, 1.5, 6, steel)
    beam(vec(6, 8.65, -82), vec(20, 5, -82), 0.8, ink)
    block(20, 5, -82, 1.5, 11, 3, steel)
    round(5, 10, -82, 6.3, 6.3, 2.1, red, 40)
    round(5, 11.15, -82, 6.5, 6.5, 0.25, snow, 40)
    round(5, 13.9, -82, 6, 6, 0.6, ink, 40)
    for (const x of [2, 8]) block(x, 12, -84, 0.35, 3.3, 0.35, snow)
    block(5, 10, -75.72, 9, 1.6, 0.13, snow, banner('MONZA', '#ad1a29'))
    // The historic oval crosses above Serraglio before Ascari.
    const d = 3190,
      a = yaw(d)
    for (const s of [-1, 1]) {
      const p = point(d, s * 16)
      p.y += 1
      box(p, 5, 12, 19, 0x847f74, a, lit)
    }
    const bridge = point(d)
    bridge.y += 7.4
    box(bridge, 67, 2.1, 19, 0xa49d8a, a, lit)
    for (let i = -15; i <= 15; i++) {
      const p = point(d, i * 2)
      p.y += 9.3
      box(p, 0.15, 2, 0.15, ink, a, lit)
    }
    for (const h of [9, 10]) box(bridge.clone().setY(bridge.y + h - 7.4), 65, 0.15, 0.15, ink, a, lit)
  } else if (gulf) {
    // Eight stepped rings around the glazed Sakhir tower.
    const x = 52,
      z = -207
    round(x, 0, z, 14, 15, 11, 0xf1dacc)
    for (let k = 0; k < 8; k++) {
      const r = 11 + k * 0.87,
        y = 6 + k * 5.55
      round(x, y, z, r, r, 5.6, 0x633647, 40)
      round(x, y + 2.4, z, r + 3, r, 0.85, snow, 40)
      round(x, y + 2, z, r + 0.16, r + 0.16, 0.46, red, 40)
      for (let j = 0; j < 28; j++) {
        const a = (j * Math.PI) / 14
        block(x + r * Math.sin(a), y, z + r * Math.cos(a), 0.44, 4.2, 0.44, j % 4 ? 0xff4a36 : 0xffe1ab)
      }
    }
    round(x, 49, z, 6, 21, 3, snow, 40)
    flags(x, 50, z)
  } else {
    // Stepped glass control rooms on the La Source end of the pits.
    for (let k = 0; k < 4; k++) {
      block(30, 12 + k * 3.25, -110, 17 + k, 3, 22, glass)
      block(30, 13.65 + k * 3.25, -110, 18 + k, 0.45, 23, snow)
    }
    block(30, 18, -98.35, 19, 3, 0.2, snow, title)
  }

  // A repeated crowd texture keeps the seating dense without thousands of separate people.
  const crowd = new T.MeshBasicMaterial({
    map: canvas(512, 384, (c) => {
      c.fillStyle = monza ? '#692832' : '#263952'
      c.fillRect(0, 0, 512, 384)
      const shirts = monza
        ? ['#cc2624', '#ec352b', '#ed483f', '#faf1e6', '#ea9c28', '#192835']
        : ['#1e3853', '#e85b25', '#faf6e8', '#233453', '#5c95bd', '#cb3731']
      for (let row = 0; row < 14; row++) {
        const y = row * 27 + 7
        c.fillStyle = '#131930'
        c.fillRect(0, y, 512, 6)
        for (let i = 0; i < 24; i++) {
          const x = i * 21 + random() * 5
          if (random() < 0.09) continue
          c.fillStyle = shirts[Math.floor(random() * shirts.length)]
          c.fillRect(x, y + 6, 17, 15)
          c.fillStyle = random() < 0.6 ? '#ddb394' : '#936854'
          c.fillRect(x + 4, y - 2, 9, 9)
          c.fillStyle = random() < 0.7 ? '#312734' : '#e8e5d2'
          c.fillRect(x + 3, y - 4, 11, 5)
        }
      }
      c.fillStyle = '#858984'
      c.fillRect(497, 0, 15, 384)
      for (let i = 0; i < 28; i++) {
        c.fillStyle = '#b1b4ad'
        c.fillRect(497, i * 14, 15, 3)
      }
    }),
    side: T.DoubleSide,
  })
  if (crowd.map) crowd.map.anisotropy = 8
  const reserves: { p: T.Vector3; r: number }[] = []
  for (const [d, side, bays, roof, offset] of stands[id]) {
    const a = yaw(d),
      axis = vec(Math.cos(a) * side, 0, Math.sin(a) * side)
    const centre = point(d, side * offset)
    const along = vec(Math.sin(a), 0, -Math.cos(a))
    for (let j = 0; j < bays; j++) {
      const step = (j - (bays - 1) * 0.5) * 10
      const foot = centre.clone().addScaledVector(along, step)
      const pad = foot.clone().addScaledVector(axis, 10)
      if (near(pad.x, pad.z).distance < 27) continue
      const base = point(d + step).y + (spa && d > 300 && d < 1200 ? 5 : 0)
      reserves.push({ p: pad, r: 17 })
      const at = (x: number, y: number, z = 0) =>
        foot
          .clone()
          .addScaledVector(axis, x)
          .addScaledVector(along, z)
          .setY(base + y)
      const part = (x: number, y: number, w: number, h: number, depth: number, col: number) =>
        box(at(x, y), w, h, depth, col, a, lit)
      part(9, -9, 18, 20.6, 10.05, steel)
      part(16, 6, 4, 10, 10, ink)
      // Sloped seating deck: local -Z runs up the bank.
      box(at(8, 6.4), 10.04, 0.6, 19, snow, a + (side * Math.PI) / 2, crowd, 0.56)
      // Break up the flat lower edge with a row of spectators in relief.
      if (d < 100 || (spa && d === 1020))
        for (let seat = 0; seat < 13; seat++) {
          const z = seat * 0.76 - 4.6
          const shirt = [monza ? red : 0x324b74, snow, accent, ink, 0xe26729][Math.floor(random() * 5)]
          box(at(1.7, 2.86, z), 0.43, 0.72, 0.49, shirt, a, lit)
          box(at(1.7, 3.36, z), 0.31, 0.36, 0.31, random() > 0.3 ? 0xd4a17d : 0x774934, a, lit)
        }
      part(0, 1.5, 0.4, 1.7, 10.05, ink)
      part(-0.22, 2.22, 0.19, 0.34, 10.05, accent)
      part(16, 11.8, 0.28, 1.5, 10.05, steel)
      if (roof) {
        part(17, 10, 0.54, 18, 0.55, steel)
        if (gulf) beam(at(17, 12), at(9, 17, 5), 0.34, steel)
        if (gulf) {
          if (j % 2 === 0) tent(at(9, 0, 5).x, base + 17, at(9, 0, 5).z, 12, 10, a)
        } else {
          part(8, 16.9, 22, 0.48, 10.1, snow)
          part(-3, 16.46, 0.32, 0.74, 10.1, monza ? red : ink)
          beam(at(17, 11), at(2, 16.75), 0.32, steel)
          beam(at(17, 19), at(-2, 17), 0.16, steel)
        }
      }
      if (j % 4 === 1 && Math.abs(a) < 0.1) {
        const p = at(0.15, 2.3)
        flags(p.x, p.y, p.z)
      }
    }
  }
  // Gantry-mounted start lights ahead of the grid, clear of the car and chase camera.
  const gantryZ = silver ? -19 : -31
  for (const x of [-14, 14]) block(x, 4, gantryZ, 0.58, 12, 0.58, steel)
  block(0, 9.7, gantryZ, 29, 0.54, 0.5, steel)
  if (monza || gulf) block(0, 11.16, gantryZ, 28, 2.6, 0.6, snow, title)
  block(0, 8.1, gantryZ, 7.8, 2.85, 0.55, 0x15171a)
  const bulbs: T.MeshBasicMaterial[] = []
  const lens = new T.CircleGeometry(0.45, 14)
  for (let j = 0; j < 5; j++) {
    const mat = new T.MeshBasicMaterial({ color: 0x391213 })
    bulbs.push(mat)
    for (let i = 0; i < 2; i++) {
      const bulb = new T.Mesh(lens, mat)
      bulb.position.set((j - 2) * 1.5, 7.49 + i * 1.18, gantryZ + 0.3)
      group.add(bulb)
    }
  }
  if (skin.length) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(skin, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
    g.computeVertexNormals()
    group.add(new T.Mesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })))
  }
  return {
    reserved(x: number, z: number) {
      return (
        (Math.abs(x) < 84 && z > -256 && z < 196) ||
        reserves.some(({ p, r }) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r)
      )
    },
    signals(clock: number) {
      bulbs.forEach((m, i) => m.color.setHex(clock < 0 && clock >= -3 + i * 0.55 ? 0xff1808 : 0x391213))
    },
  }
}
