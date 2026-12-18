import { tunes } from './race.ts'

// Permanent storage IDs. The original Street R and GT3 used 1 and 2.
export const fleet = [
  {
    id: 2,
    name: 'Porsche 911 GT3 RS',
    role: 'Track',
    key: 'gt3paint',
    paint: 4,
    acc: 1,
    grip: 1,
    turn: 1,
    boost: 1,
  },
  {
    id: 3,
    name: 'Veloce V12',
    role: 'Sprint',
    key: 'velocePaint',
    paint: 2,
    acc: 1.16,
    grip: 0.94,
    turn: 0.93,
    boost: 1.09,
  },
  {
    id: 4,
    name: 'Strata LM',
    role: 'Grip',
    key: 'strataPaint',
    paint: 1,
    acc: 0.99,
    grip: 1.24,
    turn: 1.12,
    boost: 0.98,
  },
  {
    id: 5,
    name: 'Kairo GT',
    role: 'Slide',
    key: 'kairoPaint',
    paint: 0,
    acc: 1.05,
    grip: 0.83,
    turn: 1.08,
    boost: 1.01,
  },
  {
    id: 1,
    name: 'NR  /  Street R',
    role: 'Street',
    key: 'paint',
    paint: 0,
    acc: 1,
    grip: 1,
    turn: 1,
    boost: 1,
  },
] as const
export type Spec = (typeof fleet)[number]
export type SuperId = Exclude<Spec['id'], 1 | 2>
export function setup(model: Spec, tune: number) {
  const t = tunes[tune]
  return {
    name: t.name,
    acc: t.acc * model.acc,
    turn: t.turn * model.turn,
    boost: t.boost * model.boost,
    grip: t.grip * model.grip,
  }
}
export function savedPaint(model: Spec, stored: number, count: number) {
  const index = model.id === 1 ? stored : stored - 1
  return Number.isInteger(index) && index >= 0 && index < count ? index : model.paint
}
export type TrailPoints = { axle: number; track: number; pipe: number; tail: number; jetHeight: number }
