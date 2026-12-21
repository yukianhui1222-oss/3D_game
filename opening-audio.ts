import { MathUtils } from 'three'

const ease = MathUtils.smoothstep
// [throttle opening, peak, return to idle, strength], in fractions of a shot.
const rhythms = [
  [[0.10, 0.21, 0.52, 0.58], [0.43, 0.56, 0.97, 0.87]],
  [[0.19, 0.38, 0.95, 0.81]],
  [[0.08, 0.21, 0.66, 0.83], [0.56, 0.65, 0.96, 0.51]],
  [[0.16, 0.26, 0.53, 0.48], [0.36, 0.49, 0.96, 0.78]],
]

export function openingRev(index: number, u: number) {
  let rev = 0.07, throttle = 0
  let pop = false
  for (const [start, peak, end, strength] of rhythms[index % rhythms.length]) {
    const rise = ease(u, start, peak)
    const decay = 1 - ease(u, peak, end)
    rev += strength * rise * decay * decay
    throttle += strength * ease(u, start, peak - 0.04) * (1 - ease(u, peak - 0.02, peak + 0.09))
    if (strength > 0.7 && u > peak + 0.04 && u < peak + 0.09) pop = true
  }
  return { rev, throttle, pop, distance: 5 }
}

// Share the camera pass times with the moving grid. Zero is the trackside cut.
export const passSpeed = 64, passSpacing = 8.5, passStart = -18, cameraD = 14
export function packSound(seconds: number, count: number) {
  const first = (cameraD - passStart) / passSpeed
  const last = first + (count - 1) * passSpacing / passSpeed
  const build = ease(seconds, -1.65, 0.35)
  const away = ease(seconds, last - 0.14, last + 0.92)
  const approach = ease(seconds, -0.55, first)
  const pulse = Math.sin((seconds - first) * 2 * Math.PI * passSpeed / passSpacing)
  const passing = approach * (1 - ease(seconds, last - 0.08, last + 0.12))
  return {
    rev: 0.07 + 0.82 * build - 0.25 * away + 0.025 * passing * pulse,
    throttle: ease(seconds, -1.75, 0.05) * (1 - 0.77 * away),
    distance: 5 + 14 * ease(seconds, -2.2, -0.75) - 14 * approach +
      passing * (1 - pulse) + 19 * Math.max(0, seconds - last) ** 2,
  }
}
