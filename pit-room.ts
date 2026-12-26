import * as T from 'three'
import type { PitRun } from './pit.ts'

type Fixture = (station: number, depth: number, y: number, w: number, h: number,
  length: number, color: number, material?: T.Material) => void

export function circuitDisplay(c: CanvasRenderingContext2D, samples: T.Vector3[], name: string) {
  c.fillStyle = '#07111d'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#233445'
  for (let x = 0; x < 512; x += 24) c.fillRect(x, 0, 1, 256)
  for (let y = 0; y < 256; y += 24) c.fillRect(0, y, 512, 1)
  c.fillStyle = '#f2f8ff'
  c.font = 'bold 22px Arial'
  c.fillText(name.toUpperCase(), 15, 29, 480)
  const box = new T.Box3().setFromPoints(samples)
  const center = box.getCenter(new T.Vector3())
  const size = box.getSize(new T.Vector3())
  const scale = Math.min(460 / size.x, 179 / size.z)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.lineWidth = 6
  for (const [sector, tint] of ['#ff526e', '#6de6ff', '#ffcc59'].entries()) {
    c.strokeStyle = tint
    c.beginPath()
    for (let i = Math.floor(sector*samples.length/3); i <= Math.floor((sector+1)*samples.length/3); i++) {
      const p = samples[i % samples.length]
      c.lineTo(256 + (p.x - center.x) * scale, 145 + (p.z - center.z) * scale)
    }
    c.stroke()
  }
}

// One shared instrument texture for every workstation. The illuminated bar
// above the door is driven separately by the pit controller.
export function consoleDisplay(c: CanvasRenderingContext2D) {
  c.fillStyle = '#08121e'
  c.fillRect(0, 0, 512, 256)
  c.fillStyle = '#233446'
  for (let y = 48; y < 238; y += 24) c.fillRect(16, y, 480, 2)
  for (let x = 16; x < 500; x += 32) c.fillRect(x, 48, 2, 184)
  c.font = 'bold 22px Arial'
  c.fillStyle = '#e3f4ff'
  c.fillText('CAR DATA', 16, 31)
  c.fillStyle = '#46f7bc'
  c.fillText('SYSTEMS', 370, 31)
  for (const [i, color] of ['#21d8f1', '#ffcf47', '#78f5a2'].entries()) {
    c.fillStyle = c.strokeStyle = color
    c.lineWidth = 4
    c.beginPath()
    for (let x = 0; x <= 320; x += 4) {
      const phase = x / 36 + i
      c.lineTo(16 + x, 80 + i * 56 + 17 * Math.sin(phase) + 6 * Math.cos(phase * 5))
    }
    c.stroke()
    for (let j = 0; j < 3; j++) c.fillRect(362, 52 + i * 62 + j * 17, 120 - (j * 33 + i * 17) % 72, 10)
  }
}

// Keep all equipment within the garage footprint. Monaco has a shallow,
// reversed frontage between the fast straight and the working lane.
export function fitGarage(put: Fixture, width: number, compact: boolean, color: number,
  light: T.Material, monitor: (z: number, depth: number, y: number, span: number, map: boolean) => void) {
  const dark = 0x111b27, alloy = 0x94a1b1, white = 0xeaf6ff
  const opening = Math.min(width - 4.85, 8.4)
  const back = compact ? .82 : 8.2
  put(0, back, 1.94, .17, 3.8, width - .7, dark)
  put(0, back - .12, 3.25, .11, .24, width - .84, color)
  put(0, back - .13, 3.02, .12, .06, width - .84, white, light)
  put(0, back - .29, 1.04, .54, .11, opening, alloy)
  put(0, back - .24, .5, .28, .95, opening, 0x303c49)
  for (const side of [-1, 1]) {
    const z = side * opening * .24
    put(z, back - .23, 2, .17, 1.72, opening * .445, 0x03080d)
    monitor(z, back - .34, 2, opening * .42, side < 0)
    for (let j = 0; j < 3; j++) {
      const door = side * opening * (j + .5) / 6
      put(door, back - .42, .54, .065, .83, opening / 6 - .04, dark)
      put(door, back - .47, .83, .06, .047, opening / 9, alloy)
    }
    if (compact) continue
    // Walkway and recessed pad, with painted wheel datum marks.
    put(side * 1.42, 3.81, .039, 7.14, .019, .092, color)
    for (const x of [2.1, 5.45]) put(side * .91, x, .054, .48, .014, .54, white)
    // Full height parts lockers on each flank of wider garages.
    const n = Math.floor((width - opening - 1) / 2)
    for (let j = 0; j < n; j++) {
      const station = side * (opening / 2 + j + .5)
      put(station, back - .46, 1.56, .72, 2.92, .95, 0x3e4c60)
      put(station, back - .85, 2.64, .08, .28, .95, color)
      put(station + side * .3, back - .87, 1.46, .09, .45, .06, white)
    }
    // Overhead service rail, retracting air line and stowed impact wrench.
    const rail = side * (width < 11 ? 1.38 : 1.73)
    put(rail, 3.9, 4.03, 7.65, .21, .18, alloy)
    for (const x of [.84, 5.58]) {
      put(rail, x, 3.74, .57, .46, .4, color)
      put(rail, x - .3, 3.74, .08, .25, .28, dark)
      put(rail, x, 2.78, .045, 1.5, .045, dark)
      put(rail, x, 2.05, .19, .15, .37, 0xffb327)
      put(rail + side * .23, x, 2.05, .1, .11, .14, dark)
      put(rail - side * .07, x, 1.88, .11, .24, .095, dark)
    }
  }
  if (!compact) put(0, 3.81, .034, 7.16, .018, 2.73, 0x343f50)
  put(0, .34, 4.08, .62, .22, opening, dark)
  put(0, .34, 3.95, .61, .06, opening, white, light)
}

export function garageSignal(run: PitRun, team: number, occupied: boolean) {
  const mine = team === run.team
  if (occupied || (mine && (run.locked || run.warning === 'UNSAFE RELEASE · HOLD'))) return 0xff214a
  if (!mine) return 0
  if (run.active && run.releasing) return 0x38ff71
  if (run.needsBox) return 0xffc739
  return run.active || run.special ? 0x23f6e1 : 0
}
