// "standard" remains the medium set on the wire and in older replays.
export const compounds = ['soft','standard','hard','inter','wet'] as const
export type Tyre = typeof compounds[number]
export const rubber = {
  soft:     {code:'S',en:'Soft',zh:'软胎',temp:93,wear:1.32,grip:1.095,pace:2.1},
  standard: {code:'M',en:'Medium',zh:'中性胎',temp:96,wear:1,grip:1,pace:0},
  hard:     {code:'H',en:'Hard',zh:'硬胎',temp:101,wear:.73,grip:.96,pace:-1.5},
  inter:    {code:'I',en:'Intermediate',zh:'半雨胎',temp:77,wear:1.05,grip:.91,pace:-2.5},
  wet:      {code:'W',en:'Full wet',zh:'全雨胎',temp:63,wear:.89,grip:.84,pace:-4.5},
}
export const tyreCode = (t:Tyre='standard') => rubber[t].code
export const tyreName = (t:Tyre, zh:boolean) => zh ? rubber[t].zh : rubber[t].en
export const unit = (v:number)=>Math.max(0,Math.min(1,v))
export function ramp(v:number) {
  const x=unit(v)
  return x*x*(3-2*x)
}
export function gridTyre(w:number):Tyre {
  return w>=.55?'wet':w>=.24?'inter':'standard'
}
// Overlap the windows so a passing shower doesn't keep reversing a call.
export function crossover(t:Tyre,w:number,dry:Tyre):Tyre|null {
  if(t==='wet') return w<=.17?dry:w<=.41?'inter':null
  if(t==='inter') return w>=.57?'wet':w<=.17?dry:null
  return w>=.55?'wet':w>=.28?'inter':null
}
export function heatLoss(t:Tyre,temperature:number) {
  const diff=temperature-rubber[t].temp
  return diff<0 ? .21*ramp((-diff-9)/48) : .25*ramp((diff-9)/38)
}
export function wearFactor(t:Tyre,w:number,temp:number) {
  const rate=t==='wet'?.89+.86*(1-ramp(w/.54))
    :t==='inter'?1.05+.59*(1-ramp(w/.27))
    :rubber[t].wear+(t==='soft'?.16*w:0)
  return rate*(1+1.05*ramp((temp-rubber[t].temp-11)/32))
}
export function tyreGrip(t:Tyre,w:number) {
  if(t==='wet') return .84+.38*ramp(w/.79)
  if(t==='inter') return .91+.245*ramp(w/.38)-.41*ramp((w-.5)/.5)
  return rubber[t].grip-(t==='soft'?.65:t==='hard'?.47:.48)*ramp((w-.16)/.84)
}
export function tyrePace(t:Tyre,w:number) {
  if(t==='wet') return -4.5+3.5*ramp(w/.65)
  if(t==='inter') return -2.5+2.7*ramp(w/.39)-7*ramp((w-.49)/.51)
  return rubber[t].pace-(t==='soft'?15:11)*ramp((w-.18)/.82)
}
