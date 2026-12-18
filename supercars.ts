import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { glow, groundShadow } from './car.ts'
import type { SuperId } from './garage.ts'

type V = [number, number, number]
// Cross sections from splitter to tail: Z, half width, fender height, centre height.
const shapes: Record<SuperId, number[][]> = {
  3: [
    [-2.31, 0.88, 0.42, 0.39],
    [-2.08, 1.01, 0.59, 0.48],
    [-1.79, 1.06, 0.77, 0.56],
    [-1.4, 1.08, 0.83, 0.64],
    [-0.92, 1.01, 0.76, 0.72],
    [-0.33, 0.96, 0.76, 0.75],
    [0.36, 0.97, 0.77, 0.77],
    [1.05, 1.09, 0.91, 0.79],
    [1.5, 1.13, 0.94, 0.79],
    [1.97, 1.08, 0.88, 0.8],
    [2.26, 0.99, 0.79, 0.76],
  ],
  4: [
    [-2.37, 0.97, 0.39, 0.32],
    [-2.04, 1.08, 0.6, 0.36],
    [-1.72, 1.12, 0.82, 0.47],
    [-1.47, 1.12, 0.85, 0.52],
    [-1.13, 1.06, 0.76, 0.58],
    [-0.7, 0.93, 0.59, 0.66],
    [0.43, 0.94, 0.65, 0.7],
    [0.93, 1.08, 0.85, 0.71],
    [1.46, 1.13, 0.9, 0.72],
    [1.93, 1.11, 0.76, 0.7],
    [2.28, 1.07, 0.69, 0.63],
  ],
  5: [
    [-2.28, 0.87, 0.56, 0.6],
    [-2.12, 0.95, 0.66, 0.69],
    [-1.78, 1, 0.78, 0.75],
    [-1.36, 1.04, 0.83, 0.78],
    [-0.86, 0.99, 0.78, 0.79],
    [-0.52, 0.95, 0.8, 0.82],
    [0.6, 0.96, 0.8, 0.82],
    [1.24, 1.07, 0.87, 0.84],
    [1.71, 1.06, 0.86, 0.81],
    [2.08, 1, 0.82, 0.8],
    [2.22, 0.96, 0.8, 0.8],
  ],
}
export function supercar(id: SuperId, color: string, env: T.Texture) {
  const lm = id === 4,
    gt = id === 5
  const profile = shapes[id],
    nose = profile[0][0],
    tail = profile.at(-1)![0]
  const front = gt ? -1.36 : lm ? -1.47 : -1.4,
    rear = gt ? 1.33 : 1.45
  const track = gt ? 0.938 : lm ? 0.998 : 0.985
  const group = new T.Group()
  const finish = (color: string, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, envMap: env, envMapIntensity: 0.83 })
  const paint = finish(color, 0.57, 0.24),
    carbon = finish('#141622', 0.28, 0.48),
    glass = finish('#152334', 0.66, 0.12)
  const alloy = finish(gt ? '#efbd70' : '#bdc9d7', 0.64, 0.25)
  const steel = finish('#55596a', 0.5, 0.4)
  const brake = new T.MeshLambertMaterial({ color: 0xe22536 })
  const tyre = new T.MeshLambertMaterial({ color: 0x101116 }),
    black = new T.MeshBasicMaterial({ color: 0x070810 })
  const red = new T.MeshBasicMaterial({ color: 0xff1540 }),
    white = new T.MeshBasicMaterial({ color: 0xe1faff }),
    cyan = new T.MeshBasicMaterial({ color: 0x75faff })
  const parts = new Map<T.Material, T.BufferGeometry[]>()
  function add(m: T.Material, g: T.BufferGeometry) {
    const list = parts.get(m) ?? []
    list.push((g.index ? g.toNonIndexed() : g).deleteAttribute('uv'))
    parts.set(m, list)
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    r = 0,
  ) {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
    add(m, geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z))
  }
  function bar(m: T.Material, a: V, b: V, w: number, h = w) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      mid = new T.Vector3(...a).addScaledVector(v, 0.5)
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), v.normalize())
    const length = mid.distanceTo(new T.Vector3(...a)) * 2
    add(m, new T.BoxGeometry(w, h, length + 0.008).applyQuaternion(q).translate(mid.x, mid.y, mid.z))
  }
  function panel(m: T.Material, ...pts: V[]) {
    const g = new T.BufferGeometry(),
      data: number[] = []
    for (let i = 2; i < pts.length; i++)
      data.push(...pts[0], ...pts[i - 1], ...pts[i], ...pts[i], ...pts[i - 1], ...pts[0])
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    g.computeVertexNormals()
    add(m, g)
  }
  function ring(m: T.Material, x: number, y: number, z: number, r: number, t: number) {
    add(m, new T.TorusGeometry(r, t, 7, 32).translate(x, y, z))
  }
  const arch = 0.417
  const slices = profile.map((row) => row[0])
  for (const z of [front, rear]) {
    slices.push(z - arch - 0.02, z + arch + 0.02)
    for (let j = 0; j <= 20; j++) slices.push(z + arch * Math.cos((Math.PI * j) / 20))
  }
  slices.sort((a, b) => a - b)
  // Wheel openings are part of the body surface, leaving space for steering.
  function section(z: number, s: number): V[] {
    const k = Math.max(
      1,
      profile.findIndex((row) => row[0] >= z),
    )
    const a = profile[k - 1],
      b = profile[k],
      u = (z - a[0]) / (b[0] - a[0])
    const [, width, t, h] = a.map((v, i) => v + (b[i] - v) * u)
    const dx = Math.min(Math.abs(z - front), Math.abs(z - rear))
    const bottom = dx <= arch + 0.00001 ? 0.37 + Math.sqrt(Math.max(0, arch ** 2 - dx ** 2)) : 0.165
    const f = Math.max(bottom + 0.055, t),
      w = s * width
    return [
      [w * 0.979, bottom, z],
      [w, Math.max(bottom + 0.014, f - 0.13), z],
      [w * 0.969, f - 0.036, z],
      [w * 0.895, f, z],
      [w * 0.745, f - 0.017, z],
      [w * 0.61, h, z],
      [0, h, z],
    ]
  }
  for (const s of [-1, 1]) {
    let prev = section(nose, s)
    for (const z of slices.slice(1)) {
      const row = section(z, s)
      for (let j = 1; j < row.length; j++) panel(paint, prev[j - 1], row[j - 1], row[j], prev[j])
      const p = prev[0],
        q = row[0]
      panel(carbon, p, q, [s * 0.71, q[1], z], [s * 0.71, p[1], p[2]])
      prev = row
    }
    for (const z of [nose, tail]) panel(paint, [0, 0.165, z], ...section(z, s))
  }
  box(carbon, 0, 0.235, 0, 1.55, 0.18, 4.26)
  // Raked glasshouse, with different cabin position and roofline for every silhouette.
  const roof = lm ? 1.09 : gt ? 1.36 : 1.155,
    rw = lm ? 0.474 : gt ? 0.661 : 0.61
  const r0 = lm ? -0.48 : gt ? 0.045 : -0.35,
    r1 = lm ? 0.24 : gt ? 0.88 : 0.49
  const sill = lm ? 0.67 : gt ? 0.785 : 0.75,
    wind = lm ? -1.16 : gt ? -0.65 : -1.17,
    back = gt ? 1.73 : lm ? 1.36 : 1.58,
    base = lm ? 0.69 : 0.817
  const cowl = lm ? 0.56 : gt ? 0.794 : 0.666
  panel(glass, [-base, cowl, wind], [base, cowl, wind], [rw, roof, r0], [-rw, roof, r0])
  panel(glass, [-base, sill, back], [base, sill, back], [rw, roof, r1], [-rw, roof, r1])
  box(lm ? carbon : paint, 0, roof, (r0 + r1) / 2, rw * 2 + 0.04, 0.064, r1 - r0 + 0.09, 0, 0, 0, 0.031)
  for (const s of [-1, 1]) {
    const a: V = [s * base, cowl, wind],
      b: V = [s * rw, roof, r0],
      c: V = [s * rw, roof, r1],
      d: V = [s * base, sill, back]
    panel(glass, a, b, c, d)
    bar(lm ? carbon : paint, a, b, 0.055)
    bar(paint, c, d, gt ? 0.139 : 0.078)
    bar(carbon, [s * rw, roof, r1 - 0.109], [s * base, sill, r1 + 0.05], 0.052)
    bar(carbon, a, d, 0.042)
    panel(paint, a, d, [s * base, sill - 0.19, back], [s * base, cowl - 0.19, wind])
    bar(carbon, [s * (base - 0.05), sill - 0.061, -0.48], [s * 1.03, sill + 0.149, -0.53], 0.04)
    box(paint, s * 1.095, sill + 0.155, -0.53, 0.23, 0.105, 0.14, 0, s * 0.17, 0, 0.041)
    box(glass, s * 1.098, sill + 0.156, -0.46, 0.17, 0.064, 0.016, 0, s * 0.17)
    box(carbon, s * 0.98, 0.163, -0.015, 0.16, 0.09, 1.95)
    if (!gt) {
      panel(black, [s * 0.99, 0.29, -0.68], [s * 1.086, 0.723, 0.95], [s * 1.087, 0.275, 0.94])
      bar(paint, [s * 0.988, 0.29, -0.68], [s * 1.095, 0.75, 0.96], 0.052)
      bar(carbon, [s * 0.985, 0.22, -0.65], [s * 1.09, 0.24, 0.97], 0.08)
      for (let i = 0; i < 4; i++)
        box(carbon, s * 0.888, 0.837, front - 0.18 + 0.09 * i, 0.215, 0.02, 0.053, -0.06)
    } else {
      bar(alloy, [s * 0.994, 0.275, -0.88], [s * 1.04, 0.275, 0.86], 0.023)
      box(carbon, s * 0.973, 0.705, 0.53, 0.036, 0.047, 0.19)
    }
  }
  box(carbon, 0, 0.157, nose + 0.19, 2.1, 0.084, 0.54, 0, 0, 0, 0.035)
  box(black, 0, 0.323, nose - 0.016, gt ? 1.58 : 1.68, gt ? 0.216 : 0.176, 0.05)
  box(
    black,
    0,
    gt ? 0.588 : lm ? 0.436 : 0.514,
    tail + 0.015,
    gt ? 1.78 : 1.93,
    gt ? 0.307 : 0.36,
    0.091,
    0,
    0,
    0,
    0.04,
  )
  box(carbon, 0, 0.233, tail - 0.05, 2.04, 0.16, 0.34, 0.08)
  for (let i = -3; i <= 3; i++) box(carbon, i * 0.251, 0.166, tail - 0.07, 0.032, 0.155, 0.42, 0.15)
  const pipe = gt ? 0.71 : lm ? 0.172 : 0.326,
    jetHeight = lm ? 0.452 : 0.317
  for (const s of [-1, 1]) {
    const x = s * pipe
    ring(alloy, x, jetHeight, tail + 0.114, 0.088, 0.014)
    add(
      black,
      new T.CylinderGeometry(0.085, 0.085, 0.1, 24)
        .rotateX(Math.PI / 2)
        .translate(x, jetHeight, tail + 0.063),
    )
    if (gt) {
      for (const cx of [0.505, 0.773]) {
        ring(red, s * cx, 0.59, tail + 0.072, 0.098, 0.023)
        ring(red, s * cx, 0.59, tail + 0.072, 0.057, 0.009)
      }
      box(carbon, s * 0.671, 0.585, nose - 0.004, 0.46, 0.155, 0.086, 0, 0, 0, 0.037)
      box(white, s * 0.671, 0.597, nose - 0.05, 0.408, 0.072, 0.02)
      bar(carbon, [s * 0.44, 0.802, -1.72], [s * 0.41, 0.828, -0.6], 0.05)
    } else if (lm) {
      box(red, s * 0.828, 0.49, tail + 0.075, 0.045, 0.27, 0.018)
      box(red, s * 0.707, 0.49, tail + 0.075, 0.045, 0.27, 0.018)
      box(red, s * 0.946, 0.49, tail + 0.075, 0.045, 0.27, 0.018)
      bar(white, [s * 0.92, 0.413, -2.331], [s * 0.89, 0.8, -1.79], 0.043)
      bar(white, [s * 0.82, 0.413, -2.331], [s * 0.79, 0.8, -1.79], 0.029)
      bar(carbon, [s * 0.64, 0.59, 1.47], [s * 0.718, 1.15, 2.065], 0.068, 0.14)
      box(paint, s * 1.107, 1.174, 2.07, 0.044, 0.255, 0.53, -0.09)
    } else {
      for (const side of [-1, 1])
        bar(
          red,
          [s * 0.691, 0.585, tail + 0.069],
          [s * 0.898, 0.585 + side * 0.092, tail + 0.069],
          0.034,
        )
      bar(red, [s * 0.691, 0.585, tail + 0.069], [s * 0.34, 0.585, tail + 0.069], 0.033)
      bar(white, [s * 0.901, 0.665, -1.98], [s * 0.49, 0.407, -2.308], 0.041)
      bar(white, [s * 0.9, 0.496, -2.22], [s * 0.49, 0.407, -2.308], 0.036)
      bar(carbon, [s * 0.5, 0.401, -2.32], [s * 0.703, 0.159, -2.387], 0.067)
    }
  }
  if (lm) {
    box(carbon, 0, 1.183, 2.05, 2.21, 0.063, 0.425, -0.1)
    box(paint, 0, 1.215, 2.252, 2.21, 0.031, 0.051)
    box(paint, 0, 1.143, 0.127, 0.36, 0.138, 0.61, 0.07, 0, 0, 0.05)
    box(black, 0, 1.154, -0.18, 0.295, 0.084, 0.029)
    panel(paint, [0, 1.19, 0.23], [0, 1.09, 1.92], [0, 0.71, 1.85], [0, 0.763, 0.28])
    box(red, 0, 0.56, tail + 0.071, 1.28, 0.027, 0.026)
  } else if (gt) {
    box(paint, 0, 0.845, 2.135, 1.963, 0.089, 0.245, -0.29, 0, 0, 0.03)
    box(alloy, 0, 0.553, tail + 0.072, 0.422, 0.123, 0.016)
    box(black, 0, 0.553, tail + 0.085, 0.347, 0.077, 0.018)
    for (const s of [-1, 1]) {
      box(carbon, s * 0.11, roof + 0.037, (r0 + r1) / 2, 0.15, 0.012, 0.83)
      // Follow the hood contour rather than cutting through the body at its creases.
      for (let i = 1; i < profile.length && profile[i - 1][0] < wind; i++) {
        const [z0, , , h0] = profile[i - 1],
          [z1, , , h1] = profile[i]
        panel(
          carbon,
          [s * 0.035, h0 + 0.007, z0],
          [s * 0.185, h0 + 0.007, z0],
          [s * 0.185, h1 + 0.007, z1],
          [s * 0.035, h1 + 0.007, z1],
        )
      }
    }
  } else {
    for (let i = 0; i < 7; i++)
      box(carbon, 0, 0.836 + i * 0.033, 1.813 - i * 0.143, 1.191, 0.039, 0.121, -0.064)
    box(carbon, 0, 0.803, 2.206, 1.96, 0.059, 0.126)
    box(red, 0, 0.585, tail + 0.073, 0.536, 0.015, 0.017)
  }
  const forged = alloy.clone()
  forged.name = 'Forged'
  const wheels: T.Group[] = [],
    pivots: T.Group[] = []
  const circles = (mat: T.Material, r: number, depth: number) =>
    new T.Mesh(new T.CylinderGeometry(r, r, depth, 36).rotateZ(Math.PI / 2), mat)
  for (const z of [front, rear])
    for (const s of [-1, 1]) {
      const pivot = new T.Group(),
        wheel = new T.Group()
      pivot.position.set(s * track, 0.37, z)
      group.add(pivot)
      pivot.add(wheel)
      wheels.push(wheel)
      if (z === front) pivots.push(pivot)
      wheel.add(circles(tyre, 0.37, 0.259))
      const rim = circles(carbon, 0.288, 0.271)
      wheel.add(rim)
      const rotor = circles(steel, 0.222, 0.012)
      rotor.position.x = s * 0.14
      wheel.add(rotor)
      const caliper = new T.Mesh(new T.BoxGeometry(0.035, 0.22, 0.069), brake)
      caliper.position.set(s * 0.154, 0, 0.17)
      pivot.add(caliper)
      const spokes = [],
        n = gt ? 8 : lm ? 10 : 5
      for (let j = 0; j < n; j++)
        spokes.push(
          new T.BoxGeometry(0.032, 0.267, gt ? 0.054 : 0.034)
            .translate(s * 0.17, 0.134, 0.005)
            .rotateX((2 * j * Math.PI) / n),
        )
      wheel.add(new T.Mesh(mergeGeometries(spokes), forged))
      const lip = new T.Mesh(new T.TorusGeometry(0.273, 0.014, 6, 36).rotateY(Math.PI / 2), forged)
      lip.position.x = s * 0.17
      wheel.add(lip)
      const hub = circles(paint, 0.066, 0.037)
      hub.position.x = s * 0.185
      wheel.add(hub)
    }
  for (const [m, batch] of parts) group.add(new T.Mesh(mergeGeometries(batch), m))
  group.add(groundShadow())
  const exhaust = [-1, 1].map((s) => {
    const jet = glow('#32ceff', 0.81, 0.78)
    jet.position.set(s * pipe, jetHeight, tail + 0.205)
    jet.visible = false
    const light = glow('#ff153d', 0.84, 0.304)
    light.position.set(s * 0.697, gt ? 0.59 : 0.555, tail + 0.123)
    group.add(jet, light)
    return jet
  })
  return {
    group,
    wheels,
    paint,
    red,
    cyan,
    exhaust,
    points: { track, axle: rear, pipe, tail: tail + 0.13, jetHeight },
    steerFront(turn: number) {
      for (const p of pivots) p.rotation.y = -turn * 0.29
    },
  }
}
