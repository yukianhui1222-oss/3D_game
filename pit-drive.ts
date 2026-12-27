import { pathSide, station } from './pit-rules.ts'
import { PitRun, surroundings, type Context, type Traffic } from './pit.ts'

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const approach = (v: number, target: number, step: number) => v + clamp(target - v, -step, step)
const brakeTo = (distance: number, target = 0, decel = 14) =>
  Math.sqrt(target * target + Math.max(0, distance) * 2 * decel)

export function guiding(run: PitRun, s: number, side: number) {
  const l = run.layout
  return run.active || autoApproach(run,s) || (s>=-l.entry && s < -l.splitIn && side*l.side>9) ||
    (s>=-l.entry-50 && s < -l.splitIn && side*l.side>5 && !!(run.requested || run.special))
}

// Give the assisted entry enough distance to line up even from the
// opposite edge. A cancelled call before commitment returns steering.
function autoApproach(run:PitRun,s:number) {
  const l=run.layout
  return !!run.requested && !run.special && s>=-l.entry-185 && s< -l.splitIn
}
function boxTarget(run: PitRun, s: number) {
  if (run.needsBox && s < run.box + 1.6) return run.box
  // Keep the exit angle continuous after the jack drops.
  if (run.active && run.stopped && s >= run.box - 1.6 && s < run.box + 18) return run.box
}

function ceiling(run: PitRun, s: number, traffic: Context, auto: boolean) {
  if (run.locked) return 0
  const l = run.layout
  let target = autoApproach(run,s) ? brakeTo(-l.entry-s,39,23) : Infinity
  if (s < -l.limitIn && auto) target = Math.min(target,brakeTo(-l.limitIn-s-3,run.limit/3.6-.4,21))
  if (s >= -l.limitIn && s < l.limitOut && auto) target = run.limit/3.6
  if (run.needsBox && s <= run.box+1.6 && s >= -l.limitIn) {
    const gap = run.box - s - (traffic.blocked ? 8 : 0)
    target = Math.min(target, brakeTo(gap - .04))
  }
  if (s > l.limitOut && s < l.exit && traffic.traffic) target = Math.min(target,brakeTo(l.splitOut+(l.exit-l.splitOut)*.48-s))
  return target
}

// Change velocity only. Rapier still resolves contacts and integrates every metre.
export function guidePit(run: PitRun, s: number, side: number, yaw: number, speed: number,
  move: {x:number; z:number; angle:number}, steer: number, dt: number,
  auto: boolean, manual: boolean, traffic: Context) {
  const l = run.layout
  const guided = guiding(run,s,side)
  if (!guided && !manual) return
  const reversing = move.x*Math.sin(yaw)-move.z*Math.cos(yaw) < 0
  let v = guided && reversing ? 0 : Math.hypot(move.x, move.z)
  if (manual || (auto && run.limited)) v = Math.min(v, run.limit / 3.6)
  if (guided) {
    const target = ceiling(run, s, traffic, auto)
    const close = run.needsBox && Math.abs(run.box - s) < 1
    v = Math.min(v, Math.max(target, speed - 30*dt))
    if (close && !reversing && !traffic.blocked && Math.abs(side - l.side*l.bay) > 1.25) v = Math.min(2, speed + 4*dt)
    if (run.releasing && (side*l.side-19.4)*l.garage>=0 && traffic.unsafe) v = 0
    if (run.locked || Math.cos(move.angle-yaw) < 0) v = 0
    const bay = boxTarget(run,s)
    const look = clamp(v*.21, 1.3, 8)
    const aim = pathSide(bay !== undefined && s <= bay ? Math.min(bay,s+look) : s+look, l, bay)
    const adjust = clamp((aim-side)/look, -.55, .55)
    const heading = yaw + Math.atan(adjust) + steer*(close ? .01 : .085)
    const facing = close ? yaw : heading
    const error = Math.atan2(Math.sin(facing-move.angle), Math.cos(facing-move.angle))
    move.angle += clamp(error,-dt*2,dt*2)
    move.x = Math.sin(heading)*v
    move.z = -Math.cos(heading)*v
  } else {
    const scale = v / Math.max(.001, Math.hypot(move.x,move.z))
    move.x *= scale
    move.z *= scale
  }
}

type Bot = { d:number; side:number; pace:number; sideVel:number; yawKick:number; finish:number }
export class PitDriver {
  run: PitRun
  strategy: number
  routing = false
  constructor(id:string, length:number, laps:number, team:number, index:number, water=0) {
    this.run = new PitRun(id, length, laps, team, water)
    this.strategy = laps<2 ? Infinity : Math.max(1,this.run.stopLap-(laps>=5 && index%3===1 ? 1:0))
  }
  tick(car: Bot, me: Traffic, field: Traffic[], dt:number, wet:number, elapsed:number, localWater=wet, paused=false) {
    if(paused){car.pace=0;return true}
    const run = this.run
    const l = run.layout
    const s = station(car.d, run.length)
    const lap = Math.round(car.d / run.length)
    if (!this.routing && !car.finish && s < -l.entry-122 && s >= -l.entry-158 && lap >= 1) {
      run.water = wet
      if (lap < run.laps && (run.needsRepair || run.safetyStop || run.weatherChange || (!run.changes && lap >= this.strategy) || run.life<=20))
        run.request(run.recommended)
      this.routing = !!(run.special || run.requested)
    }
    const context = this.routing ? surroundings(me, field, run.length,l) : {}
    if (!this.routing) {
      if (!car.finish) run.step(dt,car.d,car.side,car.pace,{}, {wet,localWater})
      return false
    }
    run.water = wet
    if (run.requested && run.canChoose && run.requested !== run.recommended) run.request(run.recommended)
    const bay = boxTarget(run,s)
    let target = Math.min(55, ceiling(run,s,context,true))
    if (s > -l.entry-24 && s < l.exit) {
      for (const other of field) {
        if (other === me) continue
        const gap = station(other.d - car.d, run.length)
        if (gap > 0 && gap < 28 && Math.abs(other.side-car.side) < 2.5 &&
            !(other.held && other.team !== run.team && !run.releasing))
          target = Math.min(target, brakeTo(gap - 6,other.pace,12))
      }
    }
    car.pace = approach(car.pace, target, dt * (target < car.pace ? 28 : 9))
    if (run.locked || (run.releasing && (car.side*l.side-19.4)*l.garage>=0 && context.unsafe)) car.pace = 0
    if (run.limited) car.pace = Math.min(car.pace, run.limit / 3.6)
    const distance = car.pace*dt
    const next = s + distance
    const goal = next > l.exit ? l.side * 7 * clamp((l.exit+32-next)/32,0,1) : pathSide(next,l,bay)
    const prev = car.side
    car.side = approach(prev, goal, Math.min(10*dt, distance*.5))
    car.sideVel = (car.side-prev)/dt
    car.yawKick = Math.atan2(car.sideVel,Math.max(car.pace,1))
    car.d += distance
    run.step(dt,car.d,car.side,car.pace,context,{wet,localWater})
    if (!car.finish && car.d >= run.laps*run.length)
      car.finish = elapsed + run.finish()
    if (next >= l.exit+32) this.routing = false
    return true
  }
}
