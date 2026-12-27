import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Texture,Vector3 } from 'three'
import R from '@dimforge/rapier3d-compat'
import { circuits, Progress, tunes } from './race.ts'
import { Handling } from './handling.ts'
import { Weather } from './weather.ts'
import { createCrews } from './pit-crew.ts'
import { servicePose, cornerPose, timing } from './pit-sequence.ts'
import { createPitAudio, renderTool } from './pit-audio.ts'
import { layouts } from './pit-rules.ts'
import { PitRun,surroundings } from './pit.ts'
import { pitLayout,pathSide,station,teams,opening,boxAt } from './pit-rules.ts'
import { PitDriver,guidePit } from './pit-drive.ts'
import { buildPitLane } from './pit-scene.ts'
import { backfill } from './pit-grid.ts'
import { RaceControl } from './raceControl.ts'
import { PitAuthority } from './pit-authority.ts'

import {compounds,rubber,heatLoss,wearFactor,tyreGrip} from './tyres.ts'
import {strip,waterAt} from './surface.ts'
import {Stewards,PassingOrder} from './stewards.ts'
import {prepare,report} from './strategy.ts'
import {defaults,readBindings} from './bindings.ts'
import {setupTyres,pitHUD} from './pit-hud.ts'

const dt = 1/60
function enter(p,speed=15) {
  for (let s=-p.layout.entry-3;s<=-p.layout.limitIn+2;s++) {
    assert.ok(p.legal(p.length+s,pathSide(s,p.layout)))
    p.step(dt,p.length+s,pathSide(s,p.layout),speed)
  }
}
function exit(p) {
  for (let s=Math.floor(p.s)+1;s<=p.layout.exit+1;s++) p.step(dt,p.length+s,pathSide(s,p.layout),15)
}
const hold = (p,n=1,context={}) => {
  for (let i=0;i<n;i++) p.step(dt,p.length+p.box,p.layout.bay*p.layout.side,0,context)
}
const fresh = (laps=8,team=7)=>new PitRun('monza',5000,laps,team)

test('wet starts match on the grid, in a sprint and on the server',()=>{
  const c=circuits[1], race=new RaceControl()
  race.setLaps(1)
  race.begin(c,'rain',.91,true,true,1)
  assert.equal(race.pits.compound,'wet')
  assert.equal(new PitAuthority(c,3,6,0,0,.91).run.compound,'wet')
  assert.ok(backfill(c,4,1,2,6).cars.every(car=>car.driver.run.compound==='wet'))
  assert.equal(new PitRun(c.id,c.length,4,0,.25).compound,'inter')
  race.pits.step(dt,c.length-650,0,65,{}, {wet:0})
  assert.equal(race.pits.autoBox,false)
})

test('a storm lasts through a pit window and water remains after rain eases',()=>{
  const sky=new Weather(()=>.58)
  sky.reset(9,5000)
  const client=new Weather(()=>.01)
  client.reset(9,5000)
  for(let i=0;i<185;i++){
    client.sync(sky.segment,sky.air,sky.wet)
    for(let t=0;t<60;t++){
      sky.advance(dt)
      client.advance(dt)
    }
    if(client.segment===sky.segment) assert.ok(Math.abs(client.wet-sky.wet)<1e-6)
    if(i===100) assert.ok(sky.wet>.9)
    if(i===156) assert.ok(sky.wet>.5 && sky.air.rain<.25)
  }
  assert.ok(sky.wet<.22)
  const room=backfill(circuits[0],4,1,0,9)
  room.tick(dt,dt,[])
  assert.equal(room.front.wet,room.wet)
})

test('surface calls override the halfway window, respect a cancellation and allow a second stop',()=>{
  const p=fresh()
  const sample=(wet,d=4250)=>p.step(dt,d,0,70,{}, {wet})
  sample(.23)
  assert.ok(!p.autoBox)
  sample(.56)
  assert.ok(p.autoBox && p.life===100)
  p.request(p.recommended)
  sample(.47)
  assert.equal(p.recommended,'wet')
  p.request(null)
  sample(.55)
  assert.ok(!p.autoBox)
  p.changes=1
  p.compound='wet'
  sample(.44,9250)
  assert.equal(p.weatherChange,null)
  sample(.15,9251)
  assert.ok(p.autoBox)
  assert.equal(p.recommended,'hard')
  const driver=new PitDriver('monza',5000,8,0,1)
  driver.run.changes=1
  driver.run.compound='wet'
  const car={d:10000-driver.run.layout.entry-150,side:0,pace:65,team:0,held:false}
  driver.tick(car,car,[car],dt,.14,100)
  assert.equal(driver.run.requested,'hard')
})

test('fresh slicks gain dry pace but slide and brake much worse in standing water',()=>{
  const cfg={...tunes[0],formula:true,boost:1.23}
  function drive(compound,wet,speed,turn,brake,ticks){
    const driver=new Handling(),p=fresh()
    p.compound=compound
    let v={angle:0,x:0,z:-speed},metres=0,slip=0
    for(let i=0;i<ticks;i++){
      const waterSlip=p.aquaplaning(wet,Math.hypot(v.x,v.z))
      v=driver.step(dt,cfg,v.angle,v,{turn,brake,throttle:!brake,handbrake:false,nitro:false},
        {angle:0,offset:0},undefined,wet,p.grip(wet),p.paceBonus(wet),waterSlip)
      metres+=Math.max(0,-v.z)*dt
      slip=Math.max(slip,v.slip)
      if(brake && v.z>=0) break
    }
    return {kph:-v.z*3.6,metres,slip}
  }
  const stop=tyre=>drive(tyre,1,200/3.6,0,true,600)
  const straight=tyre=>drive(tyre,0,0,0,false,1200).kph
  const bend=(tyre,speed)=>drive(tyre,1,speed,.65,false,45).slip
  const dry=straight('standard'),soft=straight('soft'),wetStop=stop('wet'),softStop=stop('soft')
  assert.ok(soft>dry+6 && straight('wet')<dry)
  assert.ok(softStop.kph<=0 && wetStop.kph<=0 && softStop.metres>wetStop.metres*1.5)
  assert.equal(softStop.slip,0)
  assert.ok(bend('soft',65)>bend('wet',65)+.5)
  assert.ok(bend('standard',65)>bend('standard',22)+.5)
})

test('each compound fits with fresh tread and follows its temperature and wear curve',()=>{
  for(const tyre of compounds){
    const p=fresh()
    p.request(tyre)
    enter(p)
    hold(p,245)
    assert.equal(p.compound,tyre)
    assert.equal(p.changes,1)
    assert.equal(p.life,100)
    assert.ok(p.temperature<rubber[tyre].temp)
    assert.equal(heatLoss(tyre,rubber[tyre].temp),0)
    assert.ok(heatLoss(tyre,35)>0 && heatLoss(tyre,135)>0)
  }
  assert.ok(wearFactor('soft',0,93)>wearFactor('standard',0,96))
  assert.ok(wearFactor('standard',0,96)>wearFactor('hard',0,101))
  assert.ok(tyreGrip('inter',.38)>tyreGrip('wet',.38))
  assert.ok(tyreGrip('wet',1)>tyreGrip('inter',1))
  const cool=fresh(),push=fresh()
  for(let i=1;i<1600;i++){
    cool.step(dt,i,0,60,{}, {wet:0})
    push.step(dt,i,0,60,{}, {wet:0,steer:1,brake:true,slip:6})
  }
  assert.ok(push.temperature>cool.temperature+30 && push.wear>1.5*cool.wear)
  assert.ok(push.grip(0)<cool.grip(0))
})

test('impact lockout, puncture, sequential wing and tyre service preserve structural damage',()=>{
  const p=fresh()
  assert.equal(p.impact(4),false)
  assert.ok(p.impact(42))
  assert.equal(p.impact(42),false)
  assert.ok(p.puncture && p.needsRepair && p.wingDamage>0)
  const {floorDamage,engineDamage,power}=p
  assert.ok(floorDamage>0 && engineDamage>0)
  p.request('hard')
  enter(p)
  hold(p,160)
  assert.equal(p.stage,'PIT_SERVICE')
  assert.ok(p.repairTime>=2 && !servicePose(p).working && p.puncture)
  hold(p,550)
  assert.ok(p.power>power && !p.puncture && p.power<1)
  assert.equal(p.wingDamage,0)
  assert.equal(p.floorDamage,floorDamage)
  assert.equal(p.engineDamage,engineDamage)
  assert.equal(p.compound,'hard')
  const q=fresh()
  q.impact(42)
  q.give('drive','test')
  enter(q)
  exit(q)
  assert.ok(q.puncture && q.wingDamage>0)
})

test('the assist line dries first and puddles stay continuous through the timing line',()=>{
  for(const c of circuits){
    const center=strip(c)[0]
    assert.equal(waterAt(c,0,center,0,0),0)
    assert.equal(waterAt(c,0,center,.6,.1),waterAt(c,c.length,center,.6,.1))
    assert.ok(waterAt(c,-.001,center,.6,.1)<waterAt(c,0,9.8,.6,.1))
    assert.ok(waterAt(c,0,center,.6,.1)<waterAt(c,0,center,.6,.6))
  }
})

test('local yellow, blue, VSC, safety car, red hold and controlled restart',()=>{
  const c=circuits[1], f=new Stewards()
  const me={d:100,side:0,pace:45,team:0,held:false}
  const fast={...me,d:c.length+80,pace:70}
  assert.equal(f.flag(c,me,[fast]),'blue')
  f.report(130,10)
  assert.equal(f.flag(c,me,[]),'yellow')
  assert.equal(f.flag(c,{...me,d:260},[]),'green')
  f.report(106,20)
  assert.equal(f.state.phase,'vsc')
  assert.equal(f.limit(c,me,[]),35)
  f.report(100,31)
  f.advance(dt,c,[me],0,false)
  assert.equal(f.state.phase,'sc')
  assert.ok(f.state.safetyD>me.d)
  f.report(100,60)
  assert.equal(f.limit(c,me,[]),0)
  const phases=new Set()
  for(let i=0;i<2900;i++){
    f.advance(dt,c,[me],0,false)
    phases.add(f.state.phase)
  }
  assert.deepEqual([...phases],['red','sc','restart','green'])
})

test('passing penalty excludes stalled, merging and disconnected cars and only counts once',()=>{
  const me={d:100,side:0,pace:35,team:0,held:false}
  const ahead={...me,id:'b',d:120}
  const order=new PassingOrder()
  for(const exempt of [{pace:0},{merging:true},{held:true},{id:'c'}]){
    assert.equal(order.check('yellow',me,[ahead]),false)
    assert.equal(order.check('yellow',me,[{...ahead,d:90,...exempt}]),false)
  }
  assert.equal(order.check('sc',me,[ahead]),false)
  assert.equal(order.check('sc',me,[{...ahead,d:94}]),true)
  assert.equal(order.check('restart',me,[{...ahead,d:92}]),false)
  assert.equal(order.check('green',me,[ahead]),false)
})

test('server permits braking during VSC but rejects continued speeding and red flag movement',()=>{
  const c=circuits[1],grid=backfill(c,4,1,0,2)
  const a=new PitAuthority(c,4,1,0,0)
  a.frame.speed=85
  grid.control.report(0,20)
  let d=-5,now=0
  function move(v){
    const next=d+v*.05
    const {x,z}=c.point(next,3.8)
    const ok=a.accept({...a.frame,x,z,speed:v},now+=50,[],0,grid)
    if(ok) d=next
    return ok
  }
  for(let i=1;i<=55;i++) assert.ok(move(Math.max(35,85-i*1.4)))
  assert.ok(Array.from({length:16},()=>move(90)).includes(false))
  grid.control.report(0,61)
  assert.equal(move(5),false)
  assert.equal(a.frame.speed,0)
})

test('red suspends server service and race clocks without granting reconnect credit',()=>{
  const c=circuits[1],grid=backfill(c,4,1,1,2)
  const a=new PitAuthority(c,4,1,0,0)
  const p=a.run
  p.request('soft')
  enter(p)
  hold(p,10)
  const point=c.point(p.lastD,p.lastSide)
  a.frame={...a.frame,x:point.x,z:point.z,speed:0}
  const remaining=p.remaining
  assert.ok(remaining>0)
  grid.control.report(0,60)
  for(let i=1;i<=300;i++){
    grid.tick(dt,i*dt,[])
    assert.ok(a.accept(a.frame,i*dt*1000,[],0,grid))
  }
  assert.ok(Math.abs(grid.paused-5)<.01)
  assert.equal(p.remaining,remaining)
  a.resume(11000)
  grid.control.state.phase='green'
  assert.ok(a.accept(a.frame,11020,[],0,grid))
  assert.equal(p.remaining,remaining)
})

test('forecast, damage and safety window inform bilingual radio while the driver retains control',()=>{
  const p=fresh()
  p.highLap=3
  p.lastD=14250
  p.wear=50
  prepare(p,{seconds:8,rain:1},'sc')
  assert.ok(p.safetyStop && p.autoBox)
  assert.equal(p.recommended,'wet')
  assert.match(report(p,true),/全雨胎/)
  assert.match(report(p,false),/Heavy rain/)
  p.request('hard')
  prepare(p,{seconds:2,rain:.9},'green')
  assert.equal(p.requested,'hard')
  p.impact(45)
  assert.match(report(p,true),/爆/)
})

test('existing custom controls migrate without stealing tyre or engineer keys',()=>{
  const legacy=structuredClone(defaults)
  for(const k of Object.keys(legacy)) if(k.startsWith('box')||k==='engineer') delete legacy[k]
  legacy.camera=['Digit2','KeyT']
  const b=readBindings(JSON.stringify(legacy))
  assert.deepEqual(b.camera,legacy.camera)
  const keys=Object.values(b).flat().filter(Boolean)
  assert.equal(new Set(keys).size,keys.length)
})

test('pit bar offers five unique, translated choices and locks during service',t=>{
  const nodes=new Map()
  function node(id){
    if(!nodes.has(id)) nodes.set(id,{id,dataset:{},style:{},setAttribute(k,v){this[k]=v},classList:{toggle(){}}})
    return nodes.get(id)
  }
  const old=globalThis.document
  t.after(()=>{if(!old) delete globalThis.document;else globalThis.document=old})
  const missing=new Set(['pitHard','pitStandard','pitInter'])
  node('f1PitBar').insertBefore=b=>{nodes.set(b.id,b);missing.delete(b.id)}
  globalThis.document={getElementById:id=>missing.has(id)?null:node(id),createElement:()=>node('btn'+nodes.size)}
  const picked=[],p=fresh()
  setupTyres(t=>picked.push(t))
  pitHUD(p,true,true,true,false,'B')
  const buttons=['Soft','Standard','Hard','Inter','Wet'].map(s=>node('pit'+s))
  for(const b of buttons){assert.ok(!b.hidden);b.onclick()}
  assert.deepEqual(picked,compounds)
  assert.equal(buttons[3]['aria-label'],'半雨胎')
  p.request('hard')
  enter(p)
  hold(p,10)
  pitHUD(p,true,false,true,false,'B','VSC')
  assert.ok(buttons.every(b=>b.hidden))
  assert.equal(node('pitCancel').hidden,true)
  assert.match(node('pitNotice').textContent,/VSC/)
})

test('four dynamic laps at Monza with nineteen rivals, shared garages and thunderstorm restarts',()=>{
  const c=circuits.find(c=>c.id==='monza')
  const grid=backfill(c,4,1,19,9,()=>.58)
  const phases=new Set(),sets=new Set()
  for(let i=1;i<=48000&&!grid.cars.every(v=>v.finish);i++){
    grid.tick(dt,i*dt,[])
    phases.add(grid.control.state.phase)
    for(const {driver} of grid.cars) sets.add(driver.run.compound)
  }
  for(const phase of ['red','sc','restart','green']) assert.ok(phases.has(phase))
  assert.ok(sets.has('wet') && sets.has('standard'))
  assert.ok(grid.cars.every(v=>v.finish>0 && !v.driver.run.dsq && v.driver.run.changes>=2))
})

test('wear follows pace and race distance without penalising a reset or stationary hold',()=>{
  const lap=(laps,speed,load={},compound='standard')=>{
    const p=fresh(laps)
    p.compound=compound
    for(let d=1;d<=5000;d++) p.step(dt,d,0,speed,{},load)
    return p
  }
  const slow=lap(2,25), fast=lap(2,80), pushed=lap(2,80,{steer:.5,brake:true})
  assert.ok(slow.wear<fast.wear && fast.wear<pushed.wear)
  assert.ok(fast.grip(0)>pushed.grip(0))
  assert.ok(Math.abs(lap(4,70,{},'soft').wear/lap(4,70).wear-1.32)<1e-6)
  assert.ok(lap(10,80).wear<lap(4,80).wear)
  assert.ok(lap(2,80,{wet:1},'wet').wear<lap(2,80,{wet:0},'wet').wear)
  const before=fast.wear
  for(let i=0;i<120;i++) fast.step(dt,5000,0,0)
  for(let d=4925;d<=5000;d++) fast.step(dt,d,0,80)
  assert.equal(fast.wear,before)
  for(let d=5001;d<=10000;d++) fast.step(dt,d,0,80)
  assert.equal(fast.life,0)
  assert.ok(fast.puncture && fast.grip(0)<.4 && fast.grip(0)>.1)
  assert.ok(!fast.autoBox)
})

test('one normal automatic pit window at every race length, never during qualifying or after cancel',()=>{
  const race=new RaceControl()
  race.setLaps(8)
  race.requestQualifying(true)
  race.begin(circuits[0],'qualifying',0,true,true)
  assert.ok(!race.pits.canBoxThisLap)
  for(let laps=1;laps<=20;laps++){
    const p=fresh(laps)
    let calls=0
    for(let d=0;d<laps*p.length;d+=5){
      p.step(dt,d,0,60)
      if(p.autoBox){
        assert.equal(p.highLap,Math.ceil(laps/2))
        assert.ok(p.request('soft'))
        calls++
        assert.ok(p.request(null))
        assert.ok(!p.autoBox)
        assert.ok(p.request('wet'))
        break
      }
    }
    assert.equal(calls,laps===1?0:1)
  }
  const fine=fresh(2)
  fine.give('stop','TEST')
  fine.step(dt,4400,0,70)
  assert.ok(!fine.autoBox)
})

test('only a completed tyre swap resets wear, including the unsafe release hold',()=>{
  for(const kind of ['drive','stop','five']){
    const p=fresh(2)
    for(let d=1;d<4500;d++) p.step(dt,d,0,71)
    assert.ok(p.autoBox)
    p.request('wet')
    p.give(kind,'test')
    enter(p)
    const used=p.wear
    hold(p,290)
    assert.equal(p.wear,used)
    assert.equal(p.changes,0)
    hold(p,390,{unsafe:true})
    if(kind==='five'){
      assert.equal(p.life,100)
      assert.equal(p.changes,1)
      assert.equal(p.stage,'RELEASE')
    }else{
      assert.equal(p.wear,used)
      assert.equal(p.changes,0)
    }
  }
})

test('unrequested transit, illegal divider crossings, reverse, wrong stall and occupied stall',()=>{
  const p=fresh()
  assert.equal(p.legal(18,17),false)
  assert.equal(p.legal(100,17),false)
  enter(p)
  assert.equal(p.legal(p.lastD-1,17),false)
  assert.equal(p.legal(p.lastD+1,5),false)
  hold(p)
  assert.ok(!p.locked)
  exit(p)
  assert.equal(p.compound,'standard')
  const b=fresh()
  b.request('soft')
  enter(b)
  b.step(dt,5000+boxAt(6,b.layout),b.layout.bay,0)
  assert.equal(b.warning,'WRONG BOX')
  hold(b,30,{blocked:true})
  assert.ok(!b.locked)
  assert.equal(b.warning,'BOX OCCUPIED')
  const me={d:5000+b.box,side:21.8,team:7}
  const field = [me,{d:me.d,side:21.8,pace:0,held:true},{d:me.d-10,side:17,pace:20}]
  assert.equal(surroundings(me,field,5000,b.layout).unsafe,true)
  assert.equal(surroundings(me,field,5000,b.layout).blocked,true)
})
for (const [kind,n] of [['five',5],['ten',10]]) test(kind+' must elapse before service, unsafe release held',()=>{
  const p=fresh()
  p.give(kind,'TEST')
  assert.equal(p.addition,n)
  p.request('wet')
  enter(p)
  hold(p)
  hold(p,n*60-1)
  assert.equal(p.stage,'PENALTY_WAIT')
  assert.equal(p.compound,'standard')
  assert.equal(p.request(null),false)
  hold(p)
  assert.equal(p.addition,0)
  assert.equal(p.stage,'PIT_SERVICE')
  hold(p,230,{unsafe:true})
  assert.equal(p.stage,'RELEASE')
  assert.equal(p.compound,'wet')
  hold(p)
  assert.ok(!p.locked)
  exit(p)
  assert.equal(p.finish(),0)
})
test('stop-and-go forbids service, drive-through requires continuous legal exit',()=>{
  for (const kind of ['drive','stop']) {
    const p=fresh()
    p.request('soft')
    p.give(kind,'TEST')
    enter(p)
    assert.equal(p.request('wet'),false)
    if(kind==='stop'){
      hold(p,600)
      assert.equal(p.stage,'PENALTY_WAIT')
      hold(p,2)
      assert.ok(!p.locked)
    }
    assert.equal(p.pending.length,1)
    exit(p)
    assert.equal(p.pending.length,0)
    assert.equal(p.compound,'standard')
  }
  const p=fresh()
  p.give('drive','test')
  enter(p)
  hold(p)
  exit(p)
  assert.ok(p.special)
  p.step(dt,p.length*4,0,5)
  assert.ok(p.dsq)
})
test('speed entry once, late additions, early mandatory DSQ and interrupted stop',()=>{
  for(const [extra,kind] of [[1,'five'],[6,'ten'],[16,'drive'],[31,'stop']]){
    const p=fresh(3)
    enter(p,(80+extra)/3.6)
    assert.deepEqual(p.pending.map(v=>v.kind),[kind])
    assert.equal(p.finish(),({five:5,ten:10,drive:20,stop:30})[kind])
    assert.ok(!p.dsq)
  }
  const p=fresh()
  p.give('stop','TEST')
  enter(p)
  hold(p,450)
  p.step(dt,p.lastD+.2,p.layout.bay,1)
  assert.ok(p.special)
  assert.equal(p.remaining,0)
  p.finish()
  assert.ok(p.dsq)
})
test('every team serves at its own marks on both sides, within the limit lines',()=>{
  assert.deepEqual(Object.keys(layouts).sort(),circuits.map(c=>c.id).sort())
  for(const c of circuits){
    const l=pitLayout(c.id)
    assert.ok(boxAt(0,l)>-l.limitIn+16 && boxAt(10,l)<l.limitOut-16,c.id)
    for(const [team] of teams.entries()){
      const driver=new PitDriver(c.id,c.length,3,team,0), p=driver.run
      const car={d:c.length-l.entry-155,pace:88,side:-4*l.side,finish:0}
      const name=c.id+' '+team
      let held=false
      for(let i=0;i<3000 && car.d<c.length+l.exit+32;i++){
        driver.tick(car,car,[car],dt,.7,i*dt)
        if(p.locked){
          assert.ok(Math.abs(car.side-l.side*l.bay)<1.35,name)
          assert.ok(Math.abs(p.s-boxAt(team,l))<1.6,name)
          held=true
        }
        if(p.limited) assert.ok(car.pace<=p.limit/3.6+.001,name)
      }
      assert.ok(held && !p.active && !p.addition && p.compound==='wet',name+' '+p.stage+' '+p.note)
    }
  }
})

test('garage strip and pit board agree through service and an unsafe release',()=>{
  for (const id of ['monza','monaco','baku','zandvoort']) {
    const course=circuits.find(c=>c.id===id)
    const root=new Group(), run=new PitRun(id,course.length,3,8)
    const tick=buildPitLane(course,root,()=>{},()=>new Texture(),[])
    const strip=root.getObjectByName('Garage status WIL')
    const board=root.getObjectByName('Pit release WIL')
    const check=(color)=>{
      tick(run,[3])
      assert.equal(strip.visible,!!color)
      assert.equal(board.visible,!!color)
      assert.equal(root.getObjectByName('Garage status FER').material.color.getHex(),0xff214a)
      if(color) for(const mesh of [strip,board]) assert.equal(mesh.material.color.getHex(),color)
    }
    check(0)
    run.request('soft')
    check(0xffc739)
    enter(run)
    hold(run,240,{unsafe:true})
    assert.equal(run.stage,'RELEASE')
    check(0xff214a)
    hold(run)
    check(0x38ff71)
    hold(run,1,{unsafe:true})
    check(0xff214a)
    exit(run)
    check(0)
  }
})

test('continuous wall seams share edges and garage fronts are open',()=>{
  for(const c of circuits){
    const lane=pitLayout(c.id), root=new Group(), walls=[]
    buildPitLane(c,root,()=>{},()=>new Texture(),walls)
    const attr=root.getObjectByName('Pit apron and continuous crash barrier').geometry.getAttribute('position')
    const v=i=>new Vector3().fromBufferAttribute(attr,i)
    let cursor=0,last
    for(let i=-lane.entry;i<lane.exit;i++){
      const s=i+.5
      const apron=!lane.reverse && Math.abs(s-lane.centre)<=lane.spacing*5.5+.5
      const edge=v(cursor+(apron?7:1))
      if(last && !apron && last.wall) assert.ok(last.end.equals(edge),c.id+' seam '+i)
      last={wall:!apron,end:v(cursor+2)}
      if(!apron) assert.ok(v(cursor+8).y-edge.y>.67,c.id)
      cursor+=6*((apron?2:5)+(s>=-lane.splitIn&&s<=lane.splitOut?2:1))
    }
    assert.equal(cursor,attr.count)
    assert.equal(walls.length,lane.entry+lane.exit)
  }
})

test('four independent wheel changes clear the spindle before moving along the car',()=>{
  const starts=new Set()
  for(let i=0;i<4;i++){
    let first=true
    for(let frame=0;frame<=1000;frame++){
      const t=frame/1000, c=cornerPose(t,i)
      if(c.loose && first){starts.add(t);first=false}
      if(c.loose) assert.ok(t>timing.up && t<timing.down)
      if(c.oldZ<-.15) assert.ok(c.oldX>.38)
      if(c.newZ>.15) assert.ok(c.newX>.38)
      if(c.loose) assert.ok(c.newZ-c.oldZ>.724)
      if(c.u>=timing.lock && c.u<=timing.done) assert.equal(c.push,1)
    }
  }
  assert.equal(starts.size,4)
})

test('service audio has stereo corner cues, a single drop, and no replay after mute or resync',()=>{
  const audio=createPitAudio(), heard=[]
  const ctx={
    state:'running',sampleRate:24000,
    createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
    createBufferSource:()=>({
      playbackRate:{},connect(g){this.g=g;return g},
      start(){heard.push(this.g.p.pan.value)},stop(){this.onended()},
    }),
    createGain:()=>({gain:{},connect(p){this.p=p;return p}}),
    createStereoPanner:()=>({pan:{},connect(){}}),
  }
  const p={stage:'PENALTY_WAIT',serviceTime:2.8,remaining:1}
  audio.update(p,ctx)
  assert.equal(heard.length,0)
  p.stage='PIT_SERVICE'
  function simulate(from,to,muted=false){
    for(let f=from;f<=to;f++) {
      p.remaining=(1-f/180)*p.serviceTime
      audio.update(p,muted?undefined:ctx)
    }
  }
  simulate(0,180)
  assert.equal(heard.length,19)
  for(const pan of [-.78,-.54,.54,.78]) assert.equal(heard.filter(x=>x===pan).length,4)
  simulate(94,180)
  assert.equal(heard.length,19)
  audio.reset()
  simulate(0,100,true)
  simulate(101,180)
  assert.equal(heard.length,29)
  audio.reset()
  simulate(152,180)
  assert.equal(heard.length,30)
  audio.silence()
  for(const name of ['jack','undo','pull','seat','lock','vent','drop']){
    const samples=renderTool(name,48000)
    assert.ok(samples.every(v=>Math.abs(v)<=1))
    assert.ok(samples.some(v=>Math.abs(v)>.15))
    assert.ok(Math.abs(samples.at(-1))<.001)
  }
})

test('crew rig leaves penalties untouched, lifts on service and restores model transforms each frame',()=>{
  const scene=new Group(),crew=createCrews(scene),group=new Group()
  group.position.set(21,2,95)
  group.rotation.y=.35
  const wheels=[]
  for(const x of [-.84,.84]) for(const z of [-1.6,1.6]){
    const w=new Group()
    w.position.set(x,.37,z)
    group.add(w)
    wheels.push(w)
  }
  const p=fresh()
  p.give('five','TEST')
  p.request('soft')
  enter(p)
  let lifted=false,removed=false
  for(let i=0;i<510;i++){
    hold(p)
    const {working,lift,t}=servicePose(p)
    crew.show({group,wheels},p)
    if(!working) assert.equal(lift,0)
    assert.equal(group.position.y,2+lift)
    for(const w of wheels) {
      const corner=(w.position.z>0?2:0)+(w.position.x>0?1:0)
      assert.equal(w.visible,!cornerPose(t,corner).loose)
    }
    if(lift) lifted=true
    if(wheels.every(w=>!w.visible)) removed=true
    for(const mesh of scene.children[0].children){
      assert.ok(mesh.count<=mesh.instanceMatrix.count,mesh.geometry.type+" "+mesh.count+"/"+mesh.instanceMatrix.count)
      if(i%20===0) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    }
    crew.clear()
    assert.ok(wheels.every(w=>w.visible))
    assert.ok(group.position.equals(new Vector3(21,2,95)))
  }
  assert.ok(lifted && removed && p.compound==='soft')
  assert.equal(scene.children.length,1)
})

test('all teams use a continuous AI route and complete a service across the timing line',()=>{
  for (const [team] of teams.entries()) {
    const driver=new PitDriver('monaco',5000,3,team,0)
    const car={d:4659,pace:88,side:-4,finish:0}
    const p=driver.run
    for(let k=0;k<2000 && car.d<5240;k++){
      const prev=car.d
      driver.tick(car,car,[car],dt,.7,k*dt)
      assert.ok(car.d-prev<=1.6)
      if(p.limited) assert.ok(car.pace<=60/3.6+.001)
    }
    assert.equal(p.compound,'wet')
    assert.equal(p.stage,'RACING')
    assert.equal(p.addition,0)
    assert.ok(car.d>=5170)
  }
})
test('server derives progress, rejects jumps, ignores forged service, pauses timer on reconnect',()=>{
  const c=circuits[3], a=new PitAuthority(c,3,11,0,0)
  let now=0
  const move=(d,side,speed=0)=>{
    const point=c.point(d,side)
    return a.accept({...a.frame,x:point.x,z:point.z,speed,d:999999,compound:'soft',served:true},now+=35,[])
  }
  assert.ok(!move(-55,17,0))
  assert.ok(move(0,3.8))
  assert.equal(a.run.compound,'standard')
  a.run.give('ten','TEST')
  a.run.request('wet')
  const lane=a.run.layout, box=a.run.box
  for(let d=1;d<c.length-lane.entry;d++) assert.ok(move(d,7,30))
  for(let i=-lane.entry;i<box;i++) for(let j=0;j<2;j++) assert.ok(move(i+j/2,pathSide(i+j/2,lane,box),16))
  const stop=()=>move(box,lane.bay)
  assert.ok(stop())
  assert.ok(stop())
  assert.ok(a.run.locked)
  assert.ok(!move(box+.5,lane.bay,10))
  assert.ok(stop())
  const left=a.run.remaining
  assert.ok(left>9.9)
  a.resume(now+=20000)
  stop()
  assert.equal(a.run.remaining,left)
  for(let i=0;i<280;i++) stop()
  assert.equal(a.run.compound,'standard')
  assert.ok(a.run.pending.length)
  for(let i=0;i<110;i++) stop()
  assert.equal(a.run.pending.length,0)
  assert.equal(a.run.compound,'wet')
})
test('a two-lap dry field completes the stop and clears the exit on every circuit',()=>{
  for(const c of circuits){
    const grid=backfill(c,2,1,21,2)
    for(let i=1;i<26000 && !grid.cars.every(v=>v.finish>0);i++) grid.tick(dt,i*dt,[])
    for(const {driver,finish} of grid.cars){
      assert.equal(driver.run.changes,1,c.id)
      assert.equal(driver.run.addition,0,c.id)
      assert.ok(finish>0 && !driver.run.active,c.id)
    }
  }
})

test('21-car wet backfill drains the queue and shares all eleven boxes without deadlocks',()=>{
  const grid=backfill(circuits[0],3,1,21,1)
  for(let i=0;i<7000;i++){
    grid.tick(dt,i*dt,[])
    const held=grid.traffic().filter(p=>p.held).map(p=>p.team)
    assert.equal(new Set(held).size,held.length)
  }
  for(const car of grid.cars){
    assert.equal(car.driver.run.compound,'wet')
    assert.equal(car.driver.run.stage,'RACING')
    assert.equal(car.driver.run.addition,0)
  }
})

test('manual limiter obeys the toggle, prevents reverse and releases outside the zone',()=>{
  const p=fresh()
  enter(p)
  const move={x:0,z:-40,angle:0}
  guidePit(p,-70,17,0,40,move,0,dt,false,false,{})
  assert.ok(-move.z>35)
  guidePit(p,-70,17,0,40,move,0,dt,false,true,{})
  assert.ok(Math.hypot(move.x,move.z)<=80/3.6+.001)
  move.z=5
  guidePit(p,-70,17,0,0,move,0,dt,true,false,{})
  assert.equal(Math.hypot(move.x,move.z),0)
  exit(p)
  move.z=-42
  guidePit(p,144,7,0,42,move,0,dt,true,false,{})
  assert.equal(move.z,-42)
})

test('the server classifies by actual crossing and applies outstanding sanctions once',()=>{
  const c=circuits[3], a=new PitAuthority(c,1,11,0,0)
  let now=0
  a.run.give('ten','TEST')
  a.run.give('drive','TEST')
  for(let i=0;i<=c.length;i+=3){
    const point=c.point(i)
    assert.ok(a.accept({...a.frame,x:point.x,z:point.z,speed:60},now+=50,[]))
  }
  if (!a.finished) {
    const p=c.point(c.length+1)
    assert.ok(a.accept({...a.frame,x:p.x,z:p.z,speed:60},now+=50,[]))
  }
  assert.equal(a.finished,now/1000+30)
  assert.equal(a.accept(a.frame,now+5000,[]),false)
  assert.equal(a.finished,now/1000+30)
})

for(const auto of [false,true]) test('Rapier enters from '+(auto?'opposite side at speed':'pit side')+', services and rejoins every circuit',async()=>{
  await R.init()
  for(const [idx,c] of circuits.entries()){
    const lane=pitLayout(c.id), start=-lane.entry-(auto?185:30)
    const physics=new R.World({x:0,y:0,z:0})
    physics.timestep=dt
    const walls=[], track = new Group()
    buildPitLane(c,track,()=>{},()=>new Texture(),walls)
    for(let i=0;i<c.count;i++){
      const d=i*c.length/c.count, s=station(d,c.length)
      if(s>=start && s<lane.exit+30 && !opening(s,lane)) walls.push({p:c.point(s,12.45*lane.side)})
    }
    const barrier=physics.createRigidBody(R.RigidBodyDesc.fixed())
    for(const {p} of walls) physics.createCollider(R.ColliderDesc.ball(1.17).setTranslation(p.x,0,p.z),barrier)
    const progress=new Progress(c,2)
    progress.distance=c.length+start
    const p=c.point(start,(auto?-7:6)*lane.side), run=new PitRun(c.id,c.length,2,idx%11)
    if(auto){
      run.step(dt,progress.distance, -7*lane.side,96)
      assert.ok(run.autoBox,c.id)
    }
    run.request('soft')
    const body=physics.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,0,p.z).lockRotations().setCcdEnabled(true))
    physics.createCollider(R.ColliderDesc.ball(1.16),body)
    let v=auto?96:43, angle=c.yaw(start)
    for(let k=0;k<3000 && progress.distance<c.length+lane.exit+8;k++){
      const pos=body.translation(), road=c.near(pos.x,pos.z,progress.distance)
      const s=station(progress.distance,c.length)
      const move={x:(v+.26)*Math.sin(angle),z:-(v+.26)*Math.cos(angle),angle}
      guidePit(run,s,road.offset,road.angle,v,move,0,dt,true,false,{})
      angle=move.angle
      body.setLinvel({x:move.x,y:0,z:move.z},true)
      physics.step()
      const q=body.translation(), n=c.near(q.x,q.z,progress.distance)
      progress.update(n.d)
      v=Math.hypot(body.linvel().x,body.linvel().z)
      assert.ok(run.legal(progress.distance,n.offset),c.id+' illegal '+s+' '+n.offset)
      run.step(dt,progress.distance,n.offset,v)
      if(run.limited) assert.ok(v*3.6<=run.limit+.01,c.id+' speeding '+v*3.6+' at '+s)
    }
    const debug=c.id+' '+run.stage+' '+run.s+' '+run.lastSide+' '+run.note
    physics.free()
    assert.equal(run.compound,'soft',debug)
    assert.equal(run.stage,'RACING',debug)
    assert.equal(run.addition,0,debug)
    assert.ok(progress.distance>c.length+lane.exit,debug)
    assert.equal(progress.lap,2)
  }
})
