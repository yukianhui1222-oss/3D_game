import type {Traffic} from './pit.ts'
import type {Circuit} from './race.ts'

export type Phase='green'|'yellow'|'vsc'|'sc'|'red'|'restart'
export type Control = { phase:Phase; left:number; incident:number; safetyD:number; pace:number }
export type Flag = Phase|'blue'
const order={green:0,restart:0,yellow:1,vsc:2,sc:3,red:4}
const duration={green:0,yellow:9,vsc:17,sc:32,red:10,restart:4}
const running=(v:Traffic)=>!v.done && !v.merging && !v.held && Math.abs(v.side)<10
export const calls:Record<Flag,[string,string]>={
  green:['Green flag. Back to racing.','绿旗，可以全力推进。'],
  yellow:['Yellow flag. Slow down, no overtaking.','黄旗，减速，禁止超车。'],
  blue:['Blue flag. Let the faster car through.','蓝旗，注意给后方快车让行。'],
  vsc:['Virtual safety car. Hold your position.','虚拟安全车，保持位置，不要超车。'],
  sc:['Safety car deployed. Close the gap, no passing.','安全车出动，跟上车队，禁止超车。'],
  red:['Red flag. Stop and wait for the restart.','红旗，停车等待重新发车。'],
  restart:['Restart in four seconds. Hold position.','四秒后恢复比赛，保持位置。'],
}
export const flags:Record<Flag,[string,string]>={
  green:['GREEN','绿旗'],yellow:['YELLOW','黄旗'],blue:['BLUE · YIELD','蓝旗 · 让行'],
  vsc:['VSC','虚拟安全车'],sc:['SAFETY CAR','安全车'],red:['RED · STOP','红旗 · 停车'],restart:['RESTART','恢复比赛'],
}
// One observer per driver, never shared across clients or race starts.
export class PassingOrder {
  private ahead=new Set<string|number>()
  private penalised=false
  check(flag:Flag,me:Traffic,field:Traffic[]) {
    if(flag==='green'||flag==='blue'||flag==='red'||!running(me)){
      this.ahead.clear()
      this.penalised=false
      return false
    }
    if(this.penalised) return false
    const next=new Set<string|number>()
    for(let i=0;i<field.length;i++){
      const v=field[i], key=v.id??i
      if(v===me || !running(v) || v.pace<6) continue
      const gap=v.d-me.d
      if(this.ahead.has(key) && gap< -4){
        this.penalised=true
        return true
      }
      if(gap>2 || this.ahead.has(key)) next.add(key)
    }
    this.ahead=next
    return false
  }
}
export class Stewards {
  state:Control={phase:'green',left:0,incident:0,safetyD:0,pace:0}
  private cooldown=0
  private flood=0
  private stormHeld=false
  private enter(phase:Phase) {
    this.state.phase=phase
    this.state.left=duration[phase]
    if(phase==='green') this.cooldown=4
  }
  report(d:number,impact:number) {
    if(!Number.isFinite(impact+d) || impact<9) return
    const phase=impact>=53?'red':impact>=30?'sc':impact>=17?'vsc':'yellow'
    if(order[phase]<=order[this.state.phase] || (this.cooldown>0 && impact<30)) return
    this.state.incident=d
    this.enter(phase)
  }
  advance(dt:number,course:Circuit,field:Traffic[],water:number,dynamic:boolean) {
    const s=this.state
    this.cooldown=Math.max(0,this.cooldown-dt)
    // One hold per extreme weather front. A fixed wet session is always playable.
    if(water<.86){this.flood=0;this.stormHeld=false}
    if(dynamic && water>.985 && !this.stormHeld && (this.flood+=dt)>=26){
      this.stormHeld=true
      this.enter('red')
    }
    if(s.phase==='green') return
    s.left=Math.max(0,s.left-dt)
    if(!s.left) {
      if(s.phase==='red') this.enter('sc')
      else if(s.phase==='yellow'||s.phase==='restart') this.enter('green')
      else this.enter('restart')
    }
    if(s.phase==='sc'||s.phase==='restart'){
      let leader:Traffic|undefined
      for(const v of field) if(running(v) && (!leader||v.d>leader.d)) leader=v
      const lead=leader?.d??0
      if(s.phase==='sc' && s.left>=duration.sc-dt*1.5){
        const pace=leader?.pace??0
        s.safetyD=lead+24+Math.max(0,pace-27)**2/34
        s.pace=27
      }
      if(s.phase==='sc'){
        s.pace=Math.max(15,Math.min(30,course.pace(s.safetyD+25,0),30-(s.safetyD-lead-36)*.12))
        s.safetyD=Math.max(lead+10,s.safetyD+dt*s.pace)
      }else s.safetyD+=dt*44
    }
  }
  flag(course:Circuit,me:Traffic,field:Traffic[]):Flag {
    const {phase,incident}=this.state
    if(phase==='yellow'){
      const delta=course.delta(incident,me.d)
      if(delta>=-60 && delta<=240) return 'yellow'
    } else if(phase!=='green') return phase
    if(running(me) && field.some(v=>running(v) && v.d-me.d>course.length-45 &&
        course.delta(me.d,v.d)>0 && course.delta(me.d,v.d)<45 && v.pace>me.pace+1)) return 'blue'
    return 'green'
  }
  limit(course:Circuit,me:Traffic,field:Traffic[],bot=false) {
    const s=this.state
    if(s.phase==='red') return 0
    if(!running(me)) return Infinity
    if(this.state.phase==='green' && !bot) return Infinity
    const flag=this.flag(course,me,field)
    if(flag==='green') return Infinity
    if(flag==='blue') return bot?35:Infinity
    let cap=flag==='sc'?43:flag==='restart'?32:flag==='vsc'?35:29
    if(flag==='sc') cap=Math.min(cap,s.pace+Math.max(0,s.safetyD-me.d-14)*.55)
    // Keep formation, but pass a stationary casualty or a car peeling into the pits.
    for(const v of field) {
      const gap=v.d-me.d
      if(gap<=0 || gap>65 || v.pace<6 || !running(v)) continue
      cap=Math.min(cap,Math.max(0,v.pace+.68*(gap-7)))
    }
    return cap
  }
}
