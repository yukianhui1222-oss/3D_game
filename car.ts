import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const paints = ['#ff255f', '#21edff', '#ffae19', '#a565ff', '#e4edff']
export function glow(color: string, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!,
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.26, '#ffffff78')
  grad.addColorStop(1, '#ffffff00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  s.scale.set(w, h, 1)
  return s
}

export function car(color: string, police = false) {
  const group = new T.Group(),
    wheels: T.Group[] = []
  const paint = new T.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.29 })
  const black = new T.MeshStandardMaterial({ color: 0x101023, roughness: 0.65 })
  const glass = new T.MeshStandardMaterial({ color: 0x162245, metalness: 0.6, roughness: 0.18 })
  const silver = new T.MeshStandardMaterial({ color: 0xaeaecd, metalness: 0.4 })
  const alloy = silver.clone()
  alloy.name = 'Forged'
  const red = new T.MeshBasicMaterial({ color: 0xff1c56 })
  const white = new T.MeshBasicMaterial({ color: 0xcaefff })
  const cyan = new T.MeshBasicMaterial({ color: 0x37faff })
  const mats = new Map<T.Material, T.BufferGeometry[]>()
  function add(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, rx = 0, rz = 0) {
    if (!mats.has(m)) mats.set(m, [])
    mats.get(m)!.push(g.rotateX(rx).rotateZ(rz).translate(x, y, z))
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    rx = 0,
  ) {
    add(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z, rx)
  }
  // Sculpted cross sections, nose to tail. Each ring has a chamfered shoulder.
  function shell(m: T.Material, rings: number[][]) {
    const pos: number[] = [],
      idx: number[] = []
    rings.forEach(([z, w, y, top, tw], i) => {
      for (const [x, v] of [
        [-w * 0.94, y],
        [w * 0.94, y],
        [w, y + 0.08],
        [w, top - 0.08],
        [tw, top],
        [-tw, top],
        [-w, top - 0.08],
        [-w, y + 0.08],
      ])
        pos.push(x, v, z)
      for (let j = 0; j < 8; j++) {
        const a = i * 8 + j,
          b = i * 8 + ((j + 1) % 8)
        if (i > 0) idx.push(a - 8, b - 8, a, a, b - 8, b)
        if (j >= 1 && j < 7) {
          if (!i) idx.push(0, j + 1, j)
          if (i === rings.length - 1) idx.push(i * 8, a, b)
        }
      }
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const geo = g.toNonIndexed()
    geo.computeVertexNormals()
    add(geo, m, 0, 0, 0)
  }
  shell(paint, [
    [-2.32, 0.93, 0.2, 0.56, 0.85],
    [-1.85, 1.03, 0.19, 0.75, 0.91],
    [-1.32, 1.04, 0.2, 0.84, 0.93],
    [-0.76, 0.98, 0.2, 0.84, 0.92],
    [0.7, 1, 0.2, 0.85, 0.91],
    [1.43, 1.1, 0.2, 0.93, 0.97],
    [2.18, 1.03, 0.21, 0.87, 0.94],
  ])
  shell(glass, [
    [-1.2, 0.87, 0.77, 0.89, 0.83],
    [-0.32, 0.79, 0.77, 1.32, 0.68],
    [0.63, 0.8, 0.77, 1.33, 0.69],
    [1.65, 0.92, 0.77, 0.93, 0.82],
  ])
  box(paint, 0, 1.322, 0.16, 1.42, 0.06, 1.05, 0.03)
  box(black, 0, 0.26, -2.25, 2, 0.14, 0.28, 0.04)
  box(black, 0, 0.57, 2.19, 1.99, 0.46, 0.06, 0.03)
  box(black, 0, 0.26, 2.15, 2.08, 0.19, 0.21, 0.04)
  box(red, 0, 0.707, 2.233, 1.92, 0.035, 0.022)
  box(silver, 0, 0.496, 2.232, 0.48, 0.14, 0.026)
  box(black, 0, 0.5, 2.25, 0.36, 0.05, 0.02)
  for (const sign of [-1, 1]) {
    const s = sign
    box(black, s * 0.99, 0.25, 0, 0.09, 0.13, 2.54)
    box(cyan, s * 0.996, 0.229, 0, 0.095, 0.027, 2.28)
    box(black, s * 0.865, 1.12, 0.39, 0.06, 0.44, 0.1)
    box(black, s * 0.998, 0.91, -0.68, 0.26, 0.12, 0.18, 0.045)
    box(white, s * 0.65, 0.545, -2.34, 0.54, 0.07, 0.042)
    box(black, s * 0.7, 0.635, 2.23, 0.61, 0.19, 0.05, 0.025)
    for (let i = 0; i < 3; i++) {
      box(red, s * (0.5 + i * 0.19), 0.653, 2.261, 0.135, 0.092, 0.02, 0.01)
      box(white, s * (0.5 + i * 0.19), 0.68, 2.274, 0.106, 0.013, 0.015)
    }
    const light = glow('#ff003c', 1.25, 0.6)
    light.position.set(s * 0.68, 0.67, 2.32)
    group.add(light)
    box(black, s * 0.705, 1, 1.94, 0.06, 0.31, 0.2, 0, -0.28)
    box(paint, s * 1.075, 1.155, 2, 0.05, 0.17, 0.38, 0.02)
    for (let i = 0; i < 2; i++) {
      const x = s * (0.66 + 0.18 * i)
      add(new T.CylinderGeometry(0.083, 0.083, 0.18, 16), silver, x, 0.335, 2.225, Math.PI / 2)
      add(new T.CylinderGeometry(0.065, 0.065, 0.19, 16), black, x, 0.335, 2.23, Math.PI / 2)
    }
    for (const z of [-1.48, 1.45]) {
      const tire = new T.Group()
      tire.position.set(s * 1.01, 0.365, z)
      const disk = (rad: number, t: number, offset: number, mat: T.Material) => {
        const mesh = new T.Mesh(new T.CylinderGeometry(rad, rad, t, 28), mat)
        mesh.rotation.z = Math.PI / 2
        mesh.position.x = s * offset
        tire.add(mesh)
      }
      disk(0.37, 0.24, 0, black)
      disk(0.277, 0.02, 0.124, alloy)
      disk(0.25, 0.022, 0.128, black)
      const spokes = []
      for (let n = 0; n < 5; n++)
        spokes.push(
          new T.BoxGeometry(0.022, 0.463, 0.03).rotateX((n * Math.PI) / 5).translate(s * 0.15, 0, 0),
        )
      tire.add(new T.Mesh(mergeGeometries(spokes), alloy))
      disk(0.071, 0.04, 0.155, paint)
      wheels.push(tire)
      group.add(tire)
    }
    box(black, s * 0.135, 1.357, 0.16, 0.16, 0.009, 1)
    box(black, s * 0.135, 0.818, -1.62, 0.16, 0.014, 0.53, 0, -0.16)
  }
  box(black, 0, 1.137, 2, 2.13, 0.07, 0.32, 0.025)
  for (let i = -2; i <= 2; i++) box(black, i * 0.16, 0.2, 2.19, 0.04, 0.16, 0.25)
  if (police) {
    box(red, -0.32, 1.42, 0.16, 0.58, 0.13, 0.25)
    box(cyan, 0.32, 1.42, 0.16, 0.58, 0.13, 0.25)
  }
  for (const [m, parts] of mats) {
    const geometries = parts.map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute('uv'))
    group.add(new T.Mesh(mergeGeometries(geometries), m))
  }
  group.add(groundShadow())
  const exhaust = [-1, 1].map((s) => {
    const jet = glow('#36dbff', 1.35, 1.25)
    jet.position.set(s * 0.73, 0.32, 2.6)
    group.add(jet)
    jet.visible = false
    return jet
  })
  return { group, paint, wheels, red, cyan, exhaust }
}

export function groundShadow() {
  const mask = document.createElement('canvas')
  mask.width = 128
  mask.height = 256
  const pen = mask.getContext('2d')!
  pen.filter = 'blur(10px)'
  pen.fillRect(21, 22, 86, 212)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.28, 5.34),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(mask),
      opacity: 0.84,
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  return shadow
}
