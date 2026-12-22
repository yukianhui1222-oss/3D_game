import * as T from 'three'
import type { PitRun } from './pit.ts'

type Stop = Pick<PitRun,'stage'|'serviceTime'|'remaining'|'requested'|'compound'|'team'>
type Marks = {position:T.Vector3; rotation:T.Quaternion}
type Car = {group:T.Group; wheels:T.Object3D[]}
const paint = [0x21daca,0x21419a,0xff7900,0xed172b,0xe0142a,0x008465,0xe1e3eb,0xc02d28,0x1468cc,0xff82be,0x5895ff]
const rubber=0x111318, graphite=0x222933, carbon=0x111722, silver=0xa4b1bc, white=0xf0f6fc, yellow=0xffcf36
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const ramp=(v:number,a:number,b:number)=>T.MathUtils.smoothstep(v,a,b)
const stripe=(compound:string|null)=>compound==='wet'?0x2686ff:compound==='soft'?0xf32a37:yellow

// Time is the same service clock used by the stewards. No free-running animation
// can start a tyre swap during a hold, a stop-and-go or a disconnected session.
export function servicePose(stop:Stop) {
  const working=stop.stage==='PIT_SERVICE' && stop.serviceTime>0
  const t=working ? T.MathUtils.clamp(1-stop.remaining/stop.serviceTime,0,1) : 0
  const lift=.12*(ramp(t,.03,.16)-ramp(t,.80,.91))
  return {working,t,lift,loose:working && t>=.18 && t<.65,
    reach:ramp(t,0,.09)-ramp(t,.76,.93),
    off:ramp(t,.18,.46),on:ramp(t,.42,.65)}
}

// Six instanced primitive batches per occupied box. The people are posed at
// the real hub centres, in the road tangent plane of the stopped vehicle.
function rig(parent:T.Object3D) {
  const group=new T.Group()
  group.name='Pit team'
  parent.add(group)
  const material=new T.MeshStandardMaterial({roughness:.69,metalness:.08})
  function batch(geometry:T.BufferGeometry,capacity:number) {
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const sphere=batch(new T.SphereGeometry(.5,12,8),400)
  const block=batch(new T.BoxGeometry(),200)
  const tube=batch(new T.CylinderGeometry(.5,.5,1,10),480)
  const tread=batch(new T.CylinderGeometry(.5,.5,1,28).rotateZ(Math.PI/2),80)
  const ring=batch(new T.TorusGeometry(.45,.022,5,32).rotateY(Math.PI/2),24)
  const shade=batch(new T.CircleGeometry(.5,16).rotateX(-Math.PI/2),40)
  const batches=[sphere,block,tube,tread,ring,shade]
  const tmp=new T.Object3D(), col=new T.Color(), up=vec(0,1,0)
  function shape(mesh:T.InstancedMesh,p:T.Vector3,w:number,h:number,d:number,tint:number,q?:T.Quaternion){
    tmp.position.copy(p)
    tmp.scale.set(w,h,d)
    if(q) tmp.quaternion.copy(q)
    else tmp.quaternion.identity()
    tmp.updateMatrix()
    mesh.setMatrixAt(mesh.count,tmp.matrix)
    mesh.setColorAt(mesh.count++,col.setHex(tint))
  }
  function rod(a:T.Vector3,b:T.Vector3,w:number,c:number) {
    const axis=b.clone().sub(a)
    const h=axis.length()
    if(h<.001) return
    shape(tube,a.clone().lerp(b,.5),w,h,w,c,tmp.quaternion.setFromUnitVectors(up,axis.normalize()))
  }
  let suit=carbon, trim=white
  function person(x:number,z:number,fx:number,fz:number,crouch:number,hands:T.Vector3[],leader=false){
    const q=new T.Quaternion().setFromAxisAngle(up,Math.atan2(fx,fz))
    const at=(u:number,h:number,v:number)=>vec(x+fz*u+fx*v,h,z-fx*u+fz*v)
    const hipH=.92-.50*crouch, reach=.12+.17*crouch
    const pelvis=at(0,hipH,0), chest=at(0,hipH+.42-.09*crouch,reach)
    shape(shade,at(0,.037,0),.69,1,.63,0x30353d)
    shape(sphere,pelvis,.39,.28,.32,suit,q)
    rod(pelvis,chest,.345,suit)
    rod(pelvis.clone().lerp(chest,.14),pelvis.clone().lerp(chest,.25),.36,carbon)
    shape(sphere,chest,.49,.3,.33,suit,q)
    shape(block,at(0,chest.y-.04,reach-.162),.29,.098,.023,trim,q)
    shape(block,at(0,chest.y-.049,reach-.178),.19,.027,.012,white,q)
    const head=at(0,chest.y+.263,reach+.08)
    rod(chest,head,.177,carbon)
    shape(block,at(0,chest.y-.045,reach+.174),.32,.071,.022,trim,q)
    shape(block,at(0,chest.y-.044,reach+.189),.18,.029,.019,white,q)
    shape(sphere,head,.315,.338,.35,leader?yellow:trim,q)
    shape(sphere,head.clone().add(vec(fx*.056,.006,fz*.056)),.306,.145,.292,0x081422,q)
    shape(sphere,head.clone().add(vec(fx*.072,.042,fz*.072)),.261,.022,.26,0x6489a1,q)
    shape(sphere,head.clone().add(vec(fx*.058,-.084,fz*.058)),.279,.097,.276,leader?yellow:trim,q)
    for(const k of [-1,1]){
      shape(sphere,at(k*.153,head.y-.023,reach+.066),.048,.116,.102,carbon,q)
      shape(sphere,at(k*.168,head.y-.023,reach+.066),.031,.078,.078,silver,q)
      const hip=at(.103*k,hipH,0)
      const knee=at(.158*k,.47-(k<0?.35:.05)*crouch,.095+.27*crouch)
      const ankle=at(.155*k,.114,k<0?-.16-.21*crouch:.14+.11*crouch)
      rod(hip,knee,.192,suit)
      shape(sphere,knee,.19,.2,.195,graphite)
      rod(knee,ankle,.146,suit)
      shape(sphere,ankle.clone().add(vec(.065*fx,-.01,.065*fz)),.17,.149,.327,carbon,q)
      shape(sphere,ankle.clone().add(vec(.101*fx,-.043,.101*fz)),.157,.045,.269,graphite,q)
      const shoulder=at(.196*k,chest.y,reach)
      const hand=hands[k<0?0:1]
      const elbow=shoulder.clone().lerp(hand,.48).add(vec(fz*k*.086,-.115,-fx*k*.086))
      rod(shoulder,elbow,.136,suit)
      rod(shoulder,shoulder.clone().lerp(elbow,.32),.145,trim)
      shape(sphere,elbow,.132,.14,.132,graphite)
      rod(elbow,hand,.116,suit)
      rod(elbow.clone().lerp(hand,.79),hand,.122,trim)
      shape(sphere,hand,.139,.147,.148,carbon)
    }
  }
  function wheel(p:T.Vector3,width:number,color:number){
    shape(tread,p,width,.724,.724,rubber)
    for(const side of [-1,1]){
      const pos=p.clone()
      pos.x+=side*(width/2+.003)
      shape(tread,pos,.021,.472,.472,graphite)
      shape(ring,pos,.64,.64,.64,color)
      pos.x+=side*.014
      shape(tread,pos,.025,.127,.127,silver)
      pos.x+=side*.015
      shape(tread,pos,.016,.089,.089,carbon)
    }
    shape(shade,vec(p.x,.04,p.z),width+.08,1,.51,0x30343b)
  }
  function pose(car:Car,stop:Stop,marks?:Marks) {
    for(const b of batches) b.count=0
    group.visible=true
    group.position.copy(marks?.position??car.group.position)
    group.quaternion.copy(marks?.rotation??car.group.quaternion)
    trim=paint[stop.team]
    suit=[0,1,4,6,9].includes(stop.team)?0x182131:trim
    const {working,t,lift,loose,reach,off,on}=marks ? servicePose({...stop,stage:'RACING'}) : servicePose(stop)
    const standby=1-reach
    car.group.updateWorldMatrix(true,false)
    const hubs=car.wheels.slice(0,4).map(w=>car.group.worldToLocal(w.getWorldPosition(new T.Vector3())))
    for(const hub of hubs){
      const k=Math.sign(hub.x)||1, z=hub.z
      const x=Math.abs(hub.x), y=hub.y+lift
      const width=z<0?.32:.39
      const at=(dx:number,dy=0,dz=0)=>vec(k*(x+dx),y+dy,z+dz)
      // Old set goes rearward. The new wheel stays clear of the spindle
      // until the outgoing wheel has passed the gun operator.
      const old=at(.51*ramp(t,.18,.32)+off*.31,.12*off,off*.96)
      const fresh=at(.84*(1-on),.12*(1-on),-.95*(1-ramp(t,.39,.55)))
      if(t>=.18) wheel(old,width,stripe(stop.compound))
      if(t<.65 && stop.requested) wheel(fresh,width,stripe(stop.requested))
      if(loose){
        shape(tread,hub.clone().add(vec(0,lift,0)),.13,.35,.35,0x444b53)
        shape(tread,at(.094),.11,.078,.078,silver)
      }
      for(const f of [-1,1]){
        const active=f===1?ramp(t,.09,.21)-ramp(t,.27,.49):ramp(t,.36,.57)-ramp(t,.65,.84)
        const target=f===1 ? old : fresh
        const dx=1.25-.68*active+.13*standby
        const dz=f*(1.13-.63*active)
        const idle=at(dx-.36,.21,dz*.8)
        const hold=f===1 ? Math.max(active,off) : 1-ramp(t,.65,.82)
        const hands=[-1,1].map(j=>idle.clone().lerp(target,hold).add(vec(.09*k,.19,j*.227)))
        person(k*(x+dx),z+dz,-k*.8,-f*.6,.62+.33*active,hands)
      }
      const contact=ramp(t,0,.07)-ramp(t,.15,.23)+ramp(t,.59,.69)-ramp(t,.77,.85)
      const gun=.27+.62*(1-contact)
      const tip=at(gun)
      rod(at(gun-.093),at(gun+.14),.083,silver)
      rod(tip,at(gun+.29),.147,yellow)
      rod(at(gun+.17),at(gun+.19,-.19),.068,graphite)
      const hose=at(gun+.32,-.13)
      rod(at(gun+.26),hose,.024,rubber)
      rod(hose,vec(k*(x+1.33),.061,z+.21),.022,rubber)
      person(k*(x+gun+.73),z,-k,0,1,[at(gun+.2,-.118),at(gun+.08,.052)])
    }
    // Two side stabilisers, front swivel jack and rear jack.
    for(const k of [-1,1]){
      const target=k*(.79+.61*standby)
      person(k*(1.48+.6*standby),0,-k,0,.32,
        [vec(target,.73+lift,-.17),vec(target,.69+lift,.18)])
      const clear=1-ramp(t,0,.053)+ramp(t,.85,.96)
      const shift=k*clear*(marks ? 1.83:1.48)
      const base=vec(shift,.12,k*3.13)
      const nose=vec(shift,.12+lift,k*2.52)
      const grip=vec(shift,.96-lift*2.6,k*3.5)
      rod(base,nose,.102,silver)
      shape(block,nose,.48,.09,.25,yellow)
      rod(base,grip,.062,yellow)
      for(const f of [-1,1]) shape(tread,vec(shift+f*.195,.119,k*3.13),.095,.173,.173,rubber)
      const hands=[-1,1].map(j=>grip.clone().add(vec(.18*j,0,0)))
      rod(hands[0],hands[1],.048,carbon)
      person(shift,k*3.97,0,-k,.36+lift*2,hands,true)
    }
    for(const b of batches){
      b.instanceMatrix.needsUpdate=true
      if(b.instanceColor) b.instanceColor.needsUpdate=true
    }
    return {working,lift,loose}
  }
  return {group,pose}
}

export function createCrews(parent:T.Object3D) {
  const pool:ReturnType<typeof rig>[]=[]
  const restore:(()=>void)[]=[]
  let count=0
  function show(car:Car,stop:Stop,marks?:Marks) {
    if(!car.group.visible||car.wheels.length<4||count>=4) return
    const team=pool[count]??(pool[count]=rig(parent))
    count++
    const {lift,loose}=team.pose(car,stop,marks)
    if (marks) return
    const wheels=loose?car.wheels.filter(w=>w.visible):[]
    const y=car.group.position.y
    car.group.position.y+=lift
    for(const w of wheels) w.visible=false
    restore.push(()=>{
      car.group.position.y=y
      for(const w of wheels) w.visible=true
    })
  }
  function clear(){
    for(const undo of restore) undo()
    restore.length=0
    for(const r of pool) r.group.visible=false
    count=0
  }
  return {show,clear}
}

// Short pneumatic bursts. Trigger only when crossing a service phase, never on resume.
export function wheelGun(ctx:AudioContext,tighten:boolean) {
  const length=.19, samples=ctx.createBuffer(1,Math.round(ctx.sampleRate*length),ctx.sampleRate)
  const data=samples.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const t=i/ctx.sampleRate
    const hammer=.32+.68*Math.pow(Math.cos(t*148),6)
    const tone=Math.sin(6.283*(t*(tighten?1150:880)-t*t*1450))
    data[i]=(.47*tone+Math.random()-.5)*hammer*Math.min(1,t*240)*Math.pow(1-t/length,1.3)
  }
  for(const offset of [0,.024,.049,.069]){
    const source=ctx.createBufferSource(), gain=ctx.createGain()
    source.buffer=samples
    source.playbackRate.value=.89+offset*3
    gain.gain.value=.13
    source.connect(gain).connect(ctx.destination)
    source.start(ctx.currentTime+offset)
  }
}
