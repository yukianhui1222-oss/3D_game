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
  assert.equal(new PitRun(c.id,c.length,4,0,.25).compound,'standard')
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
  sample(.49)
  assert.ok(!p.autoBox)
  sample(.51)
  assert.ok(p.autoBox && p.life===100)
  p.request(p.recommended)
  sample(.47)
  assert.equal(p.recommended,'wet')
  p.request(null)
  sample(.55)
  assert.ok(!p.autoBox)
  p.changes=1
  p.compound='wet'
  sample(.3,9250)
  assert.equal(p.weatherChange,null)
  sample(.18,9251)
  assert.ok(p.autoBox)
  assert.equal(p.recommended,'soft')
  const driver=new PitDriver('monza',5000,8,0,1)
  driver.run.changes=1
  driver.run.compound='wet'
  const car={d:10000-driver.run.layout.entry-150,side:0,pace:65,team:0,held:false}
  driver.tick(car,car,[car],dt,.14,100)
  assert.equal(driver.run.requested,'soft')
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
  assert.ok(fast.grip(0)>.6)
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
