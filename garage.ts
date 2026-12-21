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
    id: 6,
    name: 'Mercedes-AMG W17',
    role: 'F1 · V6 Turbo',
    key: 'formulaPaint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 7,
    name: 'Red Bull RB22',
    role: 'F1 · V6 Turbo',
    key: 'rb19Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 8,
    name: 'McLaren MCL40',
    role: 'F1 · V6 Turbo',
    key: 'mcl39Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 9,
    name: 'Ferrari SF-26',
    role: 'F1 · V6 Turbo',
    key: 'sf26Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 10,
    name: 'Audi R26',
    role: 'F1 · V6 Turbo',
    key: 'r26Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 11,
    name: 'Aston Martin AMR26',
    role: 'F1 · V6 Turbo',
    key: 'amr26Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 12,
    name: 'Cadillac MAC-26',
    role: 'F1 · V6 Turbo',
    key: 'mac26Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 13,
    name: 'Haas VF-26',
    role: 'F1 · V6 Turbo',
    key: 'vf26Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 14,
    name: 'Williams FW48',
    role: 'F1 · V6 Turbo',
    key: 'fw48Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 15,
    name: 'Alpine A525',
    role: 'F1 · V6 Turbo',
    key: 'a525Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
  },
  {
    id: 16,
    name: 'Racing Bulls VCARB 01',
    role: 'F1 · V6 Turbo',
    key: 'vcarb01Paint',
    paint: 1,
    acc: 1.22,
    grip: 1.26,
    turn: 1.13,
    boost: 1.23,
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
export type SuperId = Exclude<Spec['id'], 1 | 2 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16>
export const isFormulaId = (id: Spec['id']) =>
  id === 6 ||
  id === 7 ||
  id === 8 ||
  id === 9 ||
  id === 10 ||
  id === 11 ||
  id === 12 ||
  id === 13 ||
  id === 14 ||
  id === 15 ||
  id === 16
export function setup(model: Spec, tune: number) {
  const t = tunes[tune]
  const f1 = isFormulaId(model.id)
  return {
    name: t.name,
    acc: t.acc * model.acc,
    turn: t.turn * model.turn,
    // The single-seater is geared for top speed even on the stock tune.
    boost: f1 ? model.boost + (t.boost - 1) * 0.32 : t.boost * model.boost,
    grip: t.grip * model.grip,
    ...(f1 ? { formula: true, aero: 0.22, brakes: 1.22 } : {}),
  }
}
export function savedPaint(model: Spec, stored: number, count: number) {
  const index = model.id === 1 ? stored : stored - 1
  return Number.isInteger(index) && index >= 0 && index < count ? index : model.paint
}
export type TrailPoints = { axle: number; track: number; pipe: number; tail: number; jetHeight: number }
