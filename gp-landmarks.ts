import * as T from 'three'
import type { Circuit } from './race.ts'
import type { Box } from './venues.ts'
import { settings, buildLocation, waterfront } from './calendar-venues.ts'

export type Site = {
  course: Circuit
  group: T.Group
  ground: (x: number, z: number) => number
  lit: T.Material
  box: Box
  beam: (from: T.Vector3, to: T.Vector3, size: number, color: number) => void
  random: () => number
  reserve: (x: number, z: number, r: number) => void
  free: (x: number, z: number, r: number) => boolean
}

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const white = 0xf3f1de,
  red = 0xc82131,
  steel = 0x6e8190,
  blue = 0x184775,
  ink = 0x1c2837
// Overlapping basins inside the circuit. Negative values are water.
export function shore(id: string, x: number, z: number) {
  if (settings[id]) return waterfront(id, x, z)
  if (id !== 'melbourne') return Infinity
  return (
    Math.min(
      Math.hypot((x - 540) * 0.6, z + 688) - 212,
      Math.hypot(x - 342, (z + 403) * 0.62) - 137,
      Math.hypot(x - 252, (z + 37) * 0.31) - 121,
      Math.hypot(x - 270, (z - 241) * 0.62) - 97,
    ) +
    3 * Math.sin(z / 22) +
    2 * Math.sin(x / 16)
  )
}

export function shapeLandscape(group: T.Group, course: Circuit) {
  const { id } = course
  const mesh = group.children.at(-1) as T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>
  const position = mesh.geometry.getAttribute('position')
  const grass =
    settings[id]?.grass ?? (id === 'spielberg' ? 0x58804b : id === 'austin' ? 0x96854d : id === 'interlagos' ? 0x538649 : 0x498461)
  const lake = settings[id]?.water
  mesh.material.color.setHex(0xffffff)
  mesh.material.vertexColors = true
  const colors = new Float32Array(position.count * 3),
    tint = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    const margin = shore(id, x, z)
    if (lake && margin < 18) {
      const y = lake[4]
      const bank = T.MathUtils.lerp(y - 3, y + 1.1, T.MathUtils.smoothstep(margin, -10, 1))
      position.setY(i, T.MathUtils.lerp(bank, position.getY(i), T.MathUtils.smoothstep(margin, 10, 18)))
    } else if (margin < 19) {
      // Raise a continuous bank above the water before blending back to terrain.
      // The edge of each water tile stays buried even on the low side of the park.
      const bank = T.MathUtils.lerp(-2.8, 0.52, T.MathUtils.smoothstep(margin, -8, 4))
      position.setY(i, T.MathUtils.lerp(bank, position.getY(i), T.MathUtils.smoothstep(margin, 12, 19)))
    }
    tint
      .setHex(margin < 6 ? 0xb5a979 : grass)
      .multiplyScalar(0.86 + 0.11 * Math.sin(x / 27 + z / 42) + 0.06 * Math.cos(z / 11))
    tint.toArray(colors, i * 3)
  }
  mesh.geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  if (lake) mesh.geometry.computeVertexNormals()
  if (id === 'melbourne') {
    mesh.geometry.computeVertexNormals()
    // Clip the water to the basins, including where the surrounding road is below lake level.
    const pos: number[] = []
    for (let x = 100; x < 920; x += 6)
      for (let z = -930; z < 430; z += 6) {
        if (shore(id, x + 3, z + 3) > 8) continue
        const y = -0.38
        pos.push(x, y, z, x, y, z + 6, x + 6, y, z, x + 6, y, z, x, y, z + 6, x + 6, y, z + 6)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.computeVertexNormals()
    group.add(
      new T.Mesh(geo, new T.MeshPhongMaterial({ color: 0x2888a1, specular: 0xc7e9ee, shininess: 45 })),
    )
  }
}

function lakeside({ group, box, beam, random, lit }: Site) {
  for (let i = 0; i < 145; i++) {
    const x = 155 + random() * 720,
      z = random() * 1200 - 890
    if (shore('melbourne', x, z) < -12) box(V(x, -0.35, z), 3 + random() * 6, 0.03, 0.32, 0x87bdc6, 0.14)
  }
  for (const [x, z, s] of [
    [345, -128, 1],
    [316, -55, 0.7],
    [344, 49, 1.1],
    [472, -598, 1],
    [743, -573, 1.2],
    [292, -270, 0.8],
    [227, 255, 1],
  ]) {
    box(V(x, -0.05, z), 3 * s, 1 * s, 9 * s, white, 0.28, lit)
    box(V(x, 0.45, z), 2.4 * s, 0.55 * s, 6 * s, blue, 0.28, lit)
    beam(V(x, 0, z), V(x, 13 * s, z), 0.17, ink)
    const sail = new T.BufferGeometry()
    sail.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [x, 1, z, x, 13 * s, z, x + 2 * s, 1, z + 5 * s, x, 1, z, x, 10 * s, z, x - 2 * s, 1, z - 4 * s],
        3,
      ),
    )
    sail.computeVertexNormals()
    const boat = new T.Mesh(sail, new T.MeshLambertMaterial({ color: white, side: T.DoubleSide }))
    box(V(x, 0.88, z), 0.2, 0.24, 9 * s, red, 0.28, lit)
    group.add(boat)
  }
}

function austinTower({ box, beam, ground, lit, reserve }: Site) {
  const x = -300,
    z = 34,
    y = ground(x, z)
  reserve(x, z, 46)
  const at = (a: number, h: number, b: number) => V(x + a, y + h, z + b)
  box(at(0, -2, 0), 23, 7, 23, steel, 0, lit)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      beam(at(8 * s, 0, 8 * t), at(4 * s, 73, 4 * t), 0.94, white)
      for (let i = 0; i < 9; i++) {
        const a = 8 - i * 0.44,
          b = a - 0.44
        beam(at(a * s, i * 8, a * t), at(-b * s, i * 8 + 8, b * t), 0.32, white)
        beam(at(a * s, i * 8, a * t), at(b * s, i * 8 + 8, -b * t), 0.32, white)
      }
    }
  }
  for (let j = 0; j < 34; j++) {
    const a = j * 0.65
    box(at(2 * Math.cos(a), j * 2.05, 2 * Math.sin(a)), 5, 0.34, 3, steel, a, lit)
  }
  box(at(0, 68, 0), 19, 1.2, 17, white, 0, lit)
  box(at(0, 70, 0), 16, 3.2, 14, 0x1b425b, 0, lit)
  box(at(0, 72, 0), 20, 0.75, 18, white, 0, lit)
  // A fan of red ribs bends over the observation deck and flares over the stage.
  for (let j = -8; j <= 8; j++) {
    const spine = [
      [1.7, 15, 40],
      [1.3, 19, 23],
      [0.74, 29, 11],
      [0.74, 67, 9],
      [0.74, 73, 8],
      [0.74, 76, 5],
      [0.74, 77, -1],
      [0.74, 77, -14],
    ]
    let last = at(1.8 * j, 14, 45)
    for (const [scale, h, b] of spine) {
      const p = at(j * scale, h, b)
      beam(last, p, 0.61, red)
      last = p
    }
  }
  box(at(0, 1, 31), 29, 6, 18, ink, 0, lit)
  for (const s of [-1, 1]) box(at(s * 13, 8, 32), 2.2, 15, 2.2, steel, 0, lit)
}

function alps({ course, group, ground, box, beam, reserve, lit, random }: Site) {
  // Faceted ridges follow the perimeter rather than the camera.
  const peaks: number[] = [],
    cols: number[] = []
  const face = (a: T.Vector3, b: T.Vector3, c: T.Vector3, color: number) => {
    const tint = new T.Color(color).multiplyScalar(0.8 + random() * 0.22)
    for (const p of [a, b, c]) {
      peaks.push(p.x, p.y, p.z)
      cols.push(tint.r, tint.g, tint.b)
    }
  }
  const ridge = (t: number, i: number) => {
    const r = 1 + i * 0.105
    const x = 440 + Math.cos(t) * r * 810,
      z = -110 + Math.sin(t) * r * 797
    const level = 145 + 39 * Math.sin(9 * t) + 24 * Math.cos(17 * t) + 19 * Math.sin(29 * t)
    return V(x, [-17, level * 0.48, level * 0.85, level][i], z)
  }
  for (let n = 0; n < 120; n++)
    for (let j = 0; j < 3; j++) {
      const t = (n * Math.PI) / 60,
        u = ((n + 1) * Math.PI) / 60
      const a = ridge(t, j),
        b = ridge(u, j),
        c = ridge(u, j + 1),
        d = ridge(t, j + 1)
      const col = j === 0 ? 0x31583f : j === 1 ? 0x537168 : d.y > 158 ? 0xcad7de : 0x707f88
      face(a, b, c, col)
      face(a, c, d, col)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(peaks, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  group.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })))
  const center = course.point(502, 49)
  center.y = ground(center.x, center.z)
  reserve(center.x, center.z, 49)
  // Samples from the return leg can also land between Turn 1 and the sculpture.
  for (const d of [383, 420, 460]) {
    const view = course.point(d, 27)
    reserve(view.x, view.z, 28)
  }
  const at = (x: number, y: number, z: number) => center.clone().add(V(x, y, z))
  // Steel arch with a low-poly charging bull suspended inside it.
  for (let j = 0; j < 40; j++) {
    const arch = (i: number) =>
      at(
        2 * Math.cos((i * Math.PI) / 20),
        14 + 18 * Math.sin((i * Math.PI) / 20),
        18 * Math.cos((i * Math.PI) / 20),
      )
    beam(arch(j), arch(j + 1), 1.5, steel)
  }
  box(at(0, 1, 0), 11, 6, 29, 0x837e74, 0, lit)
  const body = new T.Mesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshLambertMaterial({ color: 0x674133, flatShading: true }),
  )
  body.position.copy(at(0, 15, 0))
  body.scale.set(3.2, 3.8, 8.2)
  body.rotation.x = 0.28
  group.add(body)
  box(at(0, 14, 8), 5, 5.5, 4.8, 0x613e32, 0, lit, 0.45)
  for (const s of [-1, 1]) {
    beam(at(2 * s, 15, 8), at(5 * s, 17, 9), 1.1, white)
    beam(at(5 * s, 17, 9), at(6 * s, 19, 10), 0.56, white)
    beam(at(2 * s, 14, 4), at(2 * s, 8, 6), 1.6, 0x674133)
    beam(at(2 * s, 8, 6), at(2 * s, 9, 10), 0.9, 0x674133)
    beam(at(2 * s, 16, -4), at(2 * s, 13, -10), 1.7, 0x674133)
    beam(at(2 * s, 13, -10), at(2 * s, 10, -12), 1, 0x674133)
  }
  beam(at(0, 17, -6), at(0, 22, -10), 0.6, 0x674133)
  beam(at(0, 22, -10), at(0, 21, -14), 0.5, 0x674133)
}

function skyline(site: Site, x: number, z: number, h: number, w: number) {
  const { ground, box, lit, random, reserve } = site
  const y = ground(x, z)
  reserve(x, z, w)
  const tint = [0x566e7e, 0x4d708d, 0x899398, 0x60757d][Math.floor(random() * 4)]
  box(V(x, y + h / 2 - 5, z), w, h + 10, w, tint, 0, lit)
  const trim = random() > 0.5 ? 0xc2c5bf : 0x92a4ac
  for (let j = 3; j <= h; j += 4) box(V(x, y + j, z), w + 0.9, 1.12, w + 0.9, trim, 0, lit)
  for (const s of [-1, 1]) box(V(x + s * w * 0.4, y + h * 0.5, z), 1.1, h, w + 1.1, trim, 0, lit)
  box(V(x, y + h + 1, z), w * 0.65, 2, w * 0.62, steel, 0, lit)
  if (h > 69) box(V(x, y + h + 6, z), 0.5, 12, 0.5, ink, 0, lit)
}

function bridge({ course, box, beam, lit }: Site, d: number, color: number) {
  const a = course.yaw(d),
    p = course.point(d)
  const at = (x: number, y: number, z = 0) =>
    V(p.x + x * Math.cos(a) - z * Math.sin(a), p.y + y, p.z + x * Math.sin(a) + z * Math.cos(a))
  for (const x of [-16, 16]) box(at(x, 2), 2, 13, 4, steel, a, lit)
  for (const h of [8.6, 12.2]) box(at(0, h), 36, 0.52, 5, white, a, lit)
  box(at(0, 10.4), 35, 3.4, 4, 0x24455c, a, lit)
  box(at(0, 8.17), 36, 0.48, 5, color, a, lit)
  for (const z of [-2.25, 2.25])
    for (let i = -8; i <= 8; i++) {
      const h = i % 2 ? 8.6 : 12.2
      beam(at(2 * i - 1, h, z), at(2 * i + 1, 20.8 - h, z), 0.23, white)
    }
}

export function landmarks(site: Site) {
  const { course, group, ground, box, random, lit, free, reserve } = site
  const { id, point, near, yaw } = course
  const alpine = id === 'spielberg',
    texas = id === 'austin',
    park = id === 'melbourne',
    brazil = id === 'interlagos'
  if (alpine) alps(site)
  if (texas) {
    austinTower(site)
    // Painted stars on the outside of the two uphill braking zones.
    for (const d of [307, 3425]) {
      const center = point(d, 106)
      if (near(center.x, center.z).distance < 53 || !free(center.x, center.z, 30)) continue
      const pos: number[] = []
      const vertex = (i: number) => {
        const r = i % 2 ? 8 : 20
        const a = yaw(d) + (i * Math.PI) / 5
        return [center.x + Math.sin(a) * r, center.y, center.z - Math.cos(a) * r]
      }
      center.y = ground(center.x, center.z) + 1.2
      reserve(center.x, center.z, 30)
      box(center.clone().add(V(0, -4, 0)), 42, 8, 42, blue, yaw(d), lit)
      for (let i = 0; i < 10; i++) pos.push(center.x, center.y, center.z, ...vertex(i + 1), ...vertex(i))
      const star = new T.BufferGeometry()
      star.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      const paint = new T.Mesh(star, new T.MeshBasicMaterial({ color: white }))
      paint.position.y = 0.05
      group.add(paint)
    }
  }
  if (park) lakeside(site)
  if (settings[id]) buildLocation(site, skyline, bridge)
  const crossings = settings[id] ? [] : alpine
    ? [900, 3440]
    : texas
      ? [1980, 3150]
      : park
        ? [620, 2020, 3160, 3820]
        : [835, 1780, 3700]
  for (const d of crossings) bridge(site, d, texas || alpine ? red : park ? blue : 0xfdd036)
  if (brazil || park) {
    // Frame the view across the lake on the approach to the fast chicane.
    if (park)
      for (const [x, z, h] of [
        [-157, 415, 91],
        [-123, 481, 65],
        [-65, 541, 127],
        [2, 620, 86],
        [-181, 563, 77],
        [-58, 642, 53],
      ]) {
        if (near(x, z).distance > 64 && free(x, z, 23)) skyline(site, x, z, h, 25)
      }
    for (let i = 0; i < 65; i++) {
      const d = park ? 850 + random() * 1390 : random() * course.length
      const side = park ? -1 : 1
      const { x, z } = point(d, side * (110 + random() * 263))
      if (near(x, z).distance < 94 || !free(x, z, 21) || shore(id, x, z) < 33) continue
      skyline(site, x, z, park ? 48 + random() * 116 : 21 + random() * 65, 16 + random() * 14)
    }
  }
  if (brazil) {
    // Trackside scoring pylon with split-flap panels and a gold roof.
    const p = point(185, 30),
      a = yaw(185)
    reserve(p.x, p.z, 12)
    const deck = (y: number, w: number, h: number, c: number) =>
      box(p.clone().add(V(0, y, 0)), w, h, w, c, a, lit)
    deck(11, 3, 28, steel)
    deck(23, 6, 29, ink)
    for (let i = 0; i < 12; i++) {
      deck(10 + i * 2.25, 6.2, 0.24, 0x419c79)
      for (let j = 0; j < 4; j++)
        box(
          p.clone().add(V(j - 1.5, 11 + i * 2.25, 3.12)),
          0.63,
          1,
          0.2,
          (i + j) % 3 ? 0xffce34 : 0x567270,
        )
    }
    deck(38, 7, 1.4, 0xffca30)
    deck(40, 6, 2.5, 0x188055)
  }
  // Farmhouses above the valley and campers along the back straight in Texas.
  if (texas || alpine)
    for (let i = 0; i < 80; i++) {
      const d = texas ? 2360 + random() * 1040 : random() * course.length
      const { x, z } = point(d, (texas ? 1 : -1) * (54 + random() * (texas ? 64 : 176)))
      if (near(x, z).distance < 48 || !free(x, z, 14)) continue
      const y = ground(x, z)
      reserve(x, z, 14)
      if (texas) {
        box(V(x, y + 1.5, z), 4, 3.7, 10, white, 0, lit)
        box(V(x, y + 2.1, z), 4.1, 1, 9, blue, 0, lit)
        box(V(x, y + 3.5, z), 2, 0.5, 4, steel, 0, lit)
        for (const k of [-3, 3]) box(V(x, y + 0.25, z + k), 4.25, 1.1, 1.2, ink, 0, lit)
      } else {
        box(V(x, y + 2, z), 14, 13, 10, 0xf3d6ad, 0, lit)
        for (const k of [-1, 1]) {
          box(V(x, y + 10, z + k * 2.8), 16, 0.65, 7, 0x893f2c, 0, lit, k * 0.48)
          for (let j = -2; j <= 2; j++) box(V(x + j * 2.6, y + 6, z + k * 5), 1.1, 2, 0.16, ink, 0, lit)
        }
        box(V(x + 4, y + 11, z), 1.3, 5, 1.4, 0x614a3a, 0, lit)
      }
    }
  // Marshalling posts, orange overalls and stacked impact barriers at alternating corners.
  for (let d = 265; d < course.length - 220; d += 225) {
    const s = Math.sin(yaw(d + 35) - yaw(d - 35)) > 0 ? -1 : 1
    const a = yaw(d),
      p = point(d, s * 19)
    if (near(p.x, p.z).distance < 18 || !free(p.x, p.z, 4)) continue
    reserve(p.x, p.z, 5)
    const at = (x: number, y: number, z: number) =>
      V(p.x + x * Math.cos(a) - z * Math.sin(a), p.y + y, p.z + x * Math.sin(a) + z * Math.cos(a))
    box(at(0, -0.6, 0), 3, 3.3, 5, steel, a, lit)
    box(at(0, 3.4, 0), 4, 0.28, 6, white, a, lit)
    for (const k of [-1, 1]) {
      box(at(0, 2, k * 2.2), 0.18, 3, 0.18, ink, a, lit)
      box(at(0, 1.65, k * 0.92), 0.52, 1.2, 0.59, 0xff580c, a, lit)
      box(at(0, 2.4, k * 0.92), 0.4, 0.42, 0.4, white, a, lit)
      for (let j = 0; j < 4; j++)
        box(at(-s * 2, 0.15, k * (3 + j)), 1.1, 2, 0.98, j % 2 ? white : red, a, lit)
    }
  }
  const trees: [T.Matrix4, number][] = [],
    dummy = new T.Object3D()
  for (let i = 0; i < course.length * (settings[id]?.trees ?? (alpine ? 0.64 : 0.35)); i++) {
    const d = random() * course.length,
      s = random() > 0.5 ? 1 : -1
    if (
      (park && s === 1 && d > 2180 && d < 3600) ||
      (texas && s === 1 && d > 4060 && d < 4660) ||
      (alpine && s === 1 && d > 320 && d < 700)
    )
      continue
    const { x, z } = point(d, s * (24 + random() ** 1.5 * 246))
    if (!free(x, z, 5) || shore(id, x, z) < 15 || near(x, z).distance < 24) continue
    if (texas && x > -466 && x < -257 && z > -45 && z < 72) continue
    const y = ground(x, z),
      h = (texas ? 4 : alpine ? 11 : 8) + random() * (texas ? 6 : settings[id] ? 7 : 13)
    box(V(x, y + 0.27 * h, z), 0.53, 0.7 * h, 0.53, 0x57453a, 0, lit)
    const tint = (
      alpine
        ? [0x1d4a35, 0x326143, 0x1b4436]
        : texas
          ? [0x6f7c36, 0x808344, 0x637b3b]
          : [0x477c4b, 0x285d40, 0x638b47]
    )[i % 3]
    for (let j = 0; j < (alpine ? 3 : 2); j++) {
      dummy.position.set(
        x + (alpine ? 0 : j * 0.18 * h),
        y + h * (alpine ? 0.45 + j * 0.21 : 0.65 + j * 0.15),
        z,
      )
      dummy.rotation.y = random() * 6
      dummy.scale.set(
        h * (alpine ? 0.23 - j * 0.04 : 0.38 - j * 0.11),
        h * (alpine ? 0.53 : 0.34),
        h * (alpine ? 0.23 - j * 0.04 : 0.32),
      )
      dummy.updateMatrix()
      trees.push([dummy.matrix.clone(), tint])
    }
  }
  if (!trees.length) return
  const grove = new T.InstancedMesh(
    alpine ? new T.ConeGeometry(1, 1, 7) : new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ flatShading: true }),
    trees.length,
  )
  trees.forEach(([m, c], i) => {
    grove.setMatrixAt(i, m)
    grove.setColorAt(i, new T.Color(c))
  })
  group.add(grove)
}
