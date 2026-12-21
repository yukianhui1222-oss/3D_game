import { MathUtils, PerspectiveCamera, Vector3 } from 'three'

export type Film = 'opening' | 'grid'
export const duration = { opening: 6, grid: 7 }
// Lens centre just ahead of each front fascia, indexed by the garage's saved car ID.
export const lenses = {
  1: [0.65, 0.545, -2.38],
  2: [0.69, 0.69, -1.92],
  3: [0.72, 0.5, -2.31],
  4: [0.86, 0.53, -2.32],
  5: [0.67, 0.6, -2.36],
  6: [0.97, 0.22, -2.74],
  7: [0.97, 0.22, -2.74],
  8: [0.97, 0.22, -2.74],
  9: [0.97, 0.22, -2.74],
  10: [0.97, 0.22, -2.74],
  11: [0.97, 0.22, -2.74],
  12: [0.97, 0.22, -2.74],
  13: [0.97, 0.22, -2.74],
  14: [0.97, 0.22, -2.74],
  15: [0.97, 0.22, -2.74],
  16: [0.97, 0.22, -2.74],
} as const
const ease = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b)
const pulse = (t: number, start: number, peak: number, end: number) =>
  ease(t, start, peak) * (1 - ease(t, peak, end))

// All grids have the start at the origin, facing -Z. Sample absolute time so
// slow frames and skipping never leave an accumulated transform on a car.
export function opening(t: number) {
  const run = Math.max(0, t - 3.05)
  return {
    lights: [ease(t, 0.27, 0.41), ease(t, 0.54, 0.68)] as const,
    fade: 1 - ease(t, 0, 0.9) + ease(t, 4.48, 4.83),
    logo: ease(t, 4.59, 4.96) * (1 - ease(t, 5.66, 5.99)),
    travel: 7 * run * run,
    speed: 14 * run,
    rev: 0.36 * pulse(t, 0.1, 0.53, 1.26) + 0.48 * pulse(t, 1.8, 2.32, 2.92)
      + 0.87 * pulse(t, 2.85, 4.12, 4.98),
  }
}

export function grid(t: number) {
  return {
    blend: ease(t, 5.72, 7),
    caption: ease(t, 0.12, 0.52) * (1 - ease(t, 2.33, 2.85)),
    rev: 0.31 * pulse(t, 2.76, 3.31, 4.25) + 0.5 * pulse(t, 4.92, 5.44, 6.86),
  }
}

export function filmCamera(camera: PerspectiveCamera, film: Film, t: number, mode: number) {
  const pos = camera.position
  const aim = new Vector3()
  const portrait = MathUtils.clamp(1.3 / camera.aspect, 1, 3.2)
  let fov = 45
  if (film === 'opening') {
    if (t < 1.26) {
      // Cut 1: tight low front-wing hero sweep framing the pole car & full 20-car pack behind it.
      pos.set(0.88 - 1.05 * t, 0.42 + 0.14 * t, -2.05 - (2.85 + 0.42 * t) * portrait)
      aim.set(0, 0.66, -1.65)
      fov = 34 + 4 * ease(t, 0, 1.26)
    } else if (t < 2.05) {
      // Cut 2: ultra-low front-left tyre & suspension skim tracking back toward the sidepods.
      const u = t - 1.26
      pos.set(-2.45 + u * 0.12, 0.28 + u * 0.34, -2.42 + u * 1.95)
      aim.set(-0.88, 0.45, -1.15)
      fov = 40 + 8 * ease(t, 1.26, 2.05)
    } else if (t < 3.05) {
      // Cut 3: wide sweeping rear-3/4 formation shot revealing the entire 2026 F1 grid behind you.
      const u = t - 2.05
      pos.set(-2.85 + u * 2.15, 1.58 - u * 1.02, 5.4 + u * 1.1)
      aim.set(0, 0.72, 1.6)
      fov = 38 + 8 * ease(t, 2.05, 3.05)
    } else {
      // Cut 4: dramatic trackside low-angle launch flyby with dynamic FOV punch.
      const d = opening(t).travel
      pos.set(2.85 + (portrait - 1) * 2.6, 0.42, -9.8)
      aim.set(0, 0.64, -d)
      fov = 38 + 30 * ease(t, 3.18, 4.18)
    }
  } else if (t < 2.85) {
    // Stay above the centre of the straight, clear of the pit buildings.
    pos.set(-4 + t * 2.3, 33 - t * 5.2, 36 - t * 7.6)
    aim.set(0, 0, -12 - 5 * t)
    fov = 57
  } else if (t < 4.55) {
    const u = (t - 2.85) / 1.7
    if (mode === 0) {
      pos.set(0.86 - 1.72 * u, 0.55 + u * 0.46, -23 + 11 * u)
      aim.set(3.8, 0.75, -19 + 10 * u)
    } else if (mode === 2) {
      pos.set(-0.6 + 1.55 * u, 0.62 + u, 28 - 11 * u)
      aim.set(3.8, 0.94, 22)
    } else {
      pos.set(-3.76, 0.39 + u, -16 + 10 * u)
      aim.set(0, 0.68, 0)
    }
    fov = 55
  } else {
    const u = ease(t, 4.14, 6.54)
    const angle = -2.46 * (1 - u)
    // Stay inside the narrow city streets on tall displays. Widen the lens instead.
    const distance = (5.62 + 1.72 * u) * Math.min(1.42, portrait)
    pos.set(Math.sin(angle) * distance, 0.74 + u * 1.96, Math.cos(angle) * distance)
    aim.set(0, 0.72, -u * 1.64)
    fov = 48 + 9 * u + Math.max(0, portrait - 1.42) * 24
  }
  camera.fov = fov
  camera.lookAt(aim)
  camera.updateProjectionMatrix()
}
