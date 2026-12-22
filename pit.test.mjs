import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Texture } from 'three'
import R from '@dimforge/rapier3d-compat'
import { circuits, Progress } from './race.ts'
import { PitRun,surroundings } from './pit.ts'
import { lane,pathSide,station,teams,opening,boxAt } from './pit-rules.ts'
import { PitDriver,guidePit } from './pit-drive.ts'
import { buildPitLane } from './pit-scene.ts'
import { backfill } from './pit-grid.ts'
import { PitAuthority } from './pit-authority.ts'

const dt = 1/60
function enter(p,speed=15) {
  for (let s=-141;s<=-74;s++) {
    assert.ok(p.legal(p.length+s,pathSide(s)))
    p.step(dt,p.length+s,pathSide(s),speed)
  }
}
function exit(p) {
  for (let s=Math.floor(p.s)+1;s<=140;s++) p.step(dt,p.length+s,pathSide(s),15)
}
const hold = (p,n=1,context={}) => {
  for (let i=0;i<n;i++) p.step(dt,p.length+p.box,lane.bay,0,context)
}
const fresh = (laps=8,team=7)=>new PitRun('monza',5000,laps,team)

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
  b.step(dt,5000+boxAt(6),lane.bay,0)
  assert.equal(b.warning,'WRONG BOX')
  hold(b,30,{blocked:true})
  assert.ok(!b.locked)
  assert.equal(b.warning,'BOX OCCUPIED')
  const me={d:5019,side:21.8,team:7}
  const field = [me,{d:5019,side:21.8,pace:0,held:true},{d:5009,side:17,pace:20}]
  assert.equal(surroundings(me,field,5000).unsafe,true)
  assert.equal(surroundings(me,field,5000).blocked,true)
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
  p.step(dt,p.lastD+.2,lane.bay,1)
  assert.ok(p.special)
  assert.equal(p.remaining,0)
  p.finish()
  assert.ok(p.dsq)
})
test('all teams use a continuous AI route and complete a service across the timing line',()=>{
  for (const [team] of teams.entries()) {
    const driver=new PitDriver('monaco',5000,3,team,0)
    const car={d:4659,pace:88,side:-4,finish:0}
    const p=driver.run
    for(let k=0;k<2000 && car.d<5170;k++){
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
  for(let d=1;d<c.length-140;d++) assert.ok(move(d,7,30))
  for(let i=-140;i<0;i++) for(let j=0;j<2;j++) assert.ok(move(i+j/2,pathSide(i+j/2,0),16))
  assert.ok(move(0,lane.bay))
  assert.ok(move(0,lane.bay))
  assert.ok(a.run.locked)
  assert.ok(!move(.5,lane.bay,10))
  assert.ok(move(0,lane.bay))
  const left=a.run.remaining
  assert.ok(left>9.9)
  a.resume(now+=20000)
  move(0,lane.bay)
  assert.equal(a.run.remaining,left)
  for(let i=0;i<280;i++) move(0,lane.bay)
  assert.equal(a.run.compound,'standard')
  assert.ok(a.run.pending.length)
  for(let i=0;i<110;i++) move(0,lane.bay)
  assert.equal(a.run.pending.length,0)
  assert.equal(a.run.compound,'wet')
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

test('Rapier enters, stops, changes tyres and rejoins all circuits without resets',async()=>{
  await R.init()
  for(const [idx,c] of circuits.entries()){
    const physics=new R.World({x:0,y:0,z:0})
    physics.timestep=dt
    const walls=[], track = new Group()
    buildPitLane(c,track,()=>{},()=>new Texture(),walls)
    for(let i=0;i<c.count;i++){
      const d=i*c.length/c.count, s=station(d,c.length)
      if(Math.abs(s)<180 && !opening(s)) walls.push({p:c.point(s,12.45)})
    }
    const barrier=physics.createRigidBody(R.RigidBodyDesc.fixed())
    for(const {p} of walls) physics.createCollider(R.ColliderDesc.ball(1.17).setTranslation(p.x,0,p.z),barrier)
    const progress=new Progress(c,2)
    progress.distance=c.length-168
    const p=c.point(-168,6), run=new PitRun(c.id,c.length,2,idx%11)
    run.request('soft')
    const body=physics.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,0,p.z).lockRotations().setCcdEnabled(true))
    physics.createCollider(R.ColliderDesc.ball(1.16),body)
    let v=43, angle=c.yaw(-168)
    for(let k=0;k<1800 && progress.distance<c.length+135;k++){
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
    assert.ok(progress.distance>c.length+130,debug)
    assert.equal(progress.lap,2)
  }
})
