// FIA 2026 Section B, B1.6.3 and B1.9. Game-specific steward choices are tunable.
export type Sanction = 'five' | 'ten' | 'drive' | 'stop'
export const rules = {
  limit: 80,
  limits: { monaco: 60, zandvoort: 60, bay: 60, singapore: 60 } as Record<string, number>,
  crossings: 2, lateLaps: 3, disqualify: true,
  seconds: { five: 5, ten: 10, drive: 20, stop: 30 },
  stopGo: 10, soft: 2.35, standard: 2.35, hard: 2.35, inter: 2.6, wet: 2.85, variance: .55,
  speeding: [[30, 'stop'], [15, 'drive'], [5, 'ten'], [0, 'five']] as [number, Sanction][],
  illegal: 'ten' as Sanction, unsafe: 'five' as Sanction, invalid: 'five' as Sanction,
}
export const labels = {
  five: '5 SECOND TIME PENALTY', ten: '10 SECOND TIME PENALTY',
  drive: 'DRIVE-THROUGH', stop: '10s STOP-AND-GO',
}
export const teams = ['MER','RBR','MCL','FER','AUD','AMR','CAD','HAS','WIL','ALP','VCB']
export const teamIndex = (carId: number) => carId >= 6 && carId <= 16 ? carId - 6 : 0
// Distances follow the game's centreline, relative to the control line. Fit
// the merge lanes to the usable straight, not a uniform real-world scale.
function layout(side: 1|-1, entry: number, limitIn: number, limitOut: number, exit: number,
  spacing:number, centre:number, accent:number, roof:'blade'|'wave'|'sail'|'terrace'|'glass'|'street',
  reverse=false) {
  return {side, entry, limitIn, limitOut, exit, spacing, centre, accent, roof, reverse,
    splitIn:limitIn+12, splitOut:limitOut+12, divider:12.45, outer:reverse?26:25,
    fast:reverse?21.8:17, bay:reverse?17:21.8, garage:reverse?-1:1}
}
export type PitLayout = ReturnType<typeof layout>
export const layouts:Record<string,PitLayout> = {
  bay:         layout( 1,138,76,76,138,9.6,0,0x35f2f0,'street'),
  bahrain:     layout( 1,306,208,185,278,23,-10,0xce1740,'sail'),
  silverstone: layout( 1,212,142,189,270,21,18,0x377ad0,'blade'),
  monza:       layout( 1,287,196,162,253,22,-12,0xcb242a,'terrace'),
  spa:         layout( 1,266,185,112,193,19,-38,0xf9c433,'glass'),
  spielberg:   layout( 1,267,179,161,270,20,-8,0xe42f3c,'blade'),
  interlagos:  layout(-1,292,165,137,250,18,-15,0x39b177,'terrace'),
  melbourne:   layout( 1,281,184,171,259,22,-6,0x49c294,'wave'),
  austin:      layout(-1,338,228,171,275,24,-22,0xea3932,'blade'),
  shanghai:    layout( 1,308,215,175,258,24,-15,0xd42c36,'sail'),
  suzuka:      layout( 1,268,177,180,285,21,0,0xe73142,'glass'),
  jeddah:      layout(-1,325,207,202,305,25,-2,0x47ddce,'wave'),
  miami:       layout( 1,152,87,210,307,17,42,0x4ee6e3,'sail'),
  montreal:    layout(-1,188,121,193,276,19,34,0xe44746,'blade'),
  monaco:      layout( 1,192,114,109,188,12,-3,0xd72a38,'street',true),
  barcelona:   layout( 1,302,211,170,268,23,-20,0xe73736,'terrace'),
  hungaroring: layout( 1,295,198,169,261,22,-16,0xc9383a,'glass'),
  zandvoort:   layout( 1,180,76,74,175,10,-1,0xff7820,'terrace'),
  madrid:      layout( 1,242,171,197,286,24,12,0xf55036,'blade'),
  baku:        layout(-1,355,218,157,247,23,-30,0x35b1cf,'street'),
  singapore:   layout(-1,259,159,139,226,19,-6,0x93adfa,'glass'),
  mexico:      layout( 1,174,109,240,353,20,60,0x28ad79,'terrace'),
  vegas:       layout(-1,170,105,130,200,15,10,0xf74988,'street'),
  lusail:      layout( 1,297,191,206,302,24,6,0xbd235a,'wave'),
  yas:         layout( 1,226,150,117,247,16,-14,0x21cdcd,'sail'),
}
export const pitLayout = (id:string) => layouts[id] ?? layouts.bay
export const boxAt = (team:number, l:PitLayout) => l.centre + (team - 5) * l.spacing
export const opening = (s:number,l:PitLayout) =>
  (s < -l.splitIn && s > -l.entry) || (s > l.splitOut && s < l.exit)
export function outer(s:number,l:PitLayout) {
  const fraction = s < 0 ? (l.entry+s)/(l.entry-l.splitIn) : (l.exit-s)/(l.exit-l.splitOut)
  return l.divider + (l.outer-l.divider)*Math.max(0,Math.min(1,fraction*1.35))
}
// The appended distance never replaces the race's unwrapped lap counter.
export function station(d: number, length: number) {
  return d - Math.round(d / length) * length
}
export const insideRoad = (s:number, side:number, l:PitLayout) =>
  s >= -l.entry && s <= l.exit && side*l.side > 10 && side*l.side <= outer(s,l)+.25
export function pathSide(s:number, l:PitLayout, bay?:number) {
  const blend = Math.max(0,Math.min(1, (s<0 ? (l.entry+s)/(l.entry-l.splitIn) : (l.exit-s)/(l.exit-l.splitOut))))
  const apron = bay === undefined ? 0 : Math.max(0,1-Math.abs(s-bay)/11)
  return l.side*(7+(l.fast-7)*blend*blend*(3-2*blend)+(l.bay-l.fast)*apron)
}
export function pitLimit(id: string) { return rules.limits[id] ?? rules.limit }
