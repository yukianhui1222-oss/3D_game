import * as T from 'three'
import type { Circuit } from './race.ts'
import { terrain } from './terrain.ts'
import { venue, type Box } from './venues.ts'

export function scenery(
  course: Circuit,
  group: T.Group,
  box: Box,
  random: () => number,
  canvas: Parameters<typeof venue>[4],
) {
  const { samples, id, near, point } = course
  const ground = terrain(course, group)
  const { signals, reserved } = venue(course, group, box, random, canvas)
  const desert = id === 'bahrain',
    park = id === 'monza',
    airfield = id === 'silverstone'
  const cones: [T.Matrix4, number][] = [],
    crowns: [T.Matrix4, number][] = []
  const dummy = new T.Object3D()
  function plant(
    batch: typeof cones,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    angle = 0,
    tilt = 0,
  ) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, angle, tilt, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    batch.push([dummy.matrix.clone(), c])
  }
  const leaves = [0x336034, 0x4b773a, 0x729549, 0x3d6e31]
  // Keep the first belt of forest close, then vary the silhouette into the distance.
  for (let i = 0; i < samples.length; i += airfield ? 10 : 3) {
    for (const side of [-1, 1]) {
      const d = (i * course.length) / samples.length
      const range = desert
        ? 29 + random() * 250
        : airfield
          ? 56 + random() * 215
          : 23 + random() ** 1.65 * 190
      const { x, z } = point(d, side * range)
      if (reserved(x, z)) continue
      const clear = near(x, z).distance
      if (clear < 24) continue
      const y = ground(x, z)
      if (desert) {
        if (range < 90 || random() > 0.12) continue
        const size = 20 + random() * 65
        if (clear > size + 22)
          plant(
            crowns,
            x,
            y - 3,
            z,
            size,
            5 + size * 0.1,
            size * 0.66,
            random() > 0.5 ? 0xc89f71 : 0xcfa676,
            random() * 6,
          )
      } else if (airfield && random() < 0.045 && clear > 72) {
        if (reserved(x + 20, z) || reserved(x - 20, z)) continue
        const a = course.yaw(d)
        box(new T.Vector3(x, y + 4, z), 46, 16, 30, 0x525c62, a)
        box(new T.Vector3(x, y + 12, z), 48, 0.65, 31, 0xbdc5cb, a)
        for (const k of [-15, 0, 15])
          box(new T.Vector3(x + Math.cos(a) * k, y + 5, z + Math.sin(a) * k), 13, 12, 30.1, 0x263846, a)
      } else {
        if (airfield && random() < 0.65) continue
        const h = park ? 12 + random() * 13 : airfield ? 6 + random() * 7 : 14 + random() * 20
        box(new T.Vector3(x, y + h * 0.2, z), 0.66, h * 0.6, 0.66, 0x453a31)
        if (park || airfield) {
          const col = leaves[Math.floor(random() * 4)]
          plant(crowns, x, y + h * 0.65, z, h * 0.39, h * 0.4, h * 0.39, col, random() * 6)
          plant(
            crowns,
            x + 3,
            y + h * 0.79,
            z - 2,
            h * 0.24,
            h * 0.34,
            h * 0.27,
            leaves[Math.floor(random() * 4)],
            random() * 6,
          )
        } else {
          for (let k = 0; k < 3; k++)
            plant(
              cones,
              x,
              y + h * (0.4 + 0.2 * k),
              z,
              h * (0.22 - 0.04 * k),
              h * 0.53,
              h * (0.22 - 0.04 * k),
              [0x193c2e, 0x20503b, 0x316040][k],
              random() * 6,
            )
        }
      }
    }
  }
  if (desert) {
    // Palm rows and the patches of landscaping between the Sakhir straights.
    for (let d = 0; d < course.length; d += 23) {
      if (
        !(
          (d > 215 && d < 450) ||
          (d > 1100 && d < 1570) ||
          (d > 2870 && d < 3400) ||
          (d > 4840 && d < 5190)
        )
      )
        continue
      for (const s of [-1, 1]) {
        const { x, z } = point(d, s * (24 + random() * 9))
        if (near(x, z).distance < 22 || reserved(x, z)) continue
        const h = 8 + random() * 5,
          y = ground(x, z)
        box(new T.Vector3(x, y + h * 0.47, z), 0.49, h * 1.1, 0.49, 0x966641)
        for (let j = 0; j < 9; j++) {
          const a = (Math.PI * 2 * j) / 9
          plant(
            crowns,
            x + Math.cos(a) * 2,
            y + h,
            z - Math.sin(a) * 2,
            3.1,
            0.32,
            0.67,
            j % 2 ? 0x396735 : 0x668544,
            a,
            random() * 0.7 - 0.35,
          )
        }
      }
    }
  }
  for (const [batch, geo] of [
    [cones, new T.ConeGeometry(1, 1, 7)],
    [crowns, new T.IcosahedronGeometry(1, 0)],
  ] as const) {
    if (!batch.length) continue
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ flatShading: true }), batch.length)
    batch.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new T.Color(c))
    })
    group.add(mesh)
  }

  // Trackside detail pass: light masts, advertising boards, and low shrubs/boulders.
  const poles: [T.Matrix4, number][] = [],
    lamps: [T.Matrix4, number][] = [],
    boards: [T.Matrix4, number][] = [],
    shrubs: [T.Matrix4, number][] = []
  const palette = [0x101830, 0x0e6b7a, 0xa81c4b, 0xd8dce6, 0x26294a]
  for (let d = 140; d < course.length - 120; d += 190) {
    for (const s of [-1, 1]) {
      const p = point(d, s * 16.5)
      if (reserved(p.x, p.z) || near(p.x, p.z).distance < 15.5) continue
      const y = ground(p.x, p.z)
      const yaw = course.yaw(d)
      plant(poles, p.x, y + 6.5, p.z, 0.28, 13, 0.28, 0x3b4458, yaw)
      const armX = p.x - Math.cos(yaw) * s * 1.4
      const armZ = p.z - Math.sin(yaw) * s * 1.4
      plant(poles, armX, y + 12.8, armZ, 3.0, 0.26, 0.26, 0x4c5870, yaw)
      plant(lamps, armX, y + 12.55, armZ, 2.2, 0.24, 0.65, desert ? 0xffe6b8 : 0xdcf4ff, yaw)
    }
  }
  for (let d = 40; d < course.length - 40; d += 58) {
    const s = Math.floor(d / 58) % 2 ? 1 : -1
    const p = point(d, s * 14.4)
    if (reserved(p.x, p.z) || near(p.x, p.z).distance < 13.6) continue
    const y = ground(p.x, p.z)
    const yaw = course.yaw(d)
    const col = palette[Math.floor(d / 58) % palette.length]
    plant(boards, p.x, y + 0.9, p.z, 0.24, 1.35, 11.5, col, yaw)
    plant(boards, p.x, y + 1.62, p.z, 0.28, 0.14, 11.6, 0x54fff7, yaw)
  }
  for (let i = 0; i < samples.length; i += 6) {
    const d = (i * course.length) / samples.length
    for (const s of [-1, 1]) {
      if (random() > 0.42) continue
      const p = point(d, s * (16 + random() * 11))
      if (reserved(p.x, p.z) || near(p.x, p.z).distance < 15.2) continue
      const y = ground(p.x, p.z)
      const sz = desert ? 0.9 + random() * 1.6 : 1.1 + random() * 1.8
      const col = desert
        ? random() > 0.5
          ? 0xb58d64
          : 0x9c7651
        : leaves[Math.floor(random() * leaves.length)]
      plant(shrubs, p.x, y + sz * 0.3, p.z, sz * 1.3, sz * 0.72, sz * 1.1, col, random() * 6)
    }
  }
  for (const [batch, geo, mat] of [
    [poles, new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ flatShading: true })],
    [lamps, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial()],
    [boards, new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ flatShading: true })],
    [shrubs, new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ flatShading: true })],
  ] as const) {
    if (!batch.length) continue
    const mesh = new T.InstancedMesh(geo, mat, batch.length)
    batch.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new T.Color(c))
    })
    group.add(mesh)
  }
  return signals
}
