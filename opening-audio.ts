import { MathUtils } from 'three'
import { aerialDur, burnoutDur, passTime } from './opening-launch.ts'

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

// Same clock as the car poses. Carry the revs through the camera cut.
export function packSound(seconds: number, count: number) {
  const aerial = ease(seconds, -burnoutDur - aerialDur, -burnoutDur)
  const burn = ease(seconds, -burnoutDur, -burnoutDur + .48)
  const bite = ease(seconds, -.08, .21)
  const load = ease(seconds, .21, 1.65)
  const last = passTime(count - 1)
  const away = ease(seconds, last - .04, last + .9)
  const hold = burn * (1 - ease(seconds, -.55, 0))
  const flutter = hold * (.047 * Math.sin(seconds * 8) + .015 * Math.sin(seconds * 19))
  const shift = (at: number) => ease(seconds, at, at + .08) * (1 - ease(seconds, at + .08, at + .38))
  const shifts = shift(1.64) + shift(2.64)
  let pass = 0
  for (let i = 0; i < count; i++) {
    const offset = seconds - passTime(i)
    pass += (i % 2 ? .48 : 1) * Math.exp(-55 * offset * offset)
  }
  return {
    rev: .07 + .17 * aerial + .56 * burn + flutter - .23 * bite + .35 * load -
      .1 * shifts + .025 * pass - .33 * away,
    throttle: (.25 * aerial + .66 * burn + flutter + .08 * bite - .21 * shifts) * (1 - .8 * away),
    distance: 5 + 8 * aerial - 6 * burn - 1.1 * load - 1.8 * pass + 25 * Math.max(0, seconds - last) ** 2,
  }
}
