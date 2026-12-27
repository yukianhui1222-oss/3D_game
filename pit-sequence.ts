import type { PitRun } from './pit.ts'

export type ServiceClock = Pick<PitRun,'stage'|'serviceTime'|'remaining'> & {repairTime?:number}
export const corners = [
  {side:-1, rear:false, delay:0}, {side:1, rear:false, delay:.014},
  {side:-1, rear:true, delay:.038}, {side:1, rear:true, delay:.026},
]
export const timing = {jack:.028, up:.145, undo:.052, off:.169, fit:.565, lock:.60, done:.736, down:.806, drop:.884}
export function ramp(v:number,a:number,b:number) {
  const u=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return u*u*(3-2*u)
}

export function servicePose(stop:ServiceClock) {
  const tyreTime=stop.serviceTime-(stop.repairTime??0)
  const working=stop.stage==='PIT_SERVICE' && tyreTime>0 && stop.remaining<=tyreTime
  const t=working ? Math.max(0,Math.min(1,1-stop.remaining/tyreTime)) : 0
  const lift=.116*(ramp(t,timing.jack,timing.up)-ramp(t,timing.down,timing.drop))
    +.009*(ramp(t,timing.drop,.914)-ramp(t,.914,.977))
  return {working,t,lift,reach:ramp(t,0,.09)-ramp(t,.816,.982)}
}

// Axial travel clears the spindle first. Only then can a wheel move along
// the car. The gun follows the outgoing nut, then retracts behind both tyres.
export function cornerPose(t:number,corner:number) {
  const u=t-corners[corner].delay
  const pull=ramp(u,timing.off,.285), away=ramp(u,.242,.449)
  const align=ramp(u,.322,.502), push=ramp(u,.46,timing.fit)
  const contact=ramp(u,-.003,timing.undo)-ramp(u,.26,.357)+ramp(u,.478,timing.lock)-ramp(u,timing.done,.865)
  const recoil=(ramp(u,timing.undo,.072)-ramp(u,.142,timing.off)
    +ramp(u,timing.lock,.625)-ramp(u,.706,timing.done))*Math.sin(u*211)
  return {u, pull, away, align, push, contact, recoil,
    loose:u>=timing.off && u<timing.fit,
    gun:(1-contact)*.79+contact*pull*.41*(1-align)+.009*recoil,
    oldX:.41*pull+.36*away,oldZ:-.96*away,
    newX:.41*(1-push)+.36*(1-align),newZ:.96*(1-align)}
}
