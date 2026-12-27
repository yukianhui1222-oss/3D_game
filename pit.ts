import { boxAt, pitLayout, type PitLayout, labels, pitLimit, rules, station, type Sanction } from './pit-rules.ts'

import { crossover, gridTyre, heatLoss, ramp, rubber, tyreGrip, tyrePace, unit, wearFactor, type Tyre } from './tyres.ts'
export type { Tyre, Tyre as Compound } from './tyres.ts'
export { gridTyre } from './tyres.ts'
export type PitStage = 'RACING' | 'PIT_ENTRY' | 'PIT_LIMITED' | 'APPROACHING_BOX' | 'STOPPED'
  | 'PENALTY_WAIT' | 'PIT_SERVICE' | 'RELEASE' | 'PIT_EXIT'
export type Penalty = { id: number; kind: Sanction; lap: number; late: boolean; served: boolean }
export type Traffic = { id?:string; d: number; side: number; pace: number; team: number; held: boolean; merging?:boolean; done?:boolean }
export type Load = { steer?:number; brake?:boolean; wet?:number; localWater?:number; slip?:number }
export const tyreWarning=30, tyreCritical=15
export type Context = { blocked?: boolean; unsafe?: boolean; traffic?: boolean }
export function surroundings(me: Traffic, field: Traffic[], length: number, l:PitLayout): Context {
  let blocked = false, unsafe = false, traffic = false
  for (const other of field) {
    if (other === me) continue
    const gap = station(other.d - me.d, length)
    const inBox = other.side*l.side>12 && (other.side*l.side-19.4)*l.garage>0 && Math.abs(station(other.d, length) - boxAt(me.team,l)) < 4
    if (inBox && (other.held || gap > 0)) blocked = true
    if (Math.abs(other.side*l.side-l.fast)<2.6 && gap > -Math.max(0, other.pace * .95) && gap < 6) unsafe = true
    // A queue following the same exit cannot yield to the car behind.
    if (!other.merging && gap > -Math.max(6, other.pace * .6) && gap < 6 && other.side*l.side > 4 && other.side*l.side < 11) traffic = true
  }
  return { blocked, unsafe, traffic }
}
const mandatory = (p: Penalty) => p.kind === 'drive' || p.kind === 'stop'
export class PitRun {
  length: number
  laps: number
  team: number
  layout: PitLayout
  limit: number
  stage: PitStage = 'RACING'
  compound: Tyre = 'standard'
  water = 0
  localWater = 0
  temperature = 82
  wingDamage = 0
  floorDamage = 0
  engineDamage = 0
  puncture = false
  repairTime = 0
  neutralised = false
  forecastRain: number | null = null
  forecastIn = 9999
  get projectedWater() {
    if(this.forecastRain===null) return this.water
    const toBox=this.active?Math.max(0,this.gap)/18+4:(this.highLap*this.length-this.lastD-this.layout.entry)/55+10
    if(this.forecastIn>Math.min(32,toBox)) return this.water
    // Account for surface lag when a front is due before the stop.
    return this.water+(this.forecastRain-this.water)*unit((toBox-this.forecastIn+3)/11)
  }
  private impactLock = 0
  private baldDistance = 0
  private get drySet(): Tyre {
    // Estimate life needed from pit exit to the flag at typical race load.
    const distance = Math.max(1,this.laps-this.highLap)
    const load = distance * 72 / this.stopLap
    return load>79?'hard':load>63?'standard':'soft'
  }
  get weatherChange() { return crossover(this.compound,this.water,this.drySet) }
  get recommended(): Tyre {
    const plan = this.requested ?? this.compound
    return crossover(plan,this.projectedWater,this.drySet) ?? (plan==='wet'||plan==='inter'?plan:this.drySet)
  }
  get heat() { return this.temperature-rubber[this.compound].temp }
  get needsRepair() { return this.puncture || this.wingDamage>=.3 }
  get power() { return (1-.34*this.engineDamage)*(this.puncture ? .38 : 1) }
  get safetyStop() {
    return this.neutralised && this.life<66 && this.highLap>=this.stopLap-1 && !this.changes
  }
  // Normal speed lost in a single contact, in m/s. Sustained wall scrapes count once.
  impact(loss:number,front=1) {
    if(this.active || this.impactLock>0 || !Number.isFinite(loss) || loss<8) return false
    this.impactLock=.85
    const severity=unit((loss-6)/33)
    this.wingDamage=unit(this.wingDamage+severity*(.4+.95*unit(front)))
    this.floorDamage=unit(this.floorDamage+severity*.55)
    this.engineDamage=unit(this.engineDamage+unit((loss-19)/40)*.75)
    if(loss>=39 || (loss>=22 && this.life<16)) this.puncture=true
    return true
  }
  private thermalStep(dt:number,speed:number,load?:Load) {
    this.impactLock=Math.max(0,this.impactLock-dt)
    const pace=unit(speed/70), wet=this.localWater
    const push=unit(Math.abs(load?.steer??0))*pace*25+(load?.brake?20*pace:0)+unit((load?.slip??0)/5)*22
    const tread=this.compound==='wet'?36:this.compound==='inter'?21:0
    const target=34+Math.sqrt(pace)*(64+tread-72*wet)+push
    const tau=this.compound==='soft'?9:this.compound==='hard'?18:12
    this.temperature=Math.min(155,this.temperature+(target-this.temperature)*(1-Math.exp(-dt/(speed<3?36:tau))))
  }
  requested: Tyre | null = null
  penalties: Penalty[] = []
  dsq = false
  remaining = 0
  stopped = 0
  serviceTime = 0
  visits = 0
  wear = 0
  changes = 0
  declinedLap = 0
  private wearDistance = 0
  get merging() { return this.stage==='PIT_EXIT' || (this.visits>0 && this.s>this.layout.limitOut && this.s<this.layout.exit+32 && this.lastSide*this.layout.side>=7) }
  get life() { return 100-Math.round(this.wear) }
  get stopLap() { return Math.ceil(this.laps/2) }
  get canBoxThisLap() {
    return this.laps>1 && this.highLap<this.laps && !this.active && !this.special &&
      this.lastD<this.highLap*this.length-this.layout.splitIn
  }
  get dueForTyres() {
    const weatherStop=!!this.weatherChange && this.recommended!==this.compound
    return this.canBoxThisLap && (this.needsRepair || this.safetyStop || weatherStop || this.life<=tyreWarning || (!this.changes && this.highLap>=this.stopLap))
  }
  get autoBox() {
    const toEntry=this.highLap*this.length-this.lastD-this.layout.entry
    return this.dueForTyres && !this.requested && this.declinedLap!==this.highLap &&
      toEntry<=Math.min(740,this.length*.36) && toEntry>=160
  }
  // Distances are unwrapped. A reset, reversing and parked wheelspin don't
  // consume a second copy of a sector or recharge the tyres.
  private wearStep(d:number,speed:number,load?:Load) {
    const travel=d-this.wearDistance
    if(travel<=0) return
    this.wearDistance=d
    if(this.active || speed<=0 || travel>10) return
    const wet=this.localWater
    const pace=Math.min(1,speed/90)
    const stress=.88+.22*pace*pace+.14*Math.min(1,Math.abs(load?.steer??0))*pace+
      (load?.brake ? .16*pace : 0)
    // Hot slicks trade stint length for pace. Wets shed tread rapidly
    // without cooling water, even when the sky still looks overcast.
    const loadFactor=wearFactor(this.compound,wet,this.temperature)
    // Arcade scaling: the opening set reaches its window around mid-race.
    const rate=this.laps===1 ? 24 : 72/this.stopLap
    this.wear=Math.min(100,this.wear+rate*stress*loadFactor*travel/this.length)
    if(this.wear>=100) {
      this.baldDistance+=travel
      if(this.baldDistance>=Math.min(450,.09*this.length)) this.puncture=true
    }
  }
  warning = ''
  note = ''
  noteTime = 0
  lastD = 0
  lastSide = 0
  highLap = 1
  limited = false
  private visitId = 0
  private waitId = 0
  private invalid = false
  private over = false
  private lineFault = false
  private released = false
  private servedHere = false
  private startStop = 0
  private previousSpeed = 0
  constructor(id: string, length: number, laps: number, team: number, water = 0) {
    this.water = water
    this.compound = gridTyre(water)
    this.localWater = water
    this.temperature = rubber[this.compound].temp-14
    this.length = length
    this.laps = laps
    this.team = team
    this.layout = pitLayout(id)
    this.limit = pitLimit(id)
  }
  get box() { return boxAt(this.team,this.layout) }
  get active() { return this.stage !== 'RACING' }
  get releasing() { return this.released }
  get locked() { return ['STOPPED','PENALTY_WAIT','PIT_SERVICE','RELEASE'].includes(this.stage) }
  get pending() { return this.penalties.filter(p => !p.served) }
  get special() { return this.pending.find(mandatory) }
  get due() { return this.penalties.find(p => p.id === this.visitId && !p.served) }
  get needsBox() { return this.due?.kind === 'stop' || (!this.due && !!this.requested && !this.servedHere) }
  get addition() { return this.pending.reduce((t, p) => t + rules.seconds[p.kind], 0) }
  get s() { return station(this.lastD, this.length) }
  get gap() { return this.box - this.s }
  get stoppedAtBox() { return Math.abs(this.gap) <= 1.6 && Math.abs(this.lastSide*this.layout.side - this.layout.bay) <= 1.35 }
  get canChoose() { return !this.locked && !this.released && !this.servedHere && !this.special && (!this.active || this.gap > -1.6) }
  request(tyre: Tyre | null) {
    if (tyre && !this.canChoose) return false
    if (this.locked) return false
    if(!tyre && this.requested) this.declinedLap=this.highLap
    this.requested = tyre
    return true
  }
  notify(msg: string) { this.note = msg; this.noteTime = 3.5 }
  give(kind: Sanction, reason: string) {
    this.penalties.push({ id: this.penalties.length + 1, kind, lap: this.highLap,
      late: this.laps - this.highLap < rules.lateLaps, served: false })
    this.notify(reason + ' · ' + labels[kind])
  }
  violation(reason: string) {
    if (!this.lineFault) this.give(rules.illegal, reason)
    this.lineFault = true
    this.invalid = true
  }
  get mustDisqualify() {
    return rules.disqualify && this.pending.some(p => mandatory(p) && !p.late)
  }
  finish() {
    if (this.mustDisqualify) this.dsq = true
    return this.addition
  }
  // Multipliers on top of the common wet road. Even rain tyres have
  // less absolute grip in standing water than fresh slicks on dry asphalt.
  private get degradation() { return ramp((this.wear - 43) / 57) }
  grip(wet: number) {
    const aero=(1-.27*this.wingDamage)*(1-.19*this.floorDamage)
    return tyreGrip(this.compound,wet)*(1-.32*this.degradation)*
      (1-heatLoss(this.compound,this.temperature))*aero*(this.puncture ? .42 : 1)
  }
  // Standing water lifts slicks progressively at speed. No random steering kicks.
  aquaplaning(wet: number, speed: number) {
    if (this.compound === 'wet') return 0
    const film=this.compound==='inter' ? .57*ramp((wet-.61)/.39) : ramp((wet-.39)/.53)
    return film * ramp((speed-24)/44) * (.78 + .22*this.degradation)
  }
  // Signed change in unboosted cruising speed (m/s), separate from DRS.
  paceBonus(wet: number) {
    return tyrePace(this.compound,wet)-4.5*this.degradation-6*this.wingDamage-12*this.engineDamage-
      5*this.floorDamage-(this.puncture?44:0)
  }
  botPace(wet: number) {
    return Math.sqrt(this.grip(wet)) * (1 + this.paceBonus(wet)/180)
  }
  speeding(excess: number) {
    if (this.over || excess <= .01) return
    this.over = true
    this.invalid = true
    this.give(rules.speeding.find(([above]) => excess > above)?.[1] ?? 'five', 'PIT SPEEDING')
  }
  private nextTask() {
    const wait = this.due?.kind === 'stop' ? this.due : this.pending.find(p => !mandatory(p))
    if (wait && !this.servedHere) {
      this.waitId = wait.id
      this.remaining = wait.kind === 'stop' ? rules.stopGo : rules.seconds[wait.kind]
      this.stage = 'PENALTY_WAIT'
    } else if (this.requested && !this.servedHere) {
      this.stage = 'PIT_SERVICE'
      this.serviceTime = rules[this.requested] + rules.variance * ((this.team * 13 + this.visits * 7) % 11) / 10
      this.repairTime = this.wingDamage>0 ? 2+Math.ceil(this.wingDamage*4) : 0
      this.serviceTime += this.repairTime
      this.remaining = this.serviceTime
    } else this.stage = 'RELEASE'
  }
  // Validate a swept interval. A visit is committed only at the nose of the divider.
  legal(d: number, side: number) {
    const s = station(d, this.length)
    const l = this.layout
    side *= l.side
    const delta = d - this.lastD
    if (this.active && delta < -.001) return false
    const divided = s >= -l.splitIn && s <= l.splitOut
    if (divided && Math.abs(side-l.divider)<1.55) return false
    if (divided && side > l.divider && !this.active)
      return s-delta < -l.splitIn && s-delta >= -l.entry && this.lastSide*l.side >= 10
    if (divided && (side>l.divider)!==this.active) return false
    if (!this.active && s>l.splitOut && s<l.exit && side>11) return false
    if (this.active && s>l.splitOut && s<l.splitOut+(l.exit-l.splitOut)*.38 && side<10) return false
    return true
  }
  step(dt: number, d: number, side: number, speed: number, traffic: Context = {},load?:Load) {
    this.water = Math.min(1,Math.max(0,load?.wet ?? this.water))
    this.localWater=unit(load?.localWater??this.water)
    this.thermalStep(dt,speed,load)
    this.wearStep(d,speed,load)
    const prev = this.lastD, oldSide = this.lastSide, prevSpeed = this.previousSpeed
    const s = station(d, this.length), last = prev - (d - s)
    this.warning = ''
    this.noteTime = Math.max(0, this.noteTime - dt)
    if (!this.noteTime) this.note = ''
    this.lastD = d
    this.lastSide = side
    this.previousSpeed = speed
    const l=this.layout
    if (last < -l.splitIn && s >= -l.splitIn && s <= l.splitOut && side*l.side > l.divider) {
      this.stage = 'PIT_ENTRY'
      this.visits++
      this.invalid = this.over = this.released = this.servedHere = false
      this.stopped = this.serviceTime = this.remaining = 0
      this.visitId = this.special?.id ?? 0
      if (this.visitId) this.requested = null
      if (last < -l.entry || oldSide*l.side < 10) this.violation('ILLEGAL ENTRY')
    }
    if (s < -l.entry || s > l.exit) this.lineFault = false
    this.highLap = Math.max(this.highLap, Math.floor(d / this.length) + 1)
    if (rules.disqualify && this.pending.some(p => mandatory(p) && !p.late &&
      p.id !== this.visitId && this.highLap - p.lap > rules.crossings)) this.dsq = true
    if (!this.active) return
    if (d < prev - .15) this.violation('NO REVERSING')
    if (s >= l.exit || (s >= l.splitOut+(l.exit-l.splitOut)*.5 && side*l.side < 9)) {
      if (this.due?.kind === 'stop' && !this.servedHere) this.invalid = true
      if (this.due && this.invalid) this.give(rules.invalid, 'INVALID PENALTY PASS')
      if (this.due && !this.invalid && (this.due.kind === 'drive' || this.servedHere)) {
        this.due.served = true
        this.notify('PENALTY SERVED')
      }
      this.stage = 'RACING'
      this.visitId = 0
      if (rules.disqualify && this.pending.some(p => mandatory(p) && !p.late &&
        this.highLap - p.lap > rules.crossings)) this.dsq = true
      this.requested = null
      this.limited = this.released = this.servedHere = false
      return
    }
    this.limited = s >= -l.limitIn && s < l.limitOut
    if (!this.limited) {
      if (s >= l.limitOut) this.stage = 'PIT_EXIT'
      if (traffic.traffic && s > l.limitOut) this.warning = l.side>0 ? 'TRAFFIC · HOLD RIGHT' : 'TRAFFIC · HOLD LEFT'
      return
    }
    const entering = last < -l.limitIn
    const fraction = entering ? (-l.limitIn - last) / (s - last) : 1
    const excess = Math.max(speed, prevSpeed + (speed - prevSpeed) * fraction) * 3.6 - this.limit
    this.speeding(excess)
    if (this.due?.kind === 'drive') {
      this.stage = 'PIT_LIMITED'
      if (speed < .15 && !traffic.blocked) this.invalid = true
      if (this.invalid) this.warning = 'INVALID DRIVE-THROUGH'
      return
    }
    if (this.locked) {
      if (!this.stoppedAtBox || speed > .12 || Math.abs(d - this.startStop) > .14) {
        this.stage = 'APPROACHING_BOX'
        this.stopped = this.remaining = 0
        this.give(rules.invalid, 'STOP INTERRUPTED')
        return
      }
      this.stopped += dt
      if (this.stage === 'STOPPED') this.nextTask()
      if (this.stage === 'PENALTY_WAIT' || this.stage === 'PIT_SERVICE') {
        this.remaining = Math.max(0, this.remaining - dt)
        if (this.remaining > 1e-7) return
        this.remaining = 0
        if (this.stage === 'PENALTY_WAIT') {
          const fine = this.penalties[this.waitId - 1]
          if (fine.kind === 'stop') this.servedHere = true
          else fine.served = true
          this.nextTask()
          return
        }
        this.compound = this.requested!
        this.wear = this.baldDistance = this.wingDamage = 0
        this.temperature = rubber[this.compound].temp-21
        this.puncture = false
        this.changes++
        this.requested = null
        this.servedHere = true
        this.stage = 'RELEASE'
      }
      if (this.stage === 'RELEASE') {
        if (traffic.unsafe) { this.warning = 'UNSAFE RELEASE · HOLD'; return }
        this.released = true
        this.stage = 'PIT_LIMITED'
        this.notify('PIT RELEASED')
      }
      return
    }
    this.stage = 'PIT_LIMITED'
    if (this.released && traffic.unsafe) this.warning = 'UNSAFE RELEASE · HOLD'
    if (this.released && (oldSide*l.side-19.4)*l.garage>=0 && (side*l.side-19.4)*l.garage<0) {
      if (traffic.unsafe) this.give(rules.unsafe, 'UNSAFE RELEASE')
      this.released = false
    }
    if (!this.needsBox) return
    if (this.gap < -1.6) { this.warning = 'BOX MISSED · CONTINUE'; return }
    if (this.gap <= 45) this.stage = 'APPROACHING_BOX'
    if (traffic.blocked) { this.warning = 'BOX OCCUPIED'; return }
    if (this.stoppedAtBox && speed <= .001) {
      this.startStop = d
      this.stage = 'STOPPED'
    } else if (speed < .2 && (side*l.side-19.4)*l.garage>0) this.warning = 'WRONG BOX'
  }
}
