import { compounds,tyreCode,tyreName,type Tyre } from './tyres.ts'
import { labels, teams, rules } from './pit-rules.ts'
import { tyreWarning, tyreCritical, type PitRun } from './pit.ts'

const byId = (id: string) => document.getElementById(id)!
const zhLabels: typeof labels = { five: '罚时 5 秒', ten: '罚时 10 秒', drive: '通过维修道', stop: '停车处罚 10 秒' }
const translations: Record<string,string> = {
  'PIT RELEASED':'安全放车', 'BOX MISSED · CONTINUE':'已错过车位，继续行驶',
  'PIT SPEEDING':'维修道超速', 'UNSAFE RELEASE · HOLD':'暂缓放车 · 注意来车',
  'UNSAFE RELEASE':'不安全放车', 'TRAFFIC · HOLD LEFT':'有来车，保持靠左', 'TRAFFIC · HOLD RIGHT':'有来车 · 保持靠右',
  'BOX OCCUPIED':'车位占用', 'WRONG BOX':'车位错误', 'INVALID DRIVE-THROUGH':'通过维修道处罚未完成',
  'STOP INTERRUPTED':'停车中断', 'PENALTY SERVED':'处罚已执行', 'ILLEGAL ENTRY':'违规进站',
  'PIT LINE':'越过维修区边界', 'NO REVERSING':'禁止倒车', 'TRACK LIMITS':'赛道限制',
  'PASS UNDER YELLOW':'禁超期间超车', 'JUMP START':'抢跑', 'INVALID PENALTY PASS':'未按规定执行处罚',
}
function line(id:string, value:string) {
  const el = byId(id)
  if (el.textContent !== value) el.textContent = value
  el.hidden = !value
}
// Reuse the existing pit bar and button sizing on narrow screens.
const buttonId = (t:Tyre) => 'pit'+t[0].toUpperCase()+t.slice(1)
export function setupTyres(choose:(t:Tyre)=>void){
  const bar=byId('f1PitBar')
  for(const t of compounds){
    let button=byId(buttonId(t))
    if(!button){
      button=document.createElement('button')
      button.id=buttonId(t)
      bar.insertBefore(button,byId('pitWet'))
    }
    button.onclick=()=>choose(t)
  }
}
export function pitHUD(run:PitRun, race:boolean, zh:boolean, auto:boolean, manual:boolean, key:string, flag='') {
  const say = (en:string, cn:string) => zh ? cn : en
  const translate = (v:string) => zh ? translations[v] ?? v : v
  const limit = run.limit + ' km/h'
  const active = (auto && run.limited) || manual
  const committed = run.active || !!run.special || !!run.requested
  const l = run.layout
  const near = run.s < -l.splitIn && run.s >= -l.entry-(run.requested ? 740 : 220)
  const health=byId('tyreHealth')
  health.hidden=!race
  if(race){
    const life=run.life
    const level=run.puncture || life<=tyreCritical?'critical':life<=tyreWarning?'low':'good'
    if(health.dataset.level!==level) health.dataset.level=level
    line('tyreLife',say('LIFE ','剩余 ')+life+'%')
    line('tyreWear',Math.round(run.temperature)+'°C · '+say('WEAR ','磨损 ')+(100-life)+'%')
    const fill=byId('tyreFill')
    if(fill.style.width!==life+'%') fill.style.width=life+'%'
    let plan=''
    const change = run.weatherChange
    if (!run.active && !run.special && change && run.requested !== change) {
      const staying = !run.canBoxThisLap || run.declinedLap === run.highLap
      plan = staying ? say('LOW GRIP · LIFT','抓地力低 · 收油') : say('FIT ','建议换')+tyreName(run.recommended,zh)
    } else if(!run.active && !run.special && !run.requested && run.laps>1){
      if(run.canBoxThisLap && run.declinedLap===run.highLap) plan=say('STAY OUT · MANUAL PIT','已取消 · 可手动进站')
      else if (run.canBoxThisLap && life<=tyreWarning) plan=say('BOX THIS LAP','本圈换胎')
      else if (life<=tyreWarning) plan=say('LOW GRIP','抓地力下降')
      else if (!run.changes && run.canBoxThisLap) plan=say('AUTO PIT · LAP ','自动进站 · 第 ')+Math.max(run.highLap,run.stopLap)+(zh?' 圈':'')
      else if (run.changes) plan=say('STOPS · ','已换胎 ')+run.changes+(zh?' 次':'')
    }
    if(!run.active) {
      if (run.heat>18) plan=say('HOT · COOL TYRES','过热 · 减速降温')
      if (run.heat< -24) plan=say('COLD · LOW GRIP','低温 · 注意抓地力')
      if (run.safetyStop && run.canBoxThisLap && !run.requested && run.declinedLap!==run.highLap) plan=say('PIT WINDOW','进站好时机')
      if (run.wingDamage>0) plan=say('WING DAMAGE ','前翼受损 ')+Math.round(run.wingDamage*100)+'%'
      if (run.puncture) plan=say('PUNCTURE · SLOW','爆胎 · 减速')
    }
    line('tyrePlan',plan)
    const language = zh ? 'zh' : 'en'
    if (health.dataset.tips !== language) {
      health.dataset.tips = language
      for(const t of compounds) {
        const button=byId(buttonId(t))
        const name=tyreName(t,zh)
        button.title=name
        button.setAttribute('aria-label',name)
      }
      byId('pitSoft').title=say('Faster in the dry · 32% more wear · poor in rain','干地更快 · 干地磨损增加 32% · 积水易滑')
      byId('pitWet').title=say('Better in standing water · fast wear in the dry','积水路面更稳 · 干地加速磨损')
    }
  }
  const can = race && !run.requested && run.canChoose && (run.highLap < run.laps || run.active)
  for(const t of compounds) {
    const button=byId(buttonId(t))
    if(button.textContent!==tyreCode(t)) button.textContent=tyreCode(t)
    button.hidden=!can
  }
  byId('pitCancel').hidden = !run.requested || run.locked || !!run.special
  line('pitLimiter', (auto ? say('AUTO','自动') : (manual ? say('ON','开') : say('OFF','关'))) + ' · ' + run.limit)
  byId('pitLimiter').title = say('Automatic / manual limiter · Toggle with ', '自动或手动限速 · 切换键 ') + key
  byId('pitLimiter').setAttribute('aria-pressed', String(active))
  line('f1PitState', run.requested && !run.locked ? say('BOX ', '换') +
    tyreName(run.requested,zh) : '')
  const pending = run.due ?? run.special ?? run.pending[0]
  const penalty = pending ? (zh ? zhLabels : labels)[pending.kind] +
    (pending === run.special && !run.active ? pending.late ? ' · +' + rules.seconds[pending.kind] + 's' :
     say(' · BY L',' · 最迟第 ') + (pending.lap+rules.crossings) + (zh?' 圈':'') : '') : ''
  line('pitFine',penalty)
  const tyreTime=run.serviceTime-run.repairTime
  const status = {
    RACING: near ? say('PIT ENTRY','进站') + (l.side>0?' ↗ ':' ↖ ') + Math.max(0,Math.round(-l.entry-run.s)) + ' m' : '',
    PIT_ENTRY: say('PIT ENTRY','进入维修道'),
    PIT_LIMITED: run.due?.kind === 'drive' ? say('DRIVE THROUGH','通过维修道') : '',
    APPROACHING_BOX: run.gap <= 2 ? say('STOP','停车') : say('APPROACH','靠近车位'),
    STOPPED: say('STOPPED','已停车'),
    PENALTY_WAIT: say('PENALTY','罚时'),
    PIT_SERVICE: run.remaining>tyreTime ? say('FRONT WING','更换前翼') : run.remaining>tyreTime*.8 ? say('WHEEL GUNS','松开轮毂螺母') :
      run.remaining>tyreTime*.37 ? say('TYRE CHANGE','正在换胎') :
      run.remaining>tyreTime*.13 ? say('LOCK WHEELS','锁紧螺母') : say('JACKS DOWN','落车'),
    RELEASE: say('HOLD','等待放车'),
    PIT_EXIT: say('PIT EXIT','出站')+(l.side>0?' ↖':' ↗'),
  }[run.stage]
  const box = committed && !run.locked && run.needsBox ?
    ' · ' + teams[run.team] + ' ' + String(run.team+1).padStart(2,'0') : ''
  const dist = run.active && run.needsBox && !run.locked && run.gap > 0 ? ' · ' + Math.ceil(run.gap) + ' m' : ''
  const timer = run.stage==='PENALTY_WAIT' || run.stage==='PIT_SERVICE' ? ' · ' + (Math.ceil(run.remaining*10)/10).toFixed(1) + 's' : ''
  line('pitStage', (status + box + dist + timer).replace(/^ · /,''))
  line('pitSpeed', active ? say('PIT LIMITER ACTIVE','限速已开启') + ' · ' + limit :
    run.limited || near || run.stage === 'PIT_ENTRY' ? say('LIMIT','限速') + ' · ' + limit : '')
  const notice = run.note.split(' · ')[0]
  line('pitNotice', (flag || translate(run.warning || notice)) + (run.stopped && run.active ?
    '  ' + say('STOP ', '停车 ') + run.stopped.toFixed(1) + 's' : ''))
  byId('pitNotice').classList.toggle('danger',!!run.warning || !!flag)
  byId('f1Hud').classList.toggle('inPit',run.active)
}
