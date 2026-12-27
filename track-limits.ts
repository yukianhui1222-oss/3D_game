import type { Object3D } from 'three'
import type { Circuit } from './race.ts'

type Position = { x: number; z: number }
type Car = { group: Object3D; wheels: Object3D[] }

// Match the outside edge of world.ts's painted ribbon, including its straight
// segments between samples. The kerb beyond the paint is not part of the track.
function whiteLine(course: Circuit, side: number) {
  const { samples, count } = course
  const width = course.id === 'bay' ? 10.82 : 9.42
  const points = samples.map((p, i) => {
    const a = samples[(i + 1) % count], b = samples[(i + count - 1) % count]
    const dx = a.x - b.x, dz = a.z - b.z
    const scale = side * width / Math.hypot(dx, dz)
    return { x: p.x - dz * scale, z: p.z + dx * scale }
  })
  return points.map(({ x, z }, i) => {
    const next = points[(i + 1) % count]
    const dx = next.x - x, dz = next.z - z
    const length = Math.hypot(dx, dz)
    return { x, z, length, tx: dx / length, tz: dz / length }
  })
}

function wheelRig(car: Car) {
  return car.wheels.map((wheel, i) => {
    // Both the GLB and fallback rigs put the steering pivot directly under the car.
    let pivot = wheel
    while (pivot.parent && pivot.parent !== car.group) pivot = pivot.parent
    const halfWidth = wheel.userData.tyreHalfWidth || (i < 2 ? 0.151 : 0.189)
    return { pivot, halfWidth }
  })
}

export class TrackLimits {
  private course?: Circuit
  private lines: ReturnType<typeof whiteLine>[] = []
  private car?: Car
  private tyres: ReturnType<typeof wheelRig> = []
  private outside = false

  get offTrack() { return this.outside }

  reset() {
    this.outside = false
  }

  crossed(course: Circuit, road: { d: number; offset: number }, pos: Position, heading: number, car: Car) {
    const wasOutside = this.outside
    this.outside = false
    if (Math.abs(road.offset) < 7 || car.wheels.length !== 4) return false
    if (this.course !== course) {
      this.course = course
      this.lines = [whiteLine(course, -1), whiteLine(course, 1)]
    }
    if (this.car !== car) {
      this.car = car
      this.tyres = wheelRig(car)
    }
    const side = Math.sign(road.offset)
    const line = this.lines[side > 0 ? 1 : 0]
    // Search only this stretch of track, including across the start line and on bridges.
    const index = Math.floor(road.d * course.count / course.length)
    const reach = Math.ceil(12 * course.count / course.length)
    const c = Math.cos(heading), s = Math.sin(heading)
    for (const { pivot, halfWidth } of this.tyres) {
      const { x, z } = pivot.position
      const wx = pos.x + c * x - s * z, wz = pos.z + s * x + c * z
      let nearest = Infinity, clearance = 0
      const yaw = heading - pivot.rotation.y
      const cos = Math.cos(yaw), sin = Math.sin(yaw)
      for (let i = index - reach; i <= index + reach; i++) {
        const edge = line[(i + course.count) % course.count]
        const dx = wx - edge.x, dz = wz - edge.z
        const along = Math.max(0, Math.min(edge.length, dx * edge.tx + dz * edge.tz))
        const distanceSq = (dx - along * edge.tx) ** 2 + (dz - along * edge.tz) ** 2
        if (distanceSq >= nearest) continue
        nearest = distanceSq
        // Project the tread width and a 12 cm contact length onto the local line normal.
        const lateral = Math.abs(sin * edge.tx - cos * edge.tz)
        const longitudinal = Math.abs(cos * edge.tx + sin * edge.tz)
        clearance = side * (dz * edge.tx - dx * edge.tz) - halfWidth * lateral - 0.06 * longitudinal
      }
      if (clearance <= 1e-5) return false // Touching the white paint is legal.
    }
    this.outside = true
    return !wasOutside
  }
}
