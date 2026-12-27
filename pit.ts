import { boxAt, pitLayout, type PitLayout, labels, pitLimit, rules, station, type Sanction } from './pit-rules.ts'

export type Tyre = 'soft' | 'wet'
export type Compound = Tyre | 'standard'
// Arcade calibration. The gap between thresholds prevents repeated box calls
// when the rain fluctuates or the racing line is still drying.
export const wetCrossover = .5, dryCrossover = .22
export const gridTyre = (water: number): Compound => water >= wetCrossover ? 'wet' : 'standard'
const ramp = (v: number) => {
  const x = Math.max(0, Math.min(1, v))
  return x*x*(3-2*x)
}
export type PitStage = 'RACING' | 'PIT_ENTRY' | 'PIT_LIMITED' | 'APPROACHING_BOX' | 'STOPPED'
  | 'PENALTY_WAIT' | 'PIT_SERVICE' | 'RELEASE' | 'PIT_EXIT'
export type Penalty = { id: number; kind: Sanction; lap: number; late: boolean; served: boolean }
export type Traffic = { d: number; side: number; pace: number; team: number; held: boolean; merging?:boolean }
export type Load = { steer?:number; brake?:boolean; wet?:number }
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
  compound: Compound = 'standard'
  water = 0
  private changeFor(set: Compound): Tyre | null {
    if (set === 'wet') return this.water <= dryCrossover ? 'soft' : null
    return this.water >= wetCrossover ? 'wet' : null
  }
  get weatherChange() { return this.changeFor(this.compound) }
  get recommended(): Tyre {
    // Hold a booked set through marginal conditions until the opposite crossover.
    const plan = this.requested ?? this.compound
    return this.changeFor(plan) ?? (plan === 'wet' ? 'wet' : 'soft')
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
    return this.canBoxThisLap && (!!this.weatherChange || this.life<=tyreWarning || (!this.changes && this.highLap>=this.stopLap))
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
    const wet=this.water
    const pace=Math.min(1,speed/90)
    const stress=.88+.22*pace*pace+.14*Math.min(1,Math.abs(load?.steer??0))*pace+
      (load?.brake ? .16*pace : 0)
    // Hot slicks trade stint length for pace. Wets shed tread rapidly
    // without cooling water, even when the sky still looks overcast.
    const rubber = this.compound === 'wet' ? .89 + .86 * (1-ramp(wet/.54))
      : this.compound === 'soft' ? 1.32 + .16 * wet : 1
    // Arcade scaling: the opening set reaches its window around mid-race.
    const rate=this.laps===1 ? 24 : 72/this.stopLap
    this.wear=Math.min(100,this.wear+rate*stress*rubber*travel/this.length)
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
    const water = ramp((wet - .16) / .84)
    const base = this.compound === 'wet' ? .84 + .38 * ramp(wet/.79)
      : this.compound === 'soft' ? 1.095 - .65 * water : 1 - .48 * water
    return base * (1 - .32 * this.degradation)
  }
  // Standing water lifts slicks progressively at speed. No random steering kicks.
  aquaplaning(wet: number, speed: number) {
    if (this.compound === 'wet') return 0
    return ramp((wet-.39)/.53) * ramp((speed-24)/44) * (.78 + .22*this.degradation)
  }
  // Signed change in unboosted cruising speed (m/s), separate from DRS.
  paceBonus(wet: number) {
    const delta = this.compound === 'wet' ? -4.5 + 3.5*ramp(wet/.65)
      : (this.compound === 'soft' ? 2.1 : 0) - (this.compound === 'soft' ? 15 : 11)*ramp((wet-.18)/.82)
    return delta - 4.5*this.degradation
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
        this.wear = 0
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
