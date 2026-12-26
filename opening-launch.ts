import { MathUtils, type PerspectiveCamera } from 'three'
import type { Circuit } from './race.ts'

const { smoothstep: ease, lerp } = MathUtils
// Film time only. Race acceleration and grid positions are independent of the opener.
export const aerialDur = 1.5, burnoutDur = 2, launchDur = 3.5
export const passCamera = 3
const acceleration = 13.5
export const gridD = (i: number) => -5 - i * 8
export const gridLane = (i: number) => i % 2 ? -3.8 : 3.8
const reaction = (i: number) => i * .009 + (i * 7 % 5) * .008

// Short straight, diminishing acceleration. Invert the same path to time the
// sound of each car crossing the trackside camera, including reaction delay.
function travel(seconds: number) {
  const t = Math.max(0, seconds)
  return acceleration * t * t / (1 + .04 * t)
}

export function passTime(i: number) {
  const gap = passCamera - gridD(i)
  return reaction(i) + (.04 * gap + Math.sqrt((.04 * gap) ** 2 + 4 * acceleration * gap)) / (2 * acceleration)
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

// Push towards the rear wheel, hold through clutch release, then cut to the
// timing line. Pan away with the last car so the staggered grid stays in view.
export function launchCamera(camera: PerspectiveCamera, course: Circuit, seconds: number, count: number) {
  const close = ease(seconds, -burnoutDur, -.06)
  const follow = travel(seconds)
  const focus = Math.min(2, count - 1)
  const narrow = 1 - ease(camera.aspect, .55, 1.55)
  if (seconds >= .57) {
    const last = count - 1
    const eye = course.point(passCamera, 8)
    eye.y += 1.02 + 10 * narrow
    const pan = Math.max(0, launchPose(seconds, last).d - passCamera)
    const target = course.point(passCamera + pan - 2 * (1 - ease(seconds, .57, .93)), gridLane(last) * (1 - narrow))
    target.y += .55
    camera.position.copy(eye)
    camera.fov = lerp(65, 40, ease(seconds, passTime(last), launchDur)) + 30 * narrow
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    return
  }

  const cameraD = gridD(focus) + lerp(-5.1, -2.1, close)
  const side = lerp(8.1, 6.6, close)
  const eye = course.point(cameraD, side)
  eye.y += lerp(1.18, .56, close)

  const target = course.point(
    gridD(focus) - lerp(.15, 1.48 - .92 * narrow, close) + follow,
    gridLane(focus) + .6 * close * (1 - narrow),
  )
  target.y += .5

  camera.position.copy(eye)
  camera.fov = lerp(45, 41, close) + 15 * ease(seconds, 0, .5) + 25 * narrow
  camera.lookAt(target)
  camera.updateProjectionMatrix()
}
