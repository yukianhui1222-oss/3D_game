import * as T from 'three'
import { terrain } from './terrain.ts'
import type { Circuit } from './race.ts'

type Box = (
  pos: T.Vector3,
  w: number,
  h: number,
  d: number,
  color: number,
  angle?: number,
  material?: T.Material,
) => void

// Place scenery outside the full road envelope, including the inside of hairpins.
export function scenery(course: Circuit, group: T.Group, box: Box, random: () => number) {
  const { samples, id, near } = course
  const ground = terrain(course, group)
  const desert = id === 'bahrain',
    park = id === 'monza',
    airfield = id === 'silverstone'
  const accent = parseInt(course.colors[0].slice(1), 16)
  const contrast = parseInt(course.colors[1].slice(1), 16)
  // Pit garages, timing boxes and grandstands along the starting straight.
  for (let j = -9; j < 8; j++) {
    const z = j * 12
    const block = (x: number, y: number, w: number, h: number, d: number, color: number) =>
      box(new T.Vector3(x, y, z), w, h, d, color)
    block(30, 3, 16, 14, 12, 0x27233e)
    block(21.8, 7.7, 0.5, 3.2, 11.6, 0x455c89)
    block(21.7, 3, 0.7, 5, 10, 0x100e27)
    block(21, 5.65, 2, 0.22, 11, accent)
    block(29.6, 10.35, 19, 0.7, 12, 0xd8d6ee)
    block(20, 10.35, 0.2, 0.4, 12, contrast)
    block(-35, 5, 1, 18, 1, 0x8883a4)
    block(-26, 14, 21, 0.6, 12, 0x1d203d)
    block(-26, -1.6, 16, 4, 12, 0x27233e)
    block(-16, 13.55, 0.32, 0.26, 12, accent)
    for (let k = 0; k < 8; k++) {
      block(-19 - k * 2, 1 + k * 1.14, 2.1, 1.5, 12, (j + k) % 3 === 0 ? 0xada3c7 : 0x45416a)
      for (let seat = 0; seat < 9; seat++) {
        const t = random()
        if (t < 0.16) continue
        box(
          new T.Vector3(-19 - k * 2, 2.35 + k * 1.14, z + seat * 1.3 - 5.2),
          0.68,
          1.3,
          0.74,
          t < 0.5 ? contrast : t < 0.7 ? accent : 0xddd3ec,
        )
      }
    }
  }
  if (desert) {
    const tower = new T.Group()
    tower.position.set(68, ground(68, -52), -52)
    for (let k = 0; k < 8; k++) {
      const r = 10 + k * 0.7
      for (const edge of [false, true]) {
        const part = new T.Mesh(
          new T.CylinderGeometry(r + (edge ? 3 : 0), r, edge ? 1 : 5.2, 32),
          new T.MeshBasicMaterial({ color: edge ? 0xffcf94 : k % 2 ? 0x6d3850 : 0x402a48 }),
        )
        part.position.y = 3 + k * 6 + (edge ? 2.6 : 0)
        tower.add(part)
      }
    }
    group.add(tower)
  }
  const cones: T.Matrix4[] = [],
    colors: number[] = []
  const dummy = new T.Object3D()
  function cone(x: number, y: number, z: number, r: number, h: number, c: number) {
    dummy.position.set(x, y + h / 2, z)
    dummy.scale.set(r, h, r)
    dummy.rotation.y = random() * 6
    dummy.updateMatrix()
    cones.push(dummy.matrix.clone())
    colors.push(c)
  }

  // Distribute scenery along the course instead of filling the entire bounding box.
  for (let i = 0; i < samples.length; i += 4) {
    for (const side of [-1, 1]) {
      const range = 26 + random() ** 1.25 * 235
      const p = course.point((course.length * i) / samples.length, side * range)
      const { x, z } = p
      if (Math.abs(x) < 95 && Math.abs(z) < 155) continue
      if (near(x, z).distance < 26) continue
      const base = ground(x, z)
      if (desert) {
        if (range < 72 || random() > 0.28) continue
        const size = 15 + random() * 45
        if (near(x, z).distance > size + 22)
          cone(x, base - 2, z, size, size * 0.44, random() > 0.5 ? 0x9f5650 : 0xb97153)
      } else if (airfield && range > 80 && random() < 0.09) {
        if (near(x, z).distance < 58) continue
        box(new T.Vector3(x, base + 4, z), 46, 16, 30, 0x3d455d)
        box(new T.Vector3(x, base + 12, z), 49, 0.8, 31, 0x8ea6bc)
        for (const a of [-15, 0, 15]) box(new T.Vector3(x + a, base + 6, z), 13, 10, 30.1, 0x191e35)
      } else {
        if (airfield && random() > 0.12) continue
        const h = park ? 10 + random() * 11 : 10 + random() * 22
        box(new T.Vector3(x, base + h * 0.2, z), 0.8, h * 0.6, 0.8, 0x281b47)
        cone(x, base + h * 0.2, z, h * (park ? 0.36 : 0.22), h * 0.54, park ? 0x11533f : 0x133a48)
        cone(x, base + h * 0.45, z, h * (park ? 0.29 : 0.17), h * 0.55, park ? 0x308256 : 0x127562)
      }
    }
  }
  if (cones.length) {
    const mesh = new T.InstancedMesh(
      new T.ConeGeometry(1, 1, 7),
      new T.MeshLambertMaterial({ flatShading: true }),
      cones.length,
    )
    cones.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(colors[i]))
    })
    group.add(mesh)
  }
}
