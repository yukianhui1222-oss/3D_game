import * as T from 'three'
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
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z)
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...zs),
    bottom = Math.max(...zs)
  const firs = id === 'slalom',
    rocks = id === 'switchback',
    docks = id === 'port'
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
  const stride = firs ? 18 : rocks ? 48 : docks ? 52 : 105
  for (let i = left - 280; i < right + 280; i += stride)
    for (let j = top - 280; j < bottom + 280; j += stride) {
      const x = i + random() * stride * 0.75,
        z = j + random() * stride * 0.75
      const clear = near(x, z).distance
      if (clear < 25 || clear > 340) continue
      if (firs) {
        const h = 8 + random() * 22
        box(new T.Vector3(x, h * 0.23, z), 0.76, h * 0.46, 0.76, 0x281b47)
        cone(x, h * 0.17, z, h * 0.22, h * 0.49, 0x125255)
        cone(x, h * 0.42, z, h * 0.19, h * 0.44, 0x158472)
        cone(x, h * 0.63, z, h * 0.14, h * 0.37, 0x35ba98)
      } else if (rocks) {
        const h = Math.min(clear - 18, 38) * (1.2 + random() * 2)
        const radius = Math.min(clear - 18, 18 + random() * 19)
        for (let k = 0; k < 4; k++) {
          box(
            new T.Vector3(x, (h * (k + 0.5)) / 4, z),
            radius * (1.4 - 0.17 * k),
            h * 0.255,
            radius * (1.3 - 0.17 * k),
            [0x461e3e, 0x773049, 0xb7473f, 0xe06a42][k],
            0.3,
          )
        }
        box(new T.Vector3(x, h, z), radius * 0.89, 0.7, radius * 0.8, 0xffb15c, 0.3)
      } else if (docks) {
        if (clear < 34 || random() < 0.3) continue
        const rows = 1 + Math.floor(random() * 4)
        for (let k = 0; k < rows; k++) {
          const y = k * 4.1 + 2
          box(
            new T.Vector3(x, y, z),
            24,
            4,
            9,
            [0x913564, 0x305b93, 0xb25037, 0x157e89][Math.floor(random() * 4)],
          )
          for (const side of [-1, 1]) {
            box(new T.Vector3(x, y + 1.88, z + side * 4.52), 24, 0.15, 0.15, 0x63d7ff)
            for (let a = -11; a <= 11; a += 2)
              box(new T.Vector3(x + a, y, z + side * 4.52), 0.24, 3.8, 0.17, 0x2e2648)
          }
        }
        if (clear > 55 && random() < 0.19) {
          for (const side of [-1, 1]) box(new T.Vector3(x + side * 16, 20, z), 2, 40, 2, 0xf06b46)
          box(new T.Vector3(x, 40, z), 76, 3, 3, 0xff8758)
          box(new T.Vector3(x, 42, z), 76, 0.5, 3, 0xffde88)
          box(new T.Vector3(x + 27, 32, z), 0.36, 16, 0.36, 0x141127)
          box(new T.Vector3(x + 27, 24, z), 8, 3, 4, 0xd14d77)
        }
      } else if (clear > 64) {
        const h = 19 + random() * 14
        // Tilted solar arrays on either side of the expressway.
        box(new T.Vector3(x, h / 2, z), 1.5, h, 1.5, 0x696082)
        for (let k = -2; k <= 2; k++) {
          box(new T.Vector3(x, h + 1.5 * k, z + 6 * k), 44, 0.7, 5.95, 0x464596)
          box(new T.Vector3(x, h + 1.5 * k + 0.4, z + 6 * k), 44, 0.18, 0.3, 0xffb658)
        }
        cone(x, -0.6, z, 15, 5, 0x844473)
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
