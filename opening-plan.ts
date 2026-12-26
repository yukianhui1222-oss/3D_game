import { MathUtils, Vector3, type Group, type PerspectiveCamera } from 'three'
import { aerialDur, burnoutDur, launchDur } from './opening-launch.ts'

export const beatSeconds = .5
export const titleHold = 2
export const localDay = (date: Date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()

// Shuffle only the camera subjects. Grid slots, driver tags and launch order stay intact.
export function openingPlan(count: number, quick: boolean, previous = -1, random = Math.random) {
  const pool = Array.from({ length: count }, (_, i) => i)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = pool[i]
    pool[i] = pool[j]
    pool[j] = swap
  }
  if (count > 1 && pool[0] === previous) pool.reverse()
  const shots: number[][] = []
  if (!quick && count) {
    shots.push(pool.slice(0, 1))
    for (let i = 1; i < count; i += 2) shots.push(pool.slice(i, i + 2))
  }
  const showcaseEnd = shots.length ? (shots.length + 1) * 2 * beatSeconds : 0
  // Replays enter the same wheelspin and smoke simulation just before clutch release.
  const release = quick ? .3 : showcaseEnd + aerialDur + burnoutDur
  const hold = quick ? 1.2 : titleHold
  return { shots, showcaseEnd, release, hold, duration: release + launchDur + hold }
}

export function openingShot(t: number) {
  const bar = Math.floor(t / (beatSeconds * 2))
  const index = Math.max(0, bar - 1)
  const length = (index ? 2 : 4) * beatSeconds
  const elapsed = t - (index ? index + 1 : 0) * beatSeconds * 2
  return { index, elapsed, remaining: length - elapsed, u: elapsed / length }
}

// Camera positions are relative to the car, regardless of the grid's world heading.
export function detailCamera(camera: PerspectiveCamera, car: Group, shot: number, side: number, u: number) {
  const local = (x: number, y: number, z: number) =>
    new Vector3(side * x, y, z).applyQuaternion(car.quaternion).add(car.position)
  const [x, y, z, focusX, focusY, focusZ, fov] = [
    [4.3 - 1.3*u, 2.25 - 1.3*u, -4.9 + .65*u, 0, .55, -.25, 39],
    [.8 + u, .55 + .3*u, -5, 0, .35, -1.7, 39],
    [3.05 - .5*u, .66, -2.8 + u, .7, .46, -1.48, 42],
    [1.65 + .5*u, 2.65 - .4*u, -1.3, 0, .65, -.16, 39],
    [1.5 + u, 1.22 + .4*u, 4.44, 0, .65, 1.82, 44],
    [4.25, 1.15 + .64*u, -4.4 + u, 0, .57, -.27, 42],
  ][shot % 6]
  camera.position.copy(local(x, y, z))
  camera.fov = fov + (1 - MathUtils.smoothstep(camera.aspect, .5, 1.6)) * 24
  camera.lookAt(local(focusX, focusY, focusZ))
  camera.updateProjectionMatrix()
}
