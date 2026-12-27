import { brakingFactor, gripFactor } from './weather.ts'
import * as T from 'three'
import { clamp, type Circuit } from './race.ts'

// Smooth signed curvature near the apex, taking the outside on entry and exit.
export function planLine(course: Circuit, brakes = 1, tyres = 0, aero = 0) {
  const { length, yaw, point } = course
  const count = Math.ceil(length / 4),
    step = length / count
  const at = (i: number) => ((i % count) + count) % count
  const turns = Array.from({ length: count }, (_, i) => {
    const d = i * step
    return Math.sin(yaw(d + 14) - yaw(d - 14))
  })
  const offsets = turns.map((turn, i) => {
    const bend = turns[at(i - 1)] + 2 * turn + turns[at(i + 1)]
    const approach = turns[at(i + 12)] + turns[at(i - 10)]
    return 6.3 * Math.tanh(1.14 * bend - 2.65 * approach)
  })
  // A circular triangular filter limits lateral jumps in chicanes.
  const path = offsets.map((_, i) => {
    let sum = 0
    for (let j = -9; j <= 9; j++) sum += offsets[at(i + j)] * (10 - Math.abs(j))
    return point(i * step, sum / 100)
  })
  const corners = path.map((p, i) => {
    const a = path[at(i - 4)],
      b = path[at(i + 4)]
    const before = p.clone().sub(a),
      after = b.clone().sub(p)
    const k =
      (2 * Math.abs(before.x * after.z - before.z * after.x)) /
      (before.length() * after.length() * a.distanceTo(b))
    return clamp(Math.sqrt(15 / Math.max(k, 0.001)), 16, 112)
  })
  function targets(wet: number) {
    const speeds = corners.map((v) =>
      v === 112
        ? v
        : Math.min(
            112,
            v * Math.sqrt(gripFactor(wet) * (1 + tyres) * (1 + aero * clamp((v - 25) / 45, 0, 1))),
          ),
    )
    // Work backwards from each apex, including the corner across the start/finish seam.
    for (let i = count * 2 - 1; i >= 0; i--) {
      const j = at(i),
        next = at(i + 1)
      const decel = 23 * brakes * brakingFactor(wet) + 9.81 * course.profile.grade(j * step)
      speeds[j] = Math.min(
        speeds[j],
        Math.sqrt(speeds[next] ** 2 + 2 * decel * path[j].distanceTo(path[next])),
      )
    }
    return speeds
  }
  return { path, speeds: targets(0), wetSpeeds: targets(1), step, at }
}
export function cue(target: number, speed: number) {
  if (speed > target + 1) return 2
  if (target < 110 && speed > target * 0.84) return 1
  return 0
}
export function racingLine(scene: T.Scene) {
  const count = 52,
    geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 12 * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 12 * 4), 4)
  geo.setAttribute('position', positions)
  geo.setAttribute('color', colors)
  const marks = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  marks.frustumCulled = false
  marks.visible = false
  scene.add(marks)
  const palette = [0x29ffac, 0xffcb27, 0xff2549].map((c) => new T.Color(c))
  let current: Circuit | undefined
  let plan: ReturnType<typeof planLine>
  type Kit = { brakes: number; tyres: number; aero: number }
  let lastKit: Kit | undefined
  function show(course: Circuit, d: number, speed: number, wet = 0, kit?: Kit, tyreGrip = 1) {
    if (current !== course || lastKit !== kit) {
      plan = planLine(course, kit?.brakes, kit?.tyres, kit?.aero)
      lastKit = kit
      current = course
    }
    marks.visible = true
    const { step, path, speeds, at } = plan
    const cornerFactor = Math.sqrt(tyreGrip)
    const first = Math.floor(d / step) + 1
    for (let i = 0; i < count; i++) {
      const j = at(first + i),
        p = path[j],
        next = path[at(j + 1)]
      const dx = next.x - p.x,
        dz = next.z - p.z,
        inv = 0.62 / Math.hypot(dx, dz)
      const target = speeds[j] + (plan.wetSpeeds[j] - speeds[j]) * wet
      const color = palette[cue(target < 112 ? Math.min(112,target * cornerFactor) : target, speed)]
      const fade = clamp((count - i) / 18, 0, 1) * clamp(((first + i) * step - d) / 9, 0, 1)
      // Two halves of a chevron, stretched along the slope of the asphalt.
      for (let v = 0; v < 12; v++) {
        const vertex = v % 6
        const side = vertex === 0 || vertex === 4 || vertex === 5 ? (v < 6 ? -1 : 1) : 0
        const u = (side ? 0.48 : 0.82) - (vertex === 2 || vertex === 3 || vertex === 4 ? 0.24 : 0)
        const index = i * 12 + v
        positions.setXYZ(
          index,
          p.x + dx * u - side * dz * inv,
          p.y + (next.y - p.y) * u + 0.072,
          p.z + dz * u + side * dx * inv,
        )
        colors.setXYZW(index, color.r, color.g, color.b, 0.87 * fade)
      }
    }
    positions.needsUpdate = colors.needsUpdate = true
  }
  return {
    show,
    hide() {
      marks.visible = false
    },
  }
}
