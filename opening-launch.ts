import { MathUtils, type PerspectiveCamera } from 'three'
import type { Circuit } from './race.ts'

const { smoothstep: ease, lerp } = MathUtils
// Seconds relative to clutch release. Keep the full opener the same length.
export const aerialDur = 2.2, burnoutDur = 2.5, launchDur = 5.1
export const passCamera = 15
export const gridD = (i: number) => i === 0 ? 0 : -10 - (i - 1) * 7.5
export const gridLane = (i: number) => i === 0 ? 0 : i % 2 ? -3.8 : 3.8
const reaction = (i: number) => i * .009 + (i * 7 % 5) * .008

// Short straight, diminishing acceleration. Invert the same path to time the
// sound of each car crossing the trackside camera, including reaction delay.
function travel(seconds: number) {
  const t = Math.max(0, seconds)
  return 8 * t * t / (1 + .04 * t)
}

export function passTime(i: number) {
  const gap = passCamera - gridD(i)
  return reaction(i) + (.04 * gap + Math.sqrt((.04 * gap) ** 2 + 32 * gap)) / 16
}

// Integral of smoothstep. Absolute angles keep wheelspin independent of frame
// rate, and the fronts stay still until the car actually starts to move.
function ramp(t: number, length: number) {
  const u = MathUtils.clamp(t / length, 0, 1)
  return length * (u ** 3 - .5 * u ** 4) + Math.max(0, t - length)
}

export function launchPose(seconds: number, i: number) {
  const t = seconds - reaction(i)
  const distance = travel(t)
  const spin = ramp(t + burnoutDur, .48) - ramp(t, .85)
  const slip = ease(t, -burnoutDur, -burnoutDur + .48) * (1 - ease(t, 0, .85))
  return {
    d: gridD(i) + distance, lane: gridLane(i),
    rollAngle: distance / .37, extraSpin: (43 + i % 4) * spin,
    pitch: .009 * ease(t, 0, .16) * (1 - ease(t, .16, .72)),
    slip,
  }
}

// Push in on the near row, follow it through clutch bite, then smoothly sweep
// ahead to a low trackside camera and pan with the tail instead of empty asphalt.
export function launchCamera(camera: PerspectiveCamera, course: Circuit, seconds: number, count: number) {
  const close = ease(seconds, -burnoutDur, -.06)
  const follow = travel(seconds)
  const focus = Math.min(2, count - 1)
  const last = passTime(count - 1)
  const narrow = 1 - ease(camera.aspect, .55, 1.55)
  const pan = ease(seconds, last - .27 + .11 * narrow, last + .27 - .11 * narrow)
  const blend = ease(seconds, .68, 1.36)

  const followD = lerp(11, gridD(focus) + 5.6, close) + follow * .68
  const followSide = lerp(7.1, 8.3, close)
  const followY = lerp(1.62, 1.05, close)
  const followTarget = course.point(
    lerp(-3 * (1 - narrow), gridD(focus), close) + follow,
    lerp(0, gridLane(focus), close),
  )
  const followFov = lerp(41, 38, close) + 5 * ease(seconds, 0, .94)

  const angle = lerp(.40, Math.PI - .23, pan) + .18 * (1 - ease(seconds, .94, 1.65))
  const trackD = passCamera
  const trackSide = 6.9
  const trackY = .73 + .32 * pan
  const trackTarget = course.point(passCamera - 10 * Math.cos(angle), trackSide - 10 * Math.sin(angle))
  const trackFov = 48 + 6 * pan

  const eye = course.point(lerp(followD, trackD, blend), lerp(followSide, trackSide, blend))
  eye.y += lerp(followY, trackY, blend)
  const target = followTarget.lerp(trackTarget, blend)
  target.y += .55
  camera.position.copy(eye)
  camera.fov = lerp(followFov, trackFov, blend) + 25 * narrow
  camera.lookAt(target)
  camera.updateProjectionMatrix()
}
