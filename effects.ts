import * as T from 'three'
import { audioOutput } from './audio-bus.ts'
import type { TrailPoints } from './garage.ts'
import { glow } from './car.ts'
import { route } from './challenges.ts'

export function makeGates(scene: T.Scene) {
  const arch = new T.Group()
  const frame = new T.MeshBasicMaterial({ color: 0x18132d })
  const core = new T.MeshBasicMaterial({ color: 0x67fff8 })
  const accent = new T.MeshBasicMaterial({ color: 0xffb33e })
  function bar(mat: T.Material, x: number, y: number, w: number, h: number, d: number, z = 0) {
    const piece = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    piece.position.set(x, y, z)
    arch.add(piece)
    return piece
  }
  for (const s of [-1, 1]) {
    bar(frame, s * 6.6, 3.3, 0.55, 6.6, 0.6)
    bar(core, s * 6.35, 3.3, 0.18, 6.6, 0.7)
    for (let i = 0; i < 3; i++)
      bar(accent, s * 6.62, 1 + i * 0.7, 0.59, 0.3, 0.65).rotation.z = -s * 0.38
    const bulb = glow('#20fffc', 4, 5)
    bulb.position.set(s * 6.3, 5, 0)
    arch.add(bulb)
  }
  bar(frame, 0, 6.5, 13.75, 0.9, 0.66)
  bar(core, 0, 6.95, 13.75, 0.14, 0.7)
  bar(core, 0, 0.047, 13, 0.025, 0.26)
  const sign = document.createElement('canvas')
  sign.width = 1024
  sign.height = 128
  const c = sign.getContext('2d')!
  const tex = new T.CanvasTexture(sign)
  tex.colorSpace = T.SRGBColorSpace
  const face = new T.MeshBasicMaterial({ map: tex })
  for (const s of [-1, 1]) bar(face, 0, 6.5, 7, 0.87, 0.018, 0.35 * s).rotation.y = s < 0 ? Math.PI : 0
  const gates = route.map((g) => {
    const gate = arch.clone()
    gate.position.set(g.x, 0, g.z)
    gate.rotation.y = Math.atan2(g.dx, g.dz)
    gate.visible = false
    scene.add(gate)
    return gate
  })
  return (active: number) => {
    gates.forEach((gate, i) => (gate.visible = active === -1 || i === active))
    c.fillStyle = '#17112f'
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = active === -1 ? '#ffcd55' : '#76fff6'
    c.font = 'italic 900 99px Arial'
    c.textAlign = 'center'
    c.fillText(active === -1 ? '// SPEED TRAP //' : '// GATE 0' + (active + 1) + ' //', 512, 100)
    tex.needsUpdate = true
  }
}

// A fixed-size pool leaves two ribbons behind the actual rear wheels, plus a short nitro wake.
export function makeTrails(scene: T.Scene) {
  const capacity = 160
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    capacity,
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  const dummy = new T.Object3D(),
    color = new T.Color()
  const segments = Array.from({ length: capacity }, () => ({
    x: 0,
    z: 0,
    y: 0,
    angle: 0,
    pitch: 0,
    length: 0,
    life: 0,
    jet: false,
  }))
  let cursor = 0
  function emit(
    x: number,
    z: number,
    a: number,
    nx: number,
    nz: number,
    na: number,
    jet: boolean,
    points: TrailPoints,
    surface: (x: number, z: number) => number,
  ) {
    const offset = jet ? points.pipe : points.track,
      back = jet ? points.tail : points.axle
    for (const s of [-1, 1]) {
      const ax = x - back * Math.sin(a) + s * offset * Math.cos(a),
        az = z + back * Math.cos(a) + s * offset * Math.sin(a)
      const bx = nx - back * Math.sin(na) + s * offset * Math.cos(na),
        bz = nz + back * Math.cos(na) + s * offset * Math.sin(na)
      const part = segments[cursor++ % capacity]
      part.x = (ax + bx) / 2
      part.z = (az + bz) / 2
      const ay = surface(ax, az),
        by = surface(bx, bz)
      part.y = (ay + by) * 0.5 + (jet ? points.jetHeight : 0.055)
      part.pitch = Math.atan2(ay - by, Math.hypot(bx - ax, bz - az))
      part.angle = Math.atan2(bx - ax, bz - az)
      part.length = Math.hypot(bx - ax, bz - az, by - ay) + 0.04
      part.life = 1
      part.jet = jet
    }
  }
  function render(dt: number) {
    let i = 0
    for (const p of segments) {
      p.life -= dt / (p.jet ? 0.16 : 1.5)
      if (p.life <= 0) continue
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.pitch, p.angle, 0, 'YXZ')
      dummy.scale.set((p.jet ? 0.21 : 0.23) * p.life, p.jet ? 0.09 * p.life : 0.007, p.length)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i++, color.setHex(p.jet ? 0x44ffff : 0x090721))
    }
    mesh.count = i
    if (i) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
  return {
    emit,
    render,
    clear() {
      for (const p of segments) p.life = 0
      mesh.count = 0
    },
  }
}

export function chime(audio: AudioContext, notes: number[]) {
  const now = audio.currentTime
  notes.forEach((hz, i) => {
    const tone = audio.createOscillator(),
      volume = audio.createGain()
    const t = now + i * 0.075
    tone.frequency.value = hz
    volume.gain.setValueAtTime(0.001, t)
    volume.gain.exponentialRampToValueAtTime(0.066, t + 0.008)
    volume.gain.exponentialRampToValueAtTime(0.001, t + 0.21)
    tone.connect(volume).connect(audioOutput(audio))
    tone.start(t)
    tone.stop(t + 0.22)
  })
}
