import type { Circuit } from './race.ts'
import { PitRun, surroundings, type Traffic } from './pit.ts'
import { insideRoad, station, teamIndex } from './pit-rules.ts'

type Frame = {x:number; z:number; speed:number; yaw:number; steer:number; boost:boolean; brake:boolean}
export class PitAuthority {
  course: Circuit
  run: PitRun
  frame: Frame
  last: number
  start: number
  finished = 0
  private budget = .12
  private limitedBudget = .12
  private stopped = false
  private elapsedAtLine = 0
  private approach = 0
  constructor(course:Circuit,laps:number,id:number,slot:number,start:number,water=0) {
    this.course = course
    this.run = new PitRun(course.id,course.length,laps,teamIndex(id),water)
    const d = -5 - slot * 8, side = slot % 2 ? -3.8 : 3.8
    this.run.lastD = d
    this.run.lastSide = side
    const p = course.point(d,side)
    this.frame = {x:p.x,z:p.z,yaw:course.yaw(d),speed:0,steer:0,boost:false,brake:true}
    this.last = this.start = start
  }
  get traffic(): Traffic {
    return {d:this.run.lastD,side:this.run.lastSide,pace:this.frame.speed,team:this.run.team,held:this.run.locked,merging:this.run.merging}
  }
  resume(now:number) {
    this.last = Math.max(this.start,now)
    this.stopped = false
  }
  accept(frame: Frame, now:number, others:Traffic[], wet=0) {
    const {run,course,frame:old} = this
    if (this.finished || run.dsq || now < this.start) return false
    const l = run.layout
    const {x,z,speed,yaw,steer} = frame
    if (![x,z,speed,yaw,steer].every(Number.isFinite) || !Number.isFinite(steer) || Math.abs(steer)>3 || speed < 0 || speed > 180)
      return false
    const dt = (now-this.last)/1000
    const motion = Math.hypot(x-old.x,z-old.z)
    // Tolerate batched network frames, never grant stored time for a disconnected car.
    const budget = Math.min(.24,this.budget+dt) - motion/155
    if (dt < 0 || budget < 0 || motion > 9) return false
    const n = course.near(x,z,run.lastD)
    const d = run.lastD + course.delta(n.d,run.lastD)
    const s = station(d,course.length)
    if (Math.abs(d-run.lastD)>10 || Math.abs(n.offset)>12 && !insideRoad(s,n.offset,l)) return false
    if (!run.legal(d,n.offset)) {
      run.violation('PIT LINE')
      return false
    }
    if (run.locked && (motion > .001 || speed > .01)) return false
    const inZone = run.limited && s < l.limitOut
    const tolerance = Math.min(.14,this.limitedBudget+dt) - motion/(run.limit/3.6)
    if (inZone && tolerance < 0) {
      run.speeding(Math.max(1,speed*3.6-run.limit))
      return false
    }
    this.limitedBudget = inZone ? tolerance : .12
    this.budget = budget
    this.last = now
    const context = surroundings(this.traffic,others,run.length,l)
    const stationary = motion < .001 && speed < .01
    // Require consecutive stationary samples, with no credit for dropped heartbeats.
    const credit = dt > .5 || (!this.stopped && run.locked) ? 0 : dt
    this.stopped = stationary
    // A client cannot claim zero speed and sweep the entry in a single packet.
    // Use elapsed server time over the final 11 metres as a second speed check.
    if (!run.active && s >= -l.splitIn && run.s < -l.splitIn && n.offset*l.side > l.divider) {
      this.elapsedAtLine = now
      this.approach = 0
    } else if (run.active && run.s < -l.limitIn) this.approach += motion
    const crossing = run.active && run.s < -l.limitIn && s >= -l.limitIn
    const minimum = crossing ? Math.max(0, (this.approach - 1) / ((now-this.elapsedAtLine)/1000+.085) - 6) : 0
    const measured = stationary ? 0 : Math.max(speed,.16,minimum)
    run.step(credit,d,n.offset,measured,context,{wet,steer:frame.steer,brake:frame.brake})
    this.frame = {x,z,yaw,steer,speed:measured,boost:!!frame.boost,brake:!!frame.brake}
    if (d >= course.length*run.laps) {
      this.finished = (now-this.start)/1000 + run.finish()
    }
    return true
  }
}
