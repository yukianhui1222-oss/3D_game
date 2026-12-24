import * as T from 'three'
import type { TrailPoints } from './garage.ts'

// Fixed pools for both rear tyre wakes and short ballistic spark streaks.
export function carEffects(scene: T.Scene) {
  const smoke = Array.from({ length: 76 }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    size: 0,
    spray: false,
  }))
  const sparks = Array.from({ length: 64 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0 }))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!,
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff9')
  g.addColorStop(0.46, '#fffa')
  g.addColorStop(1, '#fff0')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const clouds = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
    smoke.length,
  )
  const debris = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    sparks.length,
  )
  const flare = new T.Group()
  for (let i = 0; i < 2; i++) {
    const jet = new T.Group()
    for (const inner of [false, true]) {
      const core = new T.Mesh(
        new T.ConeGeometry(inner ? 0.069 : 0.11, inner ? 0.47 : 0.75, 10),
        new T.MeshBasicMaterial({
          color: inner ? 0xffef96 : 0xff5111,
          transparent: true,
          opacity: inner ? 1 : 0.81,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      core.rotation.x = Math.PI / 2
      core.position.z = inner ? 0.23 : 0.37
      jet.add(core)
    }
    flare.add(jet)
  }
  const brakeDiscs = new T.Group()
  const brakeDiscMat = new T.MeshBasicMaterial({
    color: 0xff3b00,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  const discGeo = new T.RingGeometry(0.08, 0.175, 18)
  discGeo.rotateY(Math.PI / 2)
  const wheelWorld = new T.Vector3()
  const wheelLocal = new T.Vector3()
  const brakeOffsets: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(discGeo, brakeDiscMat)
    brakeDiscs.add(m)
  }
  brakeDiscs.visible = false
  scene.add(clouds, debris, flare, brakeDiscs)
  clouds.frustumCulled = debris.frustumCulled = false
  let puff = 0,
    spark = 0,
    wait = 0,
    skidWait = 0,
    brakeHeat = 0
  const dummy = new T.Object3D(),
    tint = new T.Color(),
    axis = new T.Vector3(0, 0, 1),
    dir = new T.Vector3()
  function clear() {
    for (const p of smoke) p.life = 0
    for (const p of sparks) p.life = 0
    clouds.count = debris.count = wait = skidWait = brakeHeat = 0
    flare.visible = false
    brakeDiscs.visible = false
  }
  clear()
  function tick(
    dt: number,
    body: T.Group,
    points: TrailPoints,
    slip: number,
    flash: number,
    wet = 0,
    speed = 0,
    braking = false,
    skidActive = false,
    wheels?: T.Object3D[],
  ) {
    // Thermal brake disc glow under heavy braking at speed (seated cleanly inside each wheel hub)
    if (braking && speed > 16) {
      brakeHeat = Math.min(1, brakeHeat + dt * (1.15 + speed * 0.024))
    } else {
      brakeHeat = Math.max(0, brakeHeat - dt * 0.55)
    }
    brakeDiscs.visible = brakeHeat > 0.08
    if (brakeDiscs.visible) {
      body.updateMatrixWorld(true)
      brakeDiscs.position.copy(body.position)
      brakeDiscs.quaternion.copy(body.quaternion)
      const h = (brakeHeat - 0.08) / 0.92
      brakeDiscMat.color.setRGB(1, 0.16 + h * 0.44, h * 0.06)
      brakeDiscMat.opacity = Math.min(0.88, h * 0.9)
      const frontZ = -Math.abs(points.axle) * 0.92
      const rearZ = Math.abs(points.axle) * 0.92
      const xOff = Math.max(0.52, points.track - 0.16)
      brakeDiscs.children.forEach((m, idx) => {
        const w = wheels?.[idx]
        if (w) {
          w.getWorldPosition(wheelWorld)
          wheelLocal.copy(wheelWorld)
          body.worldToLocal(wheelLocal)
          const inward = Math.sign(wheelLocal.x || (idx % 2 ? 1 : -1)) * 0.14
          m.position.set(wheelLocal.x - inward, wheelLocal.y, wheelLocal.z)
        } else {
          const [sx, sz] = brakeOffsets[idx]
          m.position.set(sx * xOff, 0.35, sz < 0 ? frontZ : rearZ)
        }
      })
    }

    // High-speed titanium floor skid-block sparks
    skidWait -= dt
    if (skidActive && speed > 56 && skidWait <= 0) {
      skidWait = 0.022
      const count = speed > 74 ? 3 : 2
      for (let j = 0; j < count; j++) {
        const k = sparks[spark++ % sparks.length]
        k.p
          .set((Math.random() - 0.5) * 0.65, 0.09, points.tail * 0.48 + (Math.random() - 0.5) * 0.3)
          .applyQuaternion(body.quaternion)
          .add(body.position)
        k.v
          .set(
            (Math.random() - 0.5) * 3.8,
            1.2 + Math.random() * 2.4,
            speed * 0.38 + Math.random() * 8,
          )
          .applyQuaternion(body.quaternion)
        k.life = 0.34 + Math.random() * 0.28
      }
    }
    flare.visible = flash > 0
    if (flare.visible) {
      flare.position.copy(body.position)
      flare.quaternion.copy(body.quaternion)
      flare.children.forEach((jet, i) => {
        jet.position.set((i ? 1 : -1) * points.pipe, points.jetHeight, points.tail)
        jet.scale.z = ((0.55 + Math.random() * 0.8) * flash) / 0.115
      })
    }
    wait -= dt
    const spray = wet > 0.08 && speed > 5
    if ((slip > 2.5 || spray) && wait <= 0) {
      wait = spray ? 0.016 : 0.033
      for (const s of [-1, 1]) {
        const cloud = smoke[puff++ % smoke.length]
        cloud.life = 1
        cloud.spray = spray
        cloud.size = spray
          ? Math.min(1.55, 0.24 + wet * speed * 0.024)
          : Math.min(1.8, 0.65 + slip * 0.06)
        cloud.p
          .set(s * points.track, 0.22, points.axle)
          .applyQuaternion(body.quaternion)
          .add(body.position)
        if (spray)
          cloud.v
            .set(s * (1 + Math.random() * 2), 1.2 + Math.random() * 2.8, 1 + Math.random() * 1.7)
            .applyQuaternion(body.quaternion)
        else cloud.v.set(Math.random() - 0.5, 0.75 + Math.random(), Math.random() - 0.5)
      }
    }
    for (const c of smoke)
      if (c.life > 0) {
        c.life -= dt / (c.spray ? 0.55 : 1.14)
        if (c.spray) c.v.y -= dt * 7
        c.p.addScaledVector(c.v, dt)
      }
    for (const k of sparks)
      if (k.life > 0) {
        k.life -= dt / 0.54
        k.v.y -= 17 * dt
        k.p.addScaledVector(k.v, dt)
      }
  }
  function impact(p: T.Vector3, dx: number, dz: number) {
    const mag = Math.hypot(dx, dz) || 1
    for (let i = 0; i < 28; i++) {
      const k = sparks[spark++ % sparks.length]
      k.p.set(p.x + (1.17 * dx) / mag, p.y + 0.42, p.z + (1.17 * dz) / mag)
      k.v.set(
        (Math.random() - 0.5) * 13 - (4 * dx) / mag,
        Math.random() * 6 + 1,
        (Math.random() - 0.5) * 13 - (4 * dz) / mag,
      )
      k.life = 0.6 + Math.random() * 0.4
    }
  }
  function render(camera: T.Camera) {
    let i = 0
    dummy.quaternion.copy(camera.quaternion)
    for (const c of smoke)
      if (c.life > 0) {
        dummy.position.copy(c.p)
        dummy.scale.setScalar((0.36 + 2.35 * (1 - c.life)) * c.size * Math.min(1, c.life * 3))
        dummy.updateMatrix()
        clouds.setMatrixAt(i, dummy.matrix)
        clouds.setColorAt(
          i++,
          c.spray ? tint.setRGB(0.61, 0.82, 1) : tint.setScalar(0.68 + c.life * 0.2),
        )
      }
    clouds.count = i
    if (i) {
      clouds.instanceMatrix.needsUpdate = true
      clouds.instanceColor!.needsUpdate = true
    }
    i = 0
    for (const k of sparks)
      if (k.life > 0) {
        dummy.position.copy(k.p)
        dummy.quaternion.setFromUnitVectors(axis, dir.copy(k.v).normalize())
        dummy.scale.set(0.037, 0.037, 0.11 + k.life * 0.32)
        dummy.updateMatrix()
        debris.setMatrixAt(i, dummy.matrix)
        debris.setColorAt(i++, tint.setRGB(k.life * 2, k.life * 0.86, k.life * 0.19))
      }
    debris.count = i
    if (i) {
      debris.instanceMatrix.needsUpdate = true
      debris.instanceColor!.needsUpdate = true
    }
  }
  return { clear, impact, tick, render }
}
