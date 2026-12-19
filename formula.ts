import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { glow, groundShadow } from './car.ts'

type Vec = [number, number, number]
type Section = [z: number, centerX: number, halfWidth: number, floor: number, top: number]

// The car faces -Z. Keep rotating wheels and the wing flap separate from
// the static batches so a full grid doesn't require a draw per suspension link.
export function formula(color: string, env: T.Texture) {
  const group = new T.Group()
  group.name = 'NR Formula 01'
  const coat = (color: string, metalness = 0.44, roughness = 0.31) =>
    new T.MeshStandardMaterial({ color, envMap: env, envMapIntensity: 0.85, metalness, roughness })
  const paint = coat('#0c1016', 0.48, 0.22)
  const carbon = coat('#090c11', 0.34, 0.42),
    dark = coat('#05070a', 0.1, 0.62)
  const silver = coat('#d4dce4', 0.72, 0.2),
    teal = coat('#00d2be', 0.34, 0.2),
    ineos = coat('#b81d26', 0.36, 0.24),
    pearl = coat('#f5f8fc', 0.22, 0.26)
  const visor = coat('#0c2142', 0.88, 0.08)
  const red = new T.MeshBasicMaterial({ color: 0xff144a })
  const light = new T.MeshBasicMaterial({ color: 0xf6ffff })
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function add(m: T.Material, g: T.BufferGeometry) {
    const batch = batches.get(m) ?? []
    batch.push((g.index ? g.toNonIndexed() : g).deleteAttribute('uv'))
    batches.set(m, batch)
  }
  function box(m: T.Material, p: Vec, size: Vec, angle = 0, r = 0) {
    const g = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    add(m, g.rotateX(angle).translate(...p))
  }
  function link(m: T.Material, a: Vec, b: Vec, r: number, end = r) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b)
    const axis = q.clone().sub(p)
    const mid = p.lerp(q, 0.5)
    add(
      m,
      new T.CylinderGeometry(end, r, axis.length(), 10)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
        .translate(mid.x, mid.y, mid.z),
    )
  }
  function oval(m: T.Material, p: Vec, scale: Vec) {
    add(m, new T.SphereGeometry(1, 24, 14).scale(...scale).translate(...p))
  }
  // Loft a rounded trapezoidal section along the chassis.
  function shell(m: T.Material, sections: Section[]) {
    const vertices: number[] = [],
      indices: number[] = []
    const profile = [
      [-0.8, 0],
      [-1, 0.18],
      [-1, 0.6],
      [-0.87, 0.85],
      [-0.6, 0.98],
      [0, 1],
      [0.6, 0.98],
      [0.87, 0.85],
      [1, 0.6],
      [1, 0.18],
      [0.8, 0],
    ]
    const n = profile.length
    sections.forEach(([z, x, w, b, t], i) => {
      for (let k = 0; k < n; k++) {
        const [side, height] = profile[k]
        vertices.push(x + side * w, b + (t - b) * height, z)
        const a = i * n + k,
          c = i * n + ((k + 1) % n)
        if (i) indices.push(a - n, a, c, c, c - n, a - n)
      }
    })
    const last = (sections.length - 1) * n
    for (let k = 1; k < n - 1; k++) indices.push(0, k, k + 1, last, last + k + 1, last + k)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(m, g)
  }

  // Loft a smooth cambered, swept-back F1 airfoil wing element from x0 to x1.
  function airfoil(
    m: T.Material,
    side: number,
    x0: number,
    x1: number,
    yBase: number,
    zBase: number,
    chord: number,
    thick: number,
    pitch: number,
    sweep: number,
    lift: number,
  ) {
    const spans = 12
    const ringPts = 10
    const verts: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= spans; i++) {
      const t = i / spans
      const x = side * (x0 + (x1 - x0) * t)
      const c = chord * (1 - 0.18 * t * t)
      const zOff = sweep * t * t
      const yOff = lift * Math.sin(t * Math.PI * 0.78)
      const locPitch = pitch * (1 - 0.35 * t)
      const cp = Math.cos(locPitch),
        sp = Math.sin(locPitch)
      for (let k = 0; k < ringPts; k++) {
        const a = (k / ringPts) * Math.PI * 2
        const u = Math.cos(a) * 0.5
        const v = Math.sin(a) * thick * (u > 0 ? 0.65 : 1) + (1 - Math.abs(u) * 2) * thick * 0.55
        const lz = u * c
        const ly = v
        const rz = lz * cp - ly * sp
        const ry = lz * sp + ly * cp
        verts.push(x, yBase + yOff + ry, zBase + zOff + rz)
      }
    }
    for (let i = 0; i < spans; i++) {
      for (let k = 0; k < ringPts; k++) {
        const a = i * ringPts + k
        const b = i * ringPts + ((k + 1) % ringPts)
        const c = a + ringPts
        const d = b + ringPts
        idx.push(a, b, d, a, d, c)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    add(m, g)
  }
  // Curved, tapered F1 front-wing endplate using a smooth extruded silhouette.
  function endplate(m: T.Material, side: number) {
    const shape = new T.Shape()
    shape.moveTo(-0.24, 0)
    shape.quadraticCurveTo(-0.28, 0.12, -0.14, 0.19)
    shape.quadraticCurveTo(0.06, 0.25, 0.22, 0.22)
    shape.lineTo(0.24, 0.04)
    shape.quadraticCurveTo(0.24, 0, 0.18, 0)
    shape.closePath()
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
    g.center()
    g.rotateY(Math.PI / 2)
    g.rotateZ(-side * 0.12)
    g.translate(side * 1.03, 0.19, -2.51)
    add(m, g)
  }

  // Keel, tapering nose, cockpit tub and engine cover.
  shell(carbon, [
    [-1.53, 0, 0.12, 0.078, 0.22],
    [-0.86, 0, 0.38, 0.066, 0.39],
    [-0.52, 0, 1, 0.065, 0.16],
    [1.23, 0, 1, 0.067, 0.14],
    [1.55, 0, 0.55, 0.075, 0.16],
    [2.32, 0, 0.52, 0.16, 0.3],
  ])
  shell(paint, [
    [-2.78, 0, 0.068, 0.135, 0.178],
    [-2.62, 0, 0.098, 0.125, 0.228],
    [-2.25, 0, 0.135, 0.165, 0.305],
    [-1.82, 0, 0.185, 0.22, 0.405],
    [-1.42, 0, 0.232, 0.24, 0.51],
    [-0.95, 0, 0.295, 0.21, 0.615],
    [-0.54, 0, 0.355, 0.15, 0.66],
    [0.12, 0, 0.375, 0.14, 0.61],
    [0.68, 0, 0.39, 0.15, 0.67],
    [1.52, 0, 0.27, 0.13, 0.56],
    [2.19, 0, 0.17, 0.22, 0.49],
  ])
  // Wide Petronas teal dorsal nose stripe running cleanly down the nosecone.
  shell(teal, [
    [-2.58, 0, 0.046, 0.228, 0.244],
    [-1.98, 0, 0.095, 0.376, 0.394],
    [-1.46, 0, 0.138, 0.506, 0.526],
    [-0.96, 0, 0.175, 0.614, 0.634],
    [-0.56, 0, 0.195, 0.652, 0.674],
  ])
  link(silver, [0, 0.535, -1.32], [0, 0.605, -1.29], 0.006, 0.004)
  // Signature INEOS crimson-red airbox cover from the reference photo.
  shell(ineos, [
    [0.27, 0, 0.19, 0.54, 0.88],
    [0.47, 0, 0.235, 0.49, 0.965],
    [0.82, 0, 0.209, 0.44, 0.94],
    [1.12, 0, 0.172, 0.425, 0.82],
  ])
  shell(carbon, [
    [1.1, 0, 0.172, 0.42, 0.82],
    [1.46, 0, 0.135, 0.41, 0.69],
    [2.06, 0, 0.086, 0.36, 0.53],
  ])
  shell(carbon, [
    [0.57, 0, 0.038, 0.86, 0.99],
    [0.94, 0, 0.024, 0.81, 0.949],
    [1.83, 0, 0.014, 0.55, 0.77],
    [1.89, 0, 0.014, 0.54, 0.56],
  ])
  oval(dark, [0, 0.892, 0.29], [0.117, 0.091, 0.078])
  link(teal, [-0.127, 1.023, 0.454], [0.127, 1.023, 0.454], 0.028)
  link(carbon, [0, 0.928, 0.454], [0, 1.022, 0.454], 0.029)
  oval(dark, [0, 0.623, -0.12], [0.273, 0.069, 0.448])
  oval(silver, [0, 0.759, 0.021], [0.156, 0.176, 0.165])
  oval(teal, [0, 0.804, 0.019], [0.158, 0.086, 0.169])
  oval(visor, [0, 0.787, -0.035], [0.153, 0.063, 0.143])
  // Mercedes-style teal shark-fin trim (no overlapping nose link to avoid z-fighting).
  link(teal, [0, 0.962, 0.48], [0, 0.77, 1.83], 0.011, 0.008)
  box(carbon, [0, 0.696, -0.284], [0.27, 0.12, 0.04], 0.16, 0.018)
  link(carbon, [0, 0.631, -0.541], [0, 0.918, -0.413], 0.026, 0.019)
  const halo = [
    [-0.29, 0.631, 0.25],
    [-0.306, 0.873, 0.081],
    [-0.247, 0.92, -0.281],
    [0, 0.92, -0.42],
    [0.247, 0.92, -0.281],
    [0.306, 0.873, 0.081],
    [0.29, 0.631, 0.25],
  ]
  // Petronas teal halo crown & mirror accents matching the reference photo.
  add(
    teal,
    new T.TubeGeometry(new T.CatmullRomCurve3(halo.map((p) => new T.Vector3(...p))), 42, 0.025, 9),
  )

  for (const s of [-1, 1]) {
    // Cut-back sidepods, radiator inlet, cooling slits and mirrors.
    shell(paint, [
      [-0.48, 0.588 * s, 0.278, 0.33, 0.57],
      [-0.355, 0.605 * s, 0.321, 0.212, 0.625],
      [-0.13, 0.616 * s, 0.346, 0.17, 0.636],
      [0.29, 0.602 * s, 0.321, 0.165, 0.556],
      [0.79, 0.52 * s, 0.25, 0.162, 0.427],
      [1.27, 0.315 * s, 0.141, 0.16, 0.37],
      [1.63, 0.234 * s, 0.075, 0.162, 0.32],
    ])
    box(dark, [s * 0.59, 0.45, -0.49], [0.477, 0.158, 0.045], 0, 0.022)
    box(pearl, [s * 0.598, 0.567, -0.486], [0.54, 0.021, 0.062], 0, 0.009)
    for (let j = 0; j < 6; j++)
      box(
        carbon,
        [s * (0.562 - 0.011 * j), 0.584 - j * 0.016, 0.155 + j * 0.074],
        [0.213, 0.02, 0.042],
        0.28,
      )
    box(teal, [s * 0.973, 0.135, 0.25], [0.035, 0.084, 1.85], 0, 0.012)
    // Flowing Petronas-teal sidepod accent spear.
    link(teal, [s * 0.62, 0.555, -0.44], [s * 0.58, 0.38, 1.12], 0.016, 0.01)
    // Sleeker low-mounted aerodynamic side mirrors with carbon stay.
    link(carbon, [s * 0.33, 0.57, -0.37], [s * 0.61, 0.665, -0.405], 0.014, 0.011)
    link(carbon, [s * 0.55, 0.565, -0.43], [s * 0.61, 0.655, -0.41], 0.01, 0.008)
    box(teal, [s * 0.645, 0.668, -0.415], [0.165, 0.056, 0.095], 0, 0.02)
    box(carbon, [s * 0.645, 0.688, -0.42], [0.17, 0.016, 0.088], 0, 0.006)
    box(silver, [s * 0.645, 0.668, -0.366], [0.14, 0.038, 0.009])
    // Nosecone-to-wing mounting pylons.
    box(carbon, [s * 0.068, 0.15, -2.56], [0.018, 0.095, 0.18], -0.1, 0.005)
    // Sculpted, swept, cambered 4-element F1 front wing (black carbon + Petronas teal edge + INEOS red tip).
    airfoil(carbon, s, 0, 1.03, 0.105, -2.66, 0.19, 0.018, -0.08, 0.17, 0.028)
    airfoil(carbon, s, 0.06, 1.02, 0.138, -2.54, 0.165, 0.016, -0.16, 0.185, 0.036)
    airfoil(carbon, s, 0.08, 1.02, 0.175, -2.42, 0.145, 0.014, -0.24, 0.195, 0.044)
    airfoil(teal, s, 0.11, 1.01, 0.212, -2.32, 0.095, 0.011, -0.31, 0.2, 0.05)
    // Curved, canted F1 front-wing endplate (black outer + red top lip).
    endplate(carbon, s)
    box(ineos, [s * 1.032, 0.268, -2.47], [0.02, 0.018, 0.22], -0.15, 0.004)
    box(carbon, [s * 1.035, 0.095, -2.51], [0.052, 0.014, 0.44], -0.05, 0.005)
    box(carbon, [s * 0.525, 0.807, 2.168], [0.044, 0.407, 0.455], -0.16, 0.018)
    box(paint, [s * 0.55, 0.894, 2.154], [0.012, 0.177, 0.418], -0.16)
    box(red, [s * 0.529, 0.803, 2.398], [0.032, 0.212, 0.014], -0.16)
    link(carbon, [s * 0.137, 0.396, 2.12], [s * 0.15, 0.842, 2.035], 0.033)
    for (const z of [-1.665, 1.655]) {
      for (const level of [0.229, 0.461]) {
        for (const direction of [-1, 1]) {
          link(
            carbon,
            [s * 0.169, level, z + direction * 0.38],
            [s * 0.82, level - 0.022, z],
            0.022,
            0.016,
          )
        }
      }
      link(carbon, [s * 0.226, 0.505, z + 0.13], [s * 0.79, 0.255, z], 0.016, 0.013)
      link(carbon, [s * 0.145, 0.361, z], [s * 0.82, 0.361, z], 0.026)
    }
  }
  box(carbon, [0, 0.829, 2.094], [1.035, 0.061, 0.31], -0.23, 0.02)
  const flap = new T.Group()
  flap.name = 'DRS'
  flap.position.set(0, 1.002, 2.316)
  flap.rotation.x = -0.54
  const foil = new T.Mesh(new RoundedBoxGeometry(1.02, 0.043, 0.222, 1, 0.014), carbon)
  foil.position.z = -0.11
  const trim = new T.Mesh(new T.BoxGeometry(1.02, 0.045, 0.021), teal)
  flap.add(foil, trim)
  group.add(flap)
  // A printed wing wordmark and two-sided number panels. The small canvas
  // maps travel with the car and do not require external fonts or textures.
  function print(text: string, width: number, height: number, ink: string, background: string) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.font = 'italic 1000 108px Arial, sans-serif'
    ctx.fillText(text, 256, 103, 475)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    return new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture }))
  }
  const name = print('PETRONAS', 0.94, 0.178, '#ffffff', '#090c11')
  name.rotation.x = -Math.PI / 2
  name.position.set(0, 0.022, -0.112)
  flap.add(name)
  const number = print('63', 0.384, 0.151, '#00e5cf', '#090c11')
  const sideSponsor = print('PETRONAS', 0.86, 0.15, '#ffffff', '#00b8a8')
  const airboxSponsor = print('INEOS', 0.56, 0.16, '#ffffff', '#b81d26')
  const noseNum = print('63', 0.24, 0.18, '#ffffff', '#00d2be')
  noseNum.rotation.x = -Math.PI / 2 + 0.22
  noseNum.position.set(0, 0.445, -1.68)
  group.add(noseNum)
  const iwcPanel = print('IWC', 0.24, 0.11, '#ffffff', '#090c11')
  for (const s of [-1, 1]) {
    const badge = number.clone()
    badge.rotation.set(-0.16, (s * Math.PI) / 2, 0)
    badge.position.set(0.558 * s, 0.895, 2.154)
    group.add(badge)
    const pod = sideSponsor.clone()
    pod.rotation.set(0, (s * Math.PI) / 2, 0)
    pod.position.set(0.955 * s, 0.39, 0.24)
    group.add(pod)
    const boxLogo = airboxSponsor.clone()
    boxLogo.rotation.set(0, (s * Math.PI) / 2, 0)
    boxLogo.position.set(0.23 * s, 0.77, 0.62)
    group.add(boxLogo)
    const endLogo = iwcPanel.clone()
    endLogo.rotation.set(0, (s * Math.PI) / 2, 0)
    endLogo.position.set(1.055 * s, 0.19, -2.5)
    group.add(endLogo)
    for (let j = 0; j < 3; j++) {
      const x = s * (0.422 + j * 0.086)
      link(
        j === 0 ? teal : carbon,
        [x, 0.587 + j * 0.014, -0.32],
        [x + s * 0.17, 0.644 - j * 0.004, -0.06],
        0.023,
      )
    }
  }
  box(carbon, [0, 0.545, 2.172], [1.015, 0.043, 0.201], -0.236)
  link(silver, [0, 0.497, 1.968], [0, 0.552, 2.345], 0.09, 0.08)
  link(dark, [0, 0.552, 2.333], [0, 0.553, 2.351], 0.065)
  for (let j = -3; j <= 3; j++) box(carbon, [j * 0.16, 0.161, 2.075], [0.022, 0.182, 0.568], -0.079)
  box(red, [0, 0.408, 2.332], [0.11, 0.161, 0.028])
  for (const [m, geometries] of batches) group.add(new T.Mesh(mergeGeometries(geometries), m))

  // A rounded tyre shoulder, deep rim and a centre lock on each exposed wheel.
  const rubber = coat('#16171d', 0.04, 0.79),
    rim = coat('#384357', 0.78, 0.23)
  rim.name = 'Forged'
  const pivots: T.Group[] = [],
    wheels: T.Group[] = []
  for (const front of [true, false]) {
    const w = front ? 0.151 : 0.189
    const profile = [
      [0.213, -w],
      [0.314, -w],
      [0.346, -w + 0.014],
      [0.366, -w + 0.041],
      [0.37, -w + 0.059],
      [0.37, w - 0.059],
      [0.366, w - 0.041],
      [0.346, w - 0.014],
      [0.314, w],
      [0.213, w],
      [0.213, -w],
    ]
    const tire = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      44,
    ).rotateZ(-Math.PI / 2)
    const ring = new T.TorusGeometry(0.307, 0.007, 6, 48).rotateY(Math.PI / 2)
    const hub = new T.CylinderGeometry(0.217, 0.217, 0.045, 42).rotateZ(Math.PI / 2)
    const nut = new T.CylinderGeometry(0.046, 0.046, 0.036, 8).rotateZ(Math.PI / 2)
    const spokes = mergeGeometries(
      Array.from({ length: 10 }, (_, i) =>
        new T.BoxGeometry(0.021, 0.156, 0.022).translate(0, 0.126, 0).rotateX((i * Math.PI) / 5),
      ),
    )
    for (const s of [-1, 1]) {
      const axle = new T.Group(),
        wheel = new T.Group()
      axle.position.set(s * (front ? 0.886 : 0.86), 0.37, front ? -1.665 : 1.655)
      axle.add(wheel)
      group.add(axle)
      wheels.push(wheel)
      if (front) pivots.push(axle)
      const part = (g: T.BufferGeometry, m: T.Material, x: number, y = 0) => {
        const mesh = new T.Mesh(g, m)
        mesh.position.set(x * s, y, 0)
        wheel.add(mesh)
      }
      part(tire, rubber, 0)
      // White Pirelli-style sidewall ring & matte black F1 aero wheel cover from the photo.
      part(ring, pearl, w + 0.002)
      part(ring, pearl, -w - 0.002)
      part(hub, dark, w - 0.012)
      part(nut, teal, w + 0.012)
      part(new T.BoxGeometry(0.009, 0.023, 0.125), pearl, w + 0.002, 0.266)
      part(hub, carbon, -w + 0.042)
      part(spokes, dark, -w + 0.018)
    }
  }
  const jet = glow('#6ecfff', 0.73, 0.6)
  jet.position.set(0, 0.553, 2.4)
  jet.visible = false
  group.add(groundShadow(), jet)
  return {
    group,
    paint,
    wheels,
    red,
    exhaust: [jet],
    points: { track: 0.86, axle: 1.655, pipe: 0, tail: 2.36, jetHeight: 0.553 },
    steerFront(turn: number) {
      for (const pivot of pivots) pivot.rotation.y = -turn * 0.29
    },
    wing(open: boolean, dt = 1) {
      flap.rotation.x += ((open ? -0.055 : -0.54) - flap.rotation.x) * (1 - Math.exp(-22 * dt))
    },
  }
}
