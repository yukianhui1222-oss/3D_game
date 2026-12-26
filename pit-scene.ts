import * as T from 'three'
import type { Circuit } from './race.ts'
import { pitLayout, outer, boxAt, teams, pitLimit, pathSide } from './pit-rules.ts'
import { circuitDisplay, consoleDisplay, fitGarage, garageSignal } from './pit-room.ts'
import type { PitRun } from './pit.ts'

type Box = (p: T.Vector3, w: number, h: number, d: number, color: number,
  yaw: number, mat?: T.Material, pitch?: number) => void

export function buildPitLane(course: Circuit, track: T.Object3D, box: Box,
  canvas: (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => T.Texture,
  walls: {p: T.Vector3; groups: number}[]) {
  const lane = pitLayout(course.id), sign = lane.side
  const lit = new T.MeshLambertMaterial()
  function point(d:number,u:number,h=0) {
    const p = course.point(d,u*sign)
    p.y+=h
    return p
  }
  function part(d: number, side: number, y: number, w: number, h: number, depth: number,
    color: number, angle = 0, mat?: T.Material) {
    const p = course.point(d, side*sign)
    p.y += y
    box(p, w, h, depth, color, course.yaw(d) + angle*sign, mat, Math.atan(course.laneGrade(d, side*sign)))
  }
  const white = 0xfcfeff, cyan = 0x23f6e1, gold = 0xffc739
  function board(d: number, side: number, label: string, stripe: number) {
    const map = canvas(256, 96, c => {
      c.fillStyle = '#091424'
      c.fillRect(0, 0, 256, 96)
      c.fillStyle = '#' + stripe.toString(16).padStart(6,'0')
      c.fillRect(0, 83, 256, 13)
      c.fillStyle = 'white'
      c.font = '900 52px Arial'
      c.textAlign = 'center'
      c.fillText(label, 128, 61, 236)
    })
    part(d, side, 3.65, 3.4, 1.28, .13, white, 0, new T.MeshBasicMaterial({ map }))
  }
  // Adjacent strips share their boundary. No overlapping box ends, no
  // coplanar black/white faces as the camera moves along the wall.
  const vertices:number[]=[], colorsRGB:number[]=[]
  function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:number){
    const color=new T.Color(tint)
    for(const v of [a,b,c,a,c,d]){
      vertices.push(v.x,v.y,v.z)
      colorsRGB.push(color.r,color.g,color.b)
    }
  }
  const section=(d:number)=>{
    const edge=outer(d,lane)
    return [point(d,9,.028),point(d,edge-.24,.028),point(d,edge-.24,.86),
      point(d,edge+.24,.86),point(d,edge+.24,-.12),point(d,edge-.24,.78)]
  }
  let prev=section(-lane.entry)
  for(let i=-lane.entry;i<lane.exit;i++){
    const s=i+.5, edge=outer(s,lane), next=section(i+1)
    const wall = (i & 4) ? 0xe6e9e9 : 0x212c3b
    const inApron = Math.abs(s-lane.centre)<=lane.spacing*5.5+.5
    if(inApron && !lane.reverse) {
      const a=point(i,19.4,.028),b=point(i+1,19.4,.028)
      quad(prev[0],a,b,next[0],0x515660)
      quad(a,point(i,26.4,.028),point(i+1,26.4,.028),b,0x737982)
    }else{
      quad(prev[0],prev[1],next[1],next[0],0x515660)
      quad(prev[1],prev[5],next[5],next[1],wall)
      quad(prev[5],prev[2],next[2],next[5],lane.accent)
      quad(prev[2],prev[3],next[3],next[2],0xc5ced5)
      quad(prev[3],prev[4],next[4],next[3],wall)
    }
    prev=next
    walls.push({p:point(s,edge),groups:course.collisionGroups(s,true)})
    if(s>=-lane.splitIn && s<=lane.splitOut){
      for(const [u,tint] of [[lane.fast-lane.garage*2.5,white],[19.4,gold]]){
        quad(point(i,u-.08,.046),point(i,u+.08,.046),point(i+1,u+.08,.046),point(i+1,u-.08,.046),tint)
      }
    }else{
      const path=(d:number)=>pathSide(d,lane)*sign
      const bend=Math.atan(path(i+1)-path(i))
      const inner=(d:number)=>path(d)-2.65
      quad(point(i,inner(i)-.1,.045),point(i,inner(i)+.1,.045),
        point(i+1,inner(i+1)+.1,.045),point(i+1,inner(i+1)-.1,.045),white)
      if(i%8===0) for(const k of [-1,1]) part(s,path(s)+k*.44,.064,.22,.022,1.35,cyan,bend-k*.74)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colorsRGB,3))
  const wall=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  wall.name='Pit apron and continuous crash barrier'
  track.add(wall)
  for(const d of [-lane.limitIn,lane.limitOut]){
    part(d,18.6,.061,11,.02,.52,white)
    part(d+.6,18.6,.061,11,.02,.22,d<0?gold:cyan)
    part(d,12.45,1.9,.2,3.8,.2,0x202733)
    board(d,13.8,d<0?'PIT  '+pitLimit(course.id):'EXIT',d<0?gold:cyan)
    for(const k of [-1,1]){
      part(d+k*1.2,13.1,.45,.22,.9,.22,0xff592a)
      part(d+k*1.2,13.1,.63,.24,.18,.24,white)
    }
  }
  board(-lane.entry-4,12,sign>0?'PIT  ↗':'↖  PIT',gold)
  part(-lane.entry-4,12.45,1.85,.2,3.7,.2,0x202733)
  const colors = [0x2ce7c9,0x386aec,0xff8800,0xff2525,0xdf3340,0x12af84,0xdee8f5,0xc92b36,0x27b2fe,0xff8dca,0x799cff]
  const ink=0x111923, steel=0x697682, glass=0x264053
  const {garage:g,roof,spacing,accent}=lane
  const face=lane.reverse ? 13.85 : 26.15
  const names=['MERCEDES-AMG','RED BULL RACING','McLAREN','FERRARI','AUDI','ASTON MARTIN','CADILLAC','HAAS','WILLIAMS','ALPINE','RACING BULLS']
  // Optical separation between sign, fascia and LED rail also at long viewing distances.
  const newLight=new T.MeshBasicMaterial()
  const fascia=names.map((name,i)=>new T.MeshBasicMaterial({map:canvas(768,96,c=>{
    c.fillStyle='#101821';c.fillRect(0,0,768,96)
    c.fillStyle='#'+colors[i].toString(16).padStart(6,'0')
    c.fillRect(0,0,114,96); c.fillRect(0,86,768,10)
    c.fillStyle='white'; c.font='italic 900 58px Arial';c.textAlign='center'
    c.fillText(String(i+1).padStart(2,'0'),56,68)
    c.fillText(name,440,66,600)
  })}))
  // Four spare wheels per car, stacked on rolling racks within the garage.
  const spares=new T.InstancedMesh(new T.CylinderGeometry(.355,.355,.308,20),lit,88)
  const bands=new T.InstancedMesh(new T.CylinderGeometry(.357,.357,.046,20,1,true),lit,88)
  spares.count=bands.count=0
  const rackWheel=new T.Matrix4()
  const screen = new T.MeshBasicMaterial({map: canvas(512, 256, consoleDisplay)})
  const mapScreen = new T.MeshBasicMaterial({map: canvas(512,256,c=>circuitDisplay(c,course.samples,course.name))})
  const signals = teams.map((name,i) => {
    const d = boxAt(i,lane)
    const color=colors[i], width=spacing-.12
    const depth=lane.reverse ? 1.05 : 11
    function garage(z:number,x:number,y:number,w:number,h:number,dz:number,tint:number,mat:T.Material=lit){
      part(d+z,face+g*x,y,w,h,dz,tint,0,mat)
    }
    function monitor(z:number,x:number,y:number,span:number,map=false) {
      part(d+z,face+g*x,y,span, Math.min(1.58,span*.5),.035,white,g*Math.PI/2,map ? mapScreen : screen)
    }
    // Set the door opening back from the apron. Workbench, screens and tyre
    // racks face the stopping marks, leaving the through lane unobstructed.
    garage(0,depth,2.2,.22,4.8,width,ink)
    garage(0,depth*.5,.006,depth,.03,width,0x78818b)
    garage(0,depth*.5,4.48,depth+1.7,.37,width,steel)
    for(const k of [-1,1]){
      garage(k*(width/2-.15),depth*.5,2.1,depth+.25,4.5,.27,0x68727a)
      garage(k*(width/2-.15),-.22,2.1,.25,4.5,.31,color)
      garage(k*(width/2-1),depth*.45,4.23,depth,.08,.16,white, newLight)
      const rack=k*(width/2-1.35)
      garage(rack,.48,.65,.7,1.1,1.65,ink)
      for(let j=0;j<5;j++) garage(rack,.108,.25+.205*j,.06,.155,1.52,j===4?color:steel)
      garage(rack,.46,1.25,.81,.11,1.8,white)
      garage(rack,.55,1.75,.12,.85,1.42,0x0e1720)
      monitor(rack,.456,1.75,1.33,k>0)
      if(!lane.reverse){
        const stack=k*(width*.5-2.72)
        garage(stack,1.06,.151,.92,.135,.92,steel)
        for(const z of [-.33,.33]) for(const x of [.74,1.38]) garage(stack+z,x,.061,.11,.08,.11,ink)
        for(let j=0;j<4;j++){
          const centre=point(d+stack,face+1.06,.389+j*.325)
          rackWheel.makeTranslation(centre.x,centre.y,centre.z)
          spares.setMatrixAt(spares.count,rackWheel)
          spares.setColorAt(spares.count++,new T.Color(0x101418))
          bands.setMatrixAt(bands.count,rackWheel)
          bands.setColorAt(bands.count++,new T.Color(k>0?0xe03d40:0xffca25))
        }
        for(let j=0;j<4;j++) garage(k*1.5,1.85+j*1.86,4.24,.16,.07,2.7,0xd9f5ff,newLight)
      }
    }
    fitGarage(garage,width,lane.reverse,color,newLight,monitor)
    // The two faces are read from opposite directions on left-hand pit straights.
    part(d,face-g*.97,4.94,Math.min(12,width-.4),.98,.14,white, g*Math.PI/2,fascia[i])
    garage(0,depth*.5,4.99,depth+1.68,.81,width,ink)
    const level=roof==='street'?2.45:roof==='glass'?5.2:4.05
    garage(0,depth*.5,5.42+level/2,depth,level,width,glass)
    for(let j=0;j<width-1;j+=2) garage(j-width/2+.84,-.11,5.42+level/2,.24,level,.093,steel)
    garage(0,-.34,5.54,.84,.16,width,white)
    const top=5.5+level
    garage(0,depth*.5,top,depth+2.3,.43,width,white)
    garage(0,-1.24,top,.17,.32,width,accent)
    if(roof==='terrace'||roof==='street'){
      for(const h of [.42,1.05]) garage(0,-.3,top+h,.08,.07,width,steel)
      for(const k of [-1,1]) garage(k*width*.43,-.3,top+.6,.08,.91,.08,steel)
      if(roof==='street') garage(0,-1.34,top,.09,.12,width,accent,newLight)
    }else if(roof==='wave'||roof==='blade'||roof==='sail'){
      const height=(t:number)=>roof==='wave'?1.7+.85*Math.sin((i+t)*1.7):
        roof==='blade'?1.05+1.85*((i%2)?1-t:t):1.35+1.5*Math.abs(2*t-1)
      for(let j=0;j<8;j++){
        const h=height((j+.5)/8)
        garage(width*((j+.5)/8-.5),-1.2,top+h/2,.4,h,width/8,glass)
        garage(width*((j+.5)/8-.5),.45,top+h,4.7,.18,width/8,white)
      }
    }else garage(0,-.18,top-level*.45,.4,.18,width,white)
    // A short line of race engineers' consoles on the pit wall.
    if(!lane.reverse && i%2===0) {
      part(d,13.35,1.1,1,.8,5.5,ink)
      part(d,13.35,2.42,1.72,.13,5.9,color)
      for(const k of [-1,1]) part(d+2.6*k,13,1.46,.12,2,.12,steel)
      for(let j=-2;j<=2;j++) {
        part(d+j,13.46,1.77,.12,.46,.85,ink)
        part(d+j,13.54,1.77,.04,.38,.76,0x28607d)
      }
    }
    for (const k of [-1,1]) {
      part(d + k*3.35, lane.bay, .05, 3.8, .02, .2, white)
      part(d, lane.bay+k*1.85, .05, .15, .02, 6.7, colors[i])
    }
    for (const axle of [-1.66,1.66]) for(const k of [-1,1]){
      part(d+axle,lane.bay+k*1.28,.07,.68,.02,.086,white)
      part(d+axle,lane.bay+k*1.57,.07,.08,.02,.67,white)
    }
    for(const k of [-1,1]){
      part(d-1,lane.bay+k*.86,.044,.29,.009,7.6,0x484e57)
      part(d+3.36,lane.bay+k*1.9,.079,.32,.025,.33,colors[i])
    }
    part(d, lane.bay, .054, 2.7, .02, .2, gold)
    part(d+3.78, lane.bay+lane.garage*2.85, 1.9, .24, 3.8, .25, 0x283242)
    part(d+3.78, lane.bay+lane.garage*1.5, 3.82, 3.1, .24, .25, colors[i])
    board(d+3.5, lane.bay, String(i+1).padStart(2,'0') + ' ' + name, colors[i])
    const signal = new T.Mesh(new T.BoxGeometry(2.7,.21,.18),new T.MeshBasicMaterial({color:cyan}))
    signal.position.copy(point(d+3.5,lane.bay))
    signal.position.y += 2.85
    signal.rotation.y = -course.yaw(d+3.5)
    signal.visible = false
    track.add(signal)
    signal.name = 'Pit release ' + name
    const strip = new T.Mesh(new T.BoxGeometry(.12,.16,Math.min(width-1,12)),signal.material)
    strip.name = 'Garage status ' + name
    strip.position.copy(point(d,face-g*.93,4.32))
    strip.rotation.set(Math.atan(course.laneGrade(d,face*sign)),-course.yaw(d),0,'YXZ')
    strip.visible = false
    track.add(strip)
    return { signal, strip }
  })
  if(spares.count) track.add(spares,bands)
  // Covered exit gallery, scaled to the existing Yas Marina straight.
  if(course.id==='yas'){
    for(let d=lane.limitOut+5;d<lane.splitOut+48;d+=4){
      const x=pathSide(d,lane)
      const bend=Math.atan((pathSide(d+2,lane)-pathSide(d-2,lane))/4)
      part(d,x,5.2,8.4,.47,4,0x425765,bend)
      part(d,x,4.92,6,.07,.17,0xcefeff,bend)
      for(const k of [-1,1]){
        part(d,x+k*3.75,2.4,.4,5,3.95,0x667788,bend)
        part(d,x+k*3.51,1.05,.09,.15,3.96,cyan,bend)
      }
    }
  }
  return (run: PitRun, busy: number[]) => {
    signals.forEach(({signal,strip},i) => {
      const color = garageSignal(run,i,busy.includes(i))
      strip.visible = signal.visible = color !== 0
      if (color) signal.material.color.setHex(color)
    })
  }
}
