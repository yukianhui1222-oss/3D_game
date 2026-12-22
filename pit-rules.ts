// FIA 2026 Section B, B1.6.3 and B1.9. Game-specific steward choices are tunable.
export type Sanction = 'five' | 'ten' | 'drive' | 'stop'
export const rules = {
  limit: 80,
  limits: { monaco: 60, zandvoort: 60, bay: 60, singapore: 60 } as Record<string, number>,
  crossings: 2, lateLaps: 3, disqualify: true,
  seconds: { five: 5, ten: 10, drive: 20, stop: 30 },
  stopGo: 10, soft: 2.35, wet: 2.85, variance: .55,
  speeding: [[30, 'stop'], [15, 'drive'], [5, 'ten'], [0, 'five']] as [number, Sanction][],
  illegal: 'ten' as Sanction, unsafe: 'five' as Sanction, invalid: 'five' as Sanction,
}
export const labels = {
  five: '5 SECOND TIME PENALTY', ten: '10 SECOND TIME PENALTY',
  drive: 'DRIVE-THROUGH', stop: '10s STOP-AND-GO',
}
export const teams = ['MER','RBR','MCL','FER','AUD','AMR','CAD','HAS','WIL','ALP','VCB']
export const teamIndex = (carId: number) => carId >= 6 && carId <= 16 ? carId - 6 : 0
export const boxAt = (team: number) => (team - 5) * 9.6
export const lane = { start: 138, split: 87, limit: 76, outer: 25, fast: 17, bay: 21.8, divider: 12.45 }
export const opening = (s: number) => Math.abs(s) > lane.split && Math.abs(s) < lane.start
export function outer(s: number) {
  return lane.divider + (lane.outer - lane.divider) *
    Math.max(0, Math.min(1, (lane.start - Math.abs(s)) / 36))
}
// The appended distance never replaces the race's unwrapped lap counter.
export function station(d: number, length: number) {
  return d - Math.round(d / length) * length
}
export const insideRoad = (s: number, side: number) =>
  Math.abs(s) <= lane.start && side > 10 && side <= outer(s) + .25
export function pathSide(s: number, bay?: number) {
  const blend = Math.max(0, Math.min(1, (lane.start - Math.abs(s)) / 48))
  const apron = bay === undefined ? 0 : Math.max(0, 1 - Math.abs(s - bay) / 18)
  return 7 + (lane.fast - 7) * blend + (lane.bay - lane.fast) * apron
}
export function pitLimit(id: string) { return rules.limits[id] ?? rules.limit }
