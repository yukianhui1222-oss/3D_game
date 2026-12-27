import * as T from 'three'
import type { PitRun } from './pit.ts'
import { teams } from './pit-rules.ts'

import { cornerPose, ramp, servicePose, timing } from './pit-sequence.ts'

type Stop = Pick<PitRun,'stage'|'serviceTime'|'remaining'|'requested'|'compound'|'team'>
type Marks = {position:T.Vector3; rotation:T.Quaternion;gap:number;oldCompound:Stop['compound']}
type Car = {group:T.Group; wheels:T.Object3D[]}
const paint = [0x21daca,0x21419a,0xff7900,0xed172b,0xe0142a,0x008465,0xe1e3eb,0xc02d28,0x1468cc,0xff82be,0x5895ff]
const rubber=0x111318, graphite=0x222933, carbon=0x111722, silver=0xa4b1bc, white=0xf0f6fc, yellow=0xffcf36
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const stripe=(compound:string|null)=>compound==='wet'?0x2686ff:compound==='soft'?0xf32a37:compound==='hard'?0xf5f5f5:compound==='inter'?0x36dc70:yellow

// Shared geometry batches are posed at the actual hubs on the road tangent plane.
function rig(parent:T.Object3D) {
  const group=new T.Group()
  group.name='Pit team'
  parent.add(group)
  const material=new T.MeshStandardMaterial({roughness:.69,metalness:.08})
  function batch(geometry:T.BufferGeometry,capacity:number,finish=material) {
    const mesh=new T.InstancedMesh(geometry,finish,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const sphere=batch(new T.SphereGeometry(.5,12,8),448)
  const block=batch(new T.BoxGeometry(),240)
  const tube=batch(new T.CylinderGeometry(.5,.5,1,10),416)
  const tread=batch(new T.CylinderGeometry(.5,.5,1,28).rotateZ(Math.PI/2),96)
  const ring=batch(new T.TorusGeometry(.45,.022,5,32).rotateY(Math.PI/2),40)
  const shade=batch(new T.CircleGeometry(.5,16).rotateX(-Math.PI/2),40)
  // Tailored suit and helmet profiles share geometry across all 16 mechanics.
  function profile(points:number[][]) {
    return batch(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),16),16)
  }
  const jacket=profile([[0,0],[.164,0],[.17,.11],[.164,.16],[.179,.208],[.163,.28],[.174,.31],[.191,.51],[.202,.67],[.215,.79],[.221,.92],[.199,1],[.127,1.074],[.097,1.09],[0,1.09]])
  // Tapered fabric with gathered cuffs. Vertex shading keeps the folds
  // readable in flat ambient light without an extra pass per mechanic.
  const folds=[[.32,-.56],[.44,-.48],[.47,-.38],[.43,-.34],[.49,-.30],[.46,-.25],
    [.51,-.21],[.48,-.14],[.527,.02],[.52,.18],[.54,.22],[.51,.27],[.553,.32],[.54,.435],[.43,.51],[.27,.55]]
  const cloth=new T.LatheGeometry(folds.map(([r,y])=>new T.Vector2(r,y)),10)
  const shades:number[]=[]
  for(let i=0;i<cloth.attributes.position.count;i++){
    const j=i%folds.length, v=[0,3,5,7,11,15].includes(j)?.62:1
    shades.push(v,v,v)
  }
  cloth.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  const fabric=batch(cloth,128,new T.MeshStandardMaterial({roughness:.91,vertexColors:true}))
  const enamel=new T.MeshStandardMaterial({roughness:.24,metalness:.18})
  const helmetGeo=new T.LatheGeometry([[0,-.136],[.108,-.131],[.127,-.114],[.133,-.051],
    [.138,.026],[.131,.073],[.114,.106],[.083,.133],[.048,.147],[0,.152]].map(([r,y])=>new T.Vector2(r,y)),24)
  // Extend the lower front of the shell into a chin guard.
  const p=helmetGeo.attributes.position
  for(let i=0;i<p.count;i++){
    const z=Math.max(0,p.getZ(i))
    p.setZ(i,p.getZ(i)+z*z*2.7*(1-ramp(p.getY(i),-.102,-.025)))
  }
  helmetGeo.computeVertexNormals()
  const shell=batch(helmetGeo,16,enamel)
  const visorGeo=new T.LatheGeometry([[-.058,.136],[-.047,.144],[-.022,.15],[.031,.149],[.052,.142],[.059,.135]]
    .map(([y,r])=>new T.Vector2(r,y)),22,-1.39,2.78)
  const tint:number[]=[]
  for(let i=0;i<visorGeo.attributes.position.count;i++){
    const color=new T.Color([0x060910,0x0c1722,0x192c38,0x3b6278,0x9bc8d6,0x071421][i%6])
    tint.push(color.r,color.g,color.b)
  }
  visorGeo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  const visor=batch(visorGeo,16,new T.MeshStandardMaterial({roughness:.15,metalness:.36,vertexColors:true}))
  const boots=batch(new T.CapsuleGeometry(.5,.91,3,10).rotateX(Math.PI/2),64)
  const badges=backPrint()
  const batches=[sphere,block,tube,tread,ring,shade,jacket,shell,fabric,visor,boots,...(badges?[badges.mesh]:[])]
  function backPrint(){
    if(typeof document==='undefined') return
    const label=document.createElement('canvas')
    label.width=384;label.height=144
    const ctx=label.getContext('2d')
    if(!ctx) return
    const map=new T.CanvasTexture(label)
    map.colorSpace=T.SRGBColorSpace
    const arc=new T.LatheGeometry([new T.Vector2(.205,0),new T.Vector2(.228,.107)],16,Math.PI-.73,1.46)
    const mesh=batch(arc,16,new T.MeshStandardMaterial({map,transparent:false,alphaTest:.23,roughness:.91}))
    let team=-1
    return {mesh,update(id:number){
      if(team===id)return
      team=id
      ctx.clearRect(0,0,384,144)
      ctx.fillStyle='#'+paint[id].toString(16).padStart(6,'0')
      ctx.fillRect(14,6,356,8)
      ctx.textAlign='center'
      ctx.fillStyle='#fff'
      ctx.font='italic 900 83px Arial'
      ctx.fillText(teams[id]+'  //',192,91,350)
      ctx.font='bold 36px Arial'
      ctx.fillText('RACING TEAM',192,135)
      map.needsUpdate=true
    }}
  }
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
  function sleeve(a:T.Vector3,b:T.Vector3,width:number,colour:number) {
    const axis=a.clone().sub(b),len=axis.length()
    if(len>.001) shape(fabric,a.clone().lerp(b,.5),width,len,width,colour,tmp.quaternion.setFromUnitVectors(up,axis.normalize()))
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
    const chest=torso(0,.455,0)
    const colour=role==='jack'?yellow:trim
    shape(shade,at(0,.037,0),.67,1,.68,0x30353d)
    shape(sphere,pelvis,.362,.247,.296,suit,q)
    shape(jacket,pelvis,1,.465,.753,suit,spine)
    shape(sphere,torso(0,.058,0),.357,.11,.283,carbon,spine)
    shape(block,torso(0,.06,.14),.081,.051,.012,graphite,spine)
    shape(block,torso(0,.28,.151),.014,.304,.017,carbon,spine)
    shape(block,torso(.083,.391,.149),.082,.042,.024,white,spine)
    shape(block,torso(-.083,.385,.147),.095,.052,.019,trim,spine)
    if(badges) shape(badges.mesh,torso(0,.305,0),1,1,.782,white,spine)
    // The neck sits inside a raised collar. Aim the visor towards the tool
    // rather than rotating it rigidly with the upper torso.
    const gaze=hands[0].clone().lerp(hands[1],.5)
    const head=torso(0,.64,.054)
    rod(chest,head,.171,carbon)
    rod(torso(0,.47,0),torso(0,.521,0),.209,suit)
    const gazePitch=Math.atan2(head.y-gaze.y,Math.max(.16,Math.hypot(gaze.x-head.x,gaze.z-head.z)))
    const helmet=new T.Quaternion().setFromEuler(new T.Euler(.06+gazePitch*.55,yaw+twist*1.16,0,'YXZ'))
    const hat=(u:number,h:number,v:number)=>vec(u,h,v).applyQuaternion(helmet).add(head)
    shape(shell,head,1,1,1.12,colour,helmet)
    shape(visor,head,1,1,1.14,white,helmet)
    shape(block,hat(0,-.092,.188),.104,.032,.013,carbon,helmet)
    for(const v of [-.007,.007]) shape(block,hat(0,-.092+v,.195),.087,.004,.006,graphite,helmet)
    shape(sphere,hat(0,.087,-.011),.054,.139,.265,carbon,helmet)
    shape(block,hat(0,-.048,-.145),.112,.036,.016,carbon,helmet)
    shape(block,hat(0,-.048,-.154),.083,.011,.01,white,helmet)
    // Assign grips by their position in the mechanic's frame to avoid crossed arms.
    const reverse=(hands[0].x-hands[1].x)*fz>(hands[0].z-hands[1].z)*fx
    for(const k of [-1,1]){
      shape(sphere,hat(k*.133,-.016,0),.041,.093,.088,carbon,helmet)
      shape(sphere,hat(k*.151,-.016,0),.024,.071,.069,graphite,helmet)
      shape(sphere,hat(k*.159,-.016,0),.009,.031,.031,silver,helmet)
      shape(block,torso(k*.175,.284,.047),.024,.189,.045,trim,spine)
      const hip=at(.103*k,pelvis.y,.085*lean-.056*crouch)
      // Kneeling gunners rock over a planted shin. Carriers lead with the
      // inside foot and lift the trailing boot while passing the wheel.
      const step=role==='carrier'?Math.sin(Math.PI*stance):0
      const back=role==='gun'?.256*stance:role==='carrier'?(k<0?.30:.18)*stance:0
      const ankle=at(.165*k,.117+(k<0?.066:.03)*step,(k<0?-.14-.28*crouch:.115+.151*crouch)-back)
      const knee=joint(hip,ankle,vec(fx+.28*k*fz,0,fz-.28*k*fx),.429)
      if(k<0) knee.lerp(at(-.181,.132,.16-back),ramp(crouch,.58,1))
      sleeve(hip,knee,.193,suit)
      rod(hip.clone().lerp(knee,.24),hip.clone().lerp(knee,.295),.225,trim)
      shape(sphere,knee,.187,.193,.184,suit)
      shape(sphere,knee.clone().add(vec(.061*fx,-.015,.061*fz)),.15,.172,.105,graphite,q)
      sleeve(knee,ankle,.141,suit)
      rod(knee.clone().lerp(ankle,.73),ankle,.141,carbon)
      const boot=ankle.clone().add(vec(.052*fx,-.01,.052*fz))
      shape(boots,boot,.15,.132,.147,carbon,q)
      shape(boots,boot.clone().add(vec(0,-.057,0)),.154,.039,.152,0x0a0b0f,q)
      shape(block,boot.clone().add(vec(.055*fx,.047,.055*fz)),.118,.018,.036,trim,q)
      const shoulder=torso(.201*k,.415,0)
      const hand=hands[Number((k>0)!==reverse)]
      const elbow=joint(shoulder,hand,vec(fz*k*.56-fx*.24,-.86,-fx*k*.56-fz*.24),.326)
      shape(sphere,shoulder,.182,.178,.195,suit,spine)
      sleeve(shoulder,elbow,.151,suit)
      rod(shoulder.clone().lerp(elbow,.13),shoulder.clone().lerp(elbow,.29),.18,trim)
      rod(shoulder.clone().lerp(elbow,.34),shoulder.clone().lerp(elbow,.4),.17,white)
      shape(sphere,elbow,.143,.151,.141,suit)
      sleeve(elbow,hand,.126,suit)
      rod(elbow.clone().lerp(hand,.68),hand,.125,carbon)
      rod(elbow.clone().lerp(hand,.72),elbow.clone().lerp(hand,.78),.131,trim)
      const wrist=hand.clone().sub(elbow).normalize()
      const glove=new T.Quaternion().setFromUnitVectors(up,wrist)
      shape(sphere,hand,.119,.159,.108,carbon,glove)
      shape(sphere,hand.clone().add(vec(-.046*k*fz,.017,.046*k*fx)),.059,.093,.06,graphite,glove)
      shape(sphere,hand.clone().addScaledVector(up,.044),.085,.028,.073,trim,q)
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
    badges?.update(stop.team)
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