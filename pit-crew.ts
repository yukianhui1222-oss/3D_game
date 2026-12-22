import * as T from 'three'
import type { PitRun } from './pit.ts'

import { cornerPose, ramp, servicePose, timing } from './pit-sequence.ts'

type Stop = Pick<PitRun,'stage'|'serviceTime'|'remaining'|'requested'|'compound'|'team'>
type Marks = {position:T.Vector3; rotation:T.Quaternion;gap:number;oldCompound:Stop['compound']}
type Car = {group:T.Group; wheels:T.Object3D[]}
const paint = [0x21daca,0x21419a,0xff7900,0xed172b,0xe0142a,0x008465,0xe1e3eb,0xc02d28,0x1468cc,0xff82be,0x5895ff]
const rubber=0x111318, graphite=0x222933, carbon=0x111722, silver=0xa4b1bc, white=0xf0f6fc, yellow=0xffcf36
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const stripe=(compound:string|null)=>compound==='wet'?0x2686ff:compound==='soft'?0xf32a37:yellow

// Shared geometry batches are posed at the actual hubs on the road tangent plane.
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
  const sphere=batch(new T.SphereGeometry(.5,12,8),384)
  const block=batch(new T.BoxGeometry(),128)
  const tube=batch(new T.CylinderGeometry(.5,.5,1,10),416)
  const tread=batch(new T.CylinderGeometry(.5,.5,1,28).rotateZ(Math.PI/2),96)
  const ring=batch(new T.TorusGeometry(.45,.022,5,32).rotateY(Math.PI/2),40)
  const shade=batch(new T.CircleGeometry(.5,16).rotateX(-Math.PI/2),40)
  // Tailored suit and helmet profiles share geometry across all 16 mechanics.
  function profile(points:number[][]) {
    return batch(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),16),16)
  }
  const jacket=profile([[0,0],[.174,0],[.174,.16],[.164,.28],[.21,.68],[.229,.88],[.21,1],[.113,1.12],[0,1.12]])
  const shell=profile([[0,-.155],[.135,-.143],[.151,-.072],[.155,.022],[.153,.079],[.132,.12],[.092,.149],[.045,.164],[0,.168]])
  const batches=[sphere,block,tube,tread,ring,shade,jacket,shell]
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
  // Two-segment bend with a pole vector. Keep wrists locked to the tool and
  // boots on the ground as the shoulders and hips move through the stroke.
  function joint(a:T.Vector3,b:T.Vector3,pole:T.Vector3,length:number){
    const axis=b.clone().sub(a), half=axis.length()/2
    axis.normalize()
    const bend=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    return a.clone().lerp(b,.5).addScaledVector(bend,Math.sqrt(Math.max(.002,length*length-half*half)))
  }
  let suit=carbon, trim=white
  function person(x:number,z:number,fx:number,fz:number,crouch:number,hands:T.Vector3[],
    lean:number,twist:number,role:'gun'|'jack'|'carrier'|'brace',stance=0){
    const yaw=Math.atan2(fx,fz)
    const q=new T.Quaternion().setFromAxisAngle(up,yaw)
    const at=(u:number,h:number,v:number)=>vec(x+fz*u+fx*v,h,z-fx*u+fz*v)
    const pelvis=at(.06*twist,.91-.474*crouch,.085*lean-.056*crouch)
    const pitch=.22+.36*crouch+.31*lean
    const spine=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw+twist,-.09*twist,'YXZ'))
    const torso=(u:number,h:number,v:number)=>vec(u,h,v).applyQuaternion(spine).add(pelvis)
    const chest=torso(0,.445,0)
    const colour=role==='jack'?yellow:trim
    shape(shade,at(0,.037,0),.65,1,.62,0x30353d)
    shape(sphere,pelvis,.374,.257,.31,suit,q)
    shape(jacket,pelvis,1,.45,.755,suit,spine)
    rod(torso(0,.053,0),torso(0,.103,0),.35,carbon)
    shape(block,torso(0,.335,-.155),.32,.103,.024,trim,spine)
    shape(block,torso(0,.338,-.169),.204,.027,.012,white,spine)
    shape(block,torso(0,.371,.157),.314,.057,.024,trim,spine)
    shape(block,torso(0,.296,.152),.138,.029,.018,white,spine)
    const head=torso(0,.654,.036)
    rod(chest,head,.194,carbon)
    const helmet=new T.Quaternion().setFromEuler(new T.Euler(.12+.25*lean+.09*crouch,yaw+twist*1.2,0,'YXZ'))
    const hat=(u:number,h:number,v:number)=>vec(u,h,v).applyQuaternion(helmet).add(head)
    shape(shell,head,1,1,1.11,colour,helmet)
    shape(sphere,hat(0,.007,.061),.319,.151,.276,0x071220,helmet)
    shape(sphere,hat(0,.043,.075),.283,.031,.257,0x547694,helmet)
    shape(sphere,hat(0,-.093,.084),.283,.105,.253,colour,helmet)
    shape(block,hat(0,-.10,.207),.098,.026,.01,carbon,helmet)
    shape(sphere,hat(0,.088,-.014),.092,.168,.303,carbon,helmet)
    shape(block,hat(0,-.053,-.161),.14,.04,.024,white,helmet)
    // Assign grips by their position in the mechanic's frame to avoid crossed arms.
    const reverse=(hands[0].x-hands[1].x)*fz>(hands[0].z-hands[1].z)*fx
    for(const k of [-1,1]){
      shape(sphere,hat(k*.151,-.016,0),.048,.123,.111,carbon,helmet)
      shape(sphere,hat(k*.172,-.016,0),.023,.076,.077,trim,helmet)
      const hip=at(.103*k,pelvis.y,.085*lean-.056*crouch)
      // Kneeling gunners rock over a planted shin. Carriers lead with the
      // inside foot and lift the trailing boot while passing the wheel.
      const step=role==='carrier'?Math.sin(Math.PI*stance):0
      const back=role==='gun'?.256*stance:role==='carrier'?(k<0?.30:.18)*stance:0
      const ankle=at(.165*k,.117+(k<0?.066:.03)*step,(k<0?-.14-.28*crouch:.115+.151*crouch)-back)
      const knee=joint(hip,ankle,vec(fx+.28*k*fz,0,fz-.28*k*fx),.429)
      if(k<0) knee.lerp(at(-.181,.132,.16-back),ramp(crouch,.58,1))
      rod(hip,knee,.187,suit)
      rod(hip.clone().lerp(knee,.2),hip.clone().lerp(knee,.27),.19,trim)
      shape(sphere,knee,.193,.203,.197,graphite)
      rod(knee,ankle,.145,suit)
      rod(knee.clone().lerp(ankle,.79),ankle,.148,carbon)
      shape(sphere,ankle.clone().add(vec(.065*fx,-.014,.065*fz)),.168,.149,.322,carbon,q)
      shape(sphere,ankle.clone().add(vec(.085*fx,-.052,.085*fz)),.166,.057,.308,graphite,q)
      const shoulder=torso(.201*k,.415,0)
      const hand=hands[Number((k>0)!==reverse)]
      const elbow=joint(shoulder,hand,vec(fz*k*.56-fx*.24,-.86,-fx*k*.56-fz*.24),.326)
      shape(sphere,shoulder,.169,.18,.183,trim,spine)
      rod(shoulder,elbow,.145,suit)
      rod(shoulder.clone().lerp(elbow,.15),shoulder.clone().lerp(elbow,.36),.152,trim)
      rod(shoulder.clone().lerp(elbow,.40),shoulder.clone().lerp(elbow,.46),.15,white)
      shape(sphere,elbow,.14,.148,.14,graphite)
      rod(elbow,hand,.12,suit)
      rod(elbow.clone().lerp(hand,.71),hand,.129,carbon)
      rod(elbow.clone().lerp(hand,.73),elbow.clone().lerp(hand,.81),.134,trim)
      shape(sphere,hand,.137,.137,.151,carbon,q)
      shape(sphere,hand.clone().addScaledVector(up,.052),.102,.043,.101,trim,q)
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
      shape(ring,pos,.49,.49,.49,0x525f69)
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
    const after=marks && stop.serviceTime>0 && !stop.requested
    const {lift,reach,t:phase}=servicePose(stop)
    const t=after?1:phase
    const withdraw=after?ramp(-marks.gap,0,3.5):0
    // Let the rear operator follow the car into the box. Keep the pad
    // withdrawn during a penalty and insert it only when service begins.
    const approach=marks && !after ? ramp(marks.gap,0,.82) : 0
    const standby=1-reach
    car.group.updateWorldMatrix(true,false)
    const removed:T.Object3D[]=[]
    for(const w of car.wheels.slice(0,4)){
      const hub=car.group.worldToLocal(w.getWorldPosition(new T.Vector3()))
      const k=Math.sign(hub.x)||1, z=hub.z
      const x=Math.abs(hub.x), y=hub.y+lift
      const width=z<0?.32:.39
      const at=(dx:number,dy=0,dz=0)=>vec(k*(x+dx),y+dy,z+dz)
      const c=cornerPose(t,(z>0?2:0)+(k>0?1:0))
      const {u,pull,away,align,push,contact,recoil}=c
      const old=at(c.oldX+withdraw*.56,(.116-lift)*away+.052*pull*(1-away),c.oldZ)
      const fresh=at(c.newX,(.116-lift)*(1-align)+.052*align*(1-push),c.newZ)
      if(u>=timing.off) wheel(old,width,stripe(after?marks.oldCompound:stop.compound))
      if(u<timing.fit && stop.requested) wheel(fresh,width,stripe(stop.requested))
      if(c.loose){
        if(w.visible) removed.push(w)
        shape(tread,at(0),.125,.367,.367,0x444b53)
        shape(tread,at(.068),.016,.292,.292,0x737a81)
        shape(tread,at(.094),.114,.087,.087,silver)
        shape(block,at(.069,.022,-.139),.088,.182,.078,graphite)
      }
      for(const f of [-1,1]){
        const taking=f<0
        const active=taking?ramp(u,0,.16)-ramp(u,.23,.465):ramp(u,.305,.505)-ramp(u,.563,.774)
        const target=taking?old:fresh
        const dx=1.13-.48*active+.14*standby+withdraw*.56
        const dz=f*(1.18-.61*active)
        const idle=at(dx-.42,.232,dz*.79)
        const hold=taking?ramp(u,.006,.151):1-ramp(u,.57,.729)
        const hands=[-1,1].map(j=>idle.clone().lerp(target,hold).add(vec(.085*k,.191,j*.235)))
        const twist=k*f*(.12+.33*active-.15*(taking?away:1-align))
        person(k*(x+dx),z+dz,-k*.8,-f*.6,.61+.29*active,hands,.37+.63*active,twist,'carrier',active)
      }
      const gun=width/2+.084+c.gun+withdraw*.24
      const gunAt=(dx:number,dy=0,dz=0)=>at(gun+dx,dy+.008*recoil+.105*(1-contact),dz)
      rod(gunAt(-.09),gunAt(.13),.082,silver)
      rod(gunAt(-.029),gunAt(.015),.111,carbon)
      rod(gunAt(.018),gunAt(.242),.137,yellow)
      rod(gunAt(.17),gunAt(.19,-.175),.067,graphite)
      rod(gunAt(.236),gunAt(.295),.106,carbon)
      const done=ramp(u,timing.done,.77)
      shape(sphere,gunAt(.265,.051),.044,.025,.042,done?0x14fa8a:0xff3a21)
      let hose=gunAt(.19,-.172)
      for(let n=1;n<=6;n++){
        const v=n/6
        const end=vec(k*(x+gun+.19+v*(1.27-gun)),.058+(gunAt(0,-.172).y-.058)*(1-v)**3,z+.39*Math.sin(v*2.2))
        rod(hose,end,.022,rubber)
        hose=end
      }
      const brace=ramp(u,0,.07)-ramp(u,.18,.36)+ramp(u,.415,.59)-ramp(u,.735,.9)
      const hands=[gunAt(.19,-.116,-k*.04),gunAt(.082,.034,k*.054)]
      person(k*(x+1.51-.381*brace+withdraw*.24),z,-k,0,1,hands,.06+.93*brace-.036*recoil,k*(1-contact)*.112,'gun',brace)
    }
    for(const k of [-1,1]){
      const target=k*(.79+.61*standby+.4*withdraw)
      person(k*(1.48+.6*standby+.4*withdraw),0,-k,0,.30+.15*reach,
        [vec(target,.73+lift,-.17),vec(target,.69+lift,.18)],.37+.48*reach,.073*k,'brace')
      // Swivel the front handle around the nose, then draw the jack clear.
      // The rear jack rolls straight back instead of sliding through the car.
      const out=ramp(t,.88,1),front=k<0
      const clear=1-ramp(t,0,timing.jack)+out
      const yaw=front?-.99*ramp(t,.57,.954):0
      const shift=front?-1.59*out:1.59*approach
      const axle=k*(3.13+.225*clear+.34*out+.46*withdraw+(front?0:.82*approach))
      const base=vec(shift,.126,axle)
      const nose=vec(shift,.101+lift*.93,axle-k*.69)
      const grip=vec(shift+Math.sin(yaw)*.81,.985-lift*3.11,axle+k*(.427+lift*2.37)*Math.cos(yaw))
      rod(base,nose,.103,silver)
      shape(block,nose,.485,.082,.223,yellow)
      shape(block,base,.455,.12,.22,graphite)
      rod(base,grip,.071,yellow)
      rod(base.clone().lerp(grip,.38),nose,.049,graphite)
      for(const f of [-1,1]){
        shape(tread,vec(shift+f*.211,.119,axle),.095,.173,.173,rubber)
        shape(tread,vec(shift+f*.261,.119,axle),.018,.081,.081,silver)
      }
      const hands=[-1,1].map(j=>grip.clone().add(vec(.176*j*Math.cos(yaw),0,-k*.176*j*Math.sin(yaw))))
      rod(hands[0],hands[1],.05,carbon)
      person(grip.x+.306*Math.sin(yaw),axle+k*.989,-Math.sin(yaw*.58),-k*Math.cos(yaw*.58),
        .33+lift*2.8,hands,.38+lift*3,.073*k,'jack')
    }
    for(const b of batches){
      b.instanceMatrix.needsUpdate=true
      if(b.instanceColor) b.instanceColor.needsUpdate=true
    }
    return {lift,removed}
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
    const {lift,removed}=team.pose(car,stop,marks)
    if (marks) return
    const y=car.group.position.y
    car.group.position.y+=lift
    for(const w of removed) w.visible=false
    restore.push(()=>{
      car.group.position.y=y
      for(const w of removed) w.visible=true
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