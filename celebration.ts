import * as T from 'three'
import type { CooldownLap } from './finish.ts'

// Pairs of trackside launchers, triggered by distance so the car passes
// through the ribbons even on a slow finish. One draw call for all pieces.
export function celebration(scene: T.Scene) {
  const perSide = 86
  const marks = [5, 23, 47, 78]
  const pieces = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    marks.length * 2 * perSide,
  )
  pieces.frustumCulled = false
  pieces.visible = false
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(pieces)
  const dummy = new T.Object3D()
  const palette = [0xffdd65, 0xffae33, 0xffffff, 0x35fff6, 0xff3c93, 0xab93ff]
    .map((color) => new T.Color(color))
  const launchers = Array.from({ length: marks.length * 2 }, (_, index) => ({
    side: index % 2 ? 1 : -1,
    mark: marks[Math.floor(index / 2)],
    age: -1,
    origin: new T.Vector3(),
    particles: Array.from({ length: perSide }, () => ({
      vx: 3 + Math.random() * 10,
      vy: 5 + Math.random() * 8,
      vz: Math.random() * 9 - 4.5,
      spin: 4 + Math.random() * 11,
      phase: Math.random() * 6.28,
      length: 0.12 + Math.random() * 0.23,
      color: Math.floor(Math.random() * palette.length),
    })),
  }))
  let winner = false
  function start(lap: CooldownLap, first: boolean) {
    winner = first
    for (const bank of launchers) {
      bank.age = -1
      bank.origin.copy(lap.course.point(bank.mark, bank.side * 10.8))
    }
  }
  function render(lap: CooldownLap, dt: number) {
    const d = lap.distance - 2 * lap.course.length
    let count = 0
    for (const bank of launchers) {
      if (bank.age < 0) {
        if (bank.mark - d > (winner ? 23 : 17) || lap.age > 5) continue
        bank.age = 0
      }
      if (bank.age > 2.7) continue
      // Let the first burst rise while the slow-motion shot is still near the line.
      const t = bank.age += dt * (lap.age < 2.3 ? 0.72 : 1)
      for (const p of bank.particles) {
        const y = 0.45 + p.vy * t - 4.9 * t * t
        if (y <= 0) continue
        const turn = p.spin * t + p.phase
        const spread = 1 - Math.exp(-1.2 * t)
        dummy.position.copy(bank.origin)
        dummy.position.x -= bank.side * p.vx * spread
        dummy.position.y += y
        dummy.position.z += p.vz * t + 0.15 * Math.sin(turn)
        dummy.rotation.set(turn * 0.6, turn, turn * 0.81)
        dummy.scale.set(0.095, p.length, 1).multiplyScalar(Math.min(1, y * 2))
        dummy.updateMatrix()
        pieces.setMatrixAt(count, dummy.matrix)
        pieces.setColorAt(count++, palette[winner ? p.color % 4 : 2 + p.color % 4])
      }
    }
    pieces.visible = count > 0
    pieces.count = count
    if (count && pieces.instanceColor) {
      pieces.instanceMatrix.needsUpdate = true
      pieces.instanceColor.needsUpdate = true
    }
  }
  return { start, render, hide: () => (pieces.visible = false) }
}
