import * as T from 'three'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import type { Spec } from './garage.ts'
import type { Look } from './career.ts'

export const palette = ['', '#41fff2', '#ff347e', '#ffbf43', '#9364ff', '#f6f7ff']
export const swatches = ['Factory', 'Ice', 'Rose', 'Gold', 'Ultra', 'Pearl']
export const decals = ['Bare', 'Rush', 'Circuit', 'Pulse']
// Coordinates measured in each car's local space, before it is placed on the track.
const mounts = {
  // wing height, wing centre Z, span, rear plate Y/Z, side panel Y
  1: [1.18, 2.04, 2.13, 0.5, 2.27, 0.55],
  2: [1.36, 2.06, 1.72, 0.54, 2.29, 0.52],
  3: [1.08, 2.13, 1.98, 0.46, 2.35, 0.584],
  4: [1.22, 2.1, 2.18, 0.3, 2.37, 0.56],
  5: [1.12, 2.12, 1.98, 0.55, 2.32, 0.55],
  6: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  7: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  8: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  9: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  10: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  11: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  12: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  13: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  14: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  15: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
  16: [1.07, 2.18, 1.04, 0.32, 2.36, 0.48],
}
function texture(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { map, pen: canvas.getContext('2d')! }
}
export function styling(id: Spec['id'], group: T.Group, paint: T.Material) {
  const [y, z, span, py, pz, sy] = mounts[id]
  const rims = new Map<T.MeshStandardMaterial, T.Color>()
  const body: T.Mesh[] = []
  group.updateMatrixWorld(true)
  group.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    if (obj.material.name === 'Forged') rims.set(obj.material, obj.material.color.clone())
    if (obj.material === paint) body.push(obj)
  })
  const plate = texture(512, 128)
  const board = new T.Mesh(
    new T.BoxGeometry(0.5, 0.132, 0.016),
    new T.MeshBasicMaterial({ map: plate.map }),
  )
  board.position.set(0, py, pz)
  if (id === 2) board.scale.y = 1.13
  const light = texture(128, 256)
  const c = light.pen
  c.scale(1, 2)
  const grad = c.createRadialGradient(64, 64, 22, 64, 64, 64)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(1, '#ffffff00')
  c.fillStyle = grad
  c.fillRect(0, 0, 128, 128)
  const pool = new T.Mesh(
    new T.PlaneGeometry(3.75, 5.9),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: light.map,
      blending: T.AdditiveBlending,
      opacity: 0.9,
    }),
  )
  pool.position.y = 0.055
  pool.rotation.x = -Math.PI / 2
  pool.renderOrder = 1
  const blade = new T.Mesh(
    new T.BoxGeometry(span, 0.045, 0.19),
    new T.MeshStandardMaterial({ color: 0x1c1b32 }),
  )
  blade.position.set(0, y, z + 0.065)
  const edge = new T.Mesh(new T.BoxGeometry(span, 0.025, 0.03), new T.MeshBasicMaterial())
  edge.position.set(0, 0.017, 0.096)
  blade.add(edge)
  for (const s of [-1, 1]) {
    const post = new T.Mesh(new T.BoxGeometry(0.043, 0.42, 0.09), blade.material)
    post.position.set(s * 0.56, -0.21, -0.032)
    post.visible = id === 3 || id === 5
    const fin = new T.Mesh(new T.BoxGeometry(0.038, 0.16, 0.27), paint)
    fin.position.x = s * span * 0.5
    blade.add(post, fin)
    fin.name = 'endplate'
  }
  group.add(pool, board, blade)

  // Clip the vinyl to the actual painted surfaces, including curved GT3 doors.
  const sticker = texture(512, 128)
  const vinyl = new T.Group()
  const ink = new T.MeshBasicMaterial({
    map: sticker.map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  })
  let initialized = false
  function project() {
    // The wedge bodies have a diagonal intake through the back of each door.
    const intake = id === 3 || id === 4
    group.updateMatrixWorld(true)
    const inverse = group.matrixWorld.clone().invert()
    for (const s of [-1, 1]) {
      for (const mesh of body) {
        const copy = new T.Mesh(mesh.geometry, mesh.material)
        copy.matrixWorld.multiplyMatrices(inverse, mesh.matrixWorld)
        const piece = new DecalGeometry(
          copy,
          new T.Vector3(s, sy, intake ? -0.48 : 0),
          new T.Euler(0, (s * Math.PI) / 2, 0),
          intake ? new T.Vector3(0.84, 0.183, 0.39) : new T.Vector3(1.48, 0.35, 0.39),
        )
        // Painted hubs and winglets can be entirely outside the door projector.
        if (piece.getAttribute('position').count) vinyl.add(new T.Mesh(piece, ink))
        else piece.dispose()
      }
    }
    initialized = true
  }
  group.add(vinyl)
  return (look: Look, stage: number) => {
    const accent = palette[look.glow] || '#49ffec'
    rims.forEach((base, mat) => (look.rim ? mat.color.set(palette[look.rim]) : mat.color.copy(base)))
    blade.visible = stage > 0
    blade.rotation.x = -stage * 0.065
    blade.scale.z = 0.75 + stage * 0.24
    blade.children.forEach((o) => {
      if (o.name === 'endplate') o.visible = stage >= 2
    })
    edge.material.color.set(accent)
    pool.visible = !!look.glow
    pool.material.color.set(accent)
    board.visible = !!look.plate
    if (board.visible) {
      const p = plate.pen
      p.fillStyle = '#111128'
      p.fillRect(0, 0, 512, 128)
      p.strokeStyle = accent
      p.lineWidth = 9
      p.strokeRect(5, 5, 502, 118)
      p.fillStyle = '#fff'
      p.font = '900 100px Arial'
      p.textAlign = 'center'
      p.fillText(look.plate, 256, 100, 470)
      plate.map.needsUpdate = true
    }
    vinyl.visible = !!look.decal
    if (!look.decal) return
    if (!initialized) project()
    const p = sticker.pen
    p.clearRect(0, 0, 512, 128)
    p.save()
    p.transform(1, 0, -0.32, 1, 46, 0)
    p.fillStyle = '#0b0922'
    p.fillRect(0, 8, 450, 112)
    p.fillStyle = accent
    if (look.decal === 1) {
      for (let i = 0; i < 3; i++) p.fillRect(14 + i * 38, 18, 24, 92)
      p.fillStyle = 'white'
      p.font = 'italic 900 96px Arial'
      p.fillText('RUSH', 146, 100, 279)
    } else if (look.decal === 2) {
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 3; j++) if ((i + j) % 2) p.fillRect(12 + i * 33, 14 + j * 33, 33, 33)
      p.fillStyle = 'white'
      p.font = '900 110px Arial'
      p.fillText('0' + id, 292, 105)
    } else {
      p.lineWidth = 13
      p.strokeStyle = accent
      p.beginPath()
      ;[12, 68, 128, 68, 167, 33, 201, 100, 251, 20, 295, 68, 436, 68].forEach((x, i, a) => {
        if (i % 2) p.lineTo(a[i - 1], x)
      })
      p.stroke()
    }
    p.restore()
    sticker.map.needsUpdate = true
  }
}
