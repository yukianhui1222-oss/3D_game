import type {Circuit} from './race.ts'
import {unit} from './tyres.ts'

// Use the same smoothed offsets for driving aids and the drying strip.
const cache=new WeakMap<Circuit,number[]>()
export function strip(course:Circuit) {
  const saved=cache.get(course)
  if(saved) return saved
  const count=Math.ceil(course.length/4), step=course.length/count
  const at=(i:number)=>((i%count)+count)%count
  const turns=Array.from({length:count},(_,i)=>Math.sin(course.yaw(i*step+14)-course.yaw(i*step-14)))
  const raw=turns.map((v,i)=>6.3*Math.tanh(1.14*(turns[at(i-1)]+2*v+turns[at(i+1)])-
    2.65*(turns[at(i+12)]+turns[at(i-10)])))
  const offsets=raw.map((_,i)=>{
    let sum=0
    for(let j=-9;j<=9;j++) sum+=raw[at(i+j)]*(10-Math.abs(j))
    return sum/100
  })
  cache.set(course,offsets)
  return offsets
}
export function waterAt(course:Circuit,d:number,side:number,water:number,rain:number) {
  if(water<=0 || Math.abs(side)>12) return water
  const offsets=strip(course)
  const pos=((d/course.length)%1+1)%1*offsets.length
  const i=Math.floor(pos), u=pos-i
  const center=offsets[i%offsets.length]*(1-u)+offsets[(i+1)%offsets.length]*u
  const track=1/(1+((side-center)/2.25)**2)
  const edge=unit((Math.abs(side)-6)/3.5)
  const clearing=Math.max(0,water-rain)
  const drainage=.5+.5*Math.sin(pos*2*Math.PI/offsets.length*13)
  return unit(water*(1+.17*edge+.09*drainage-.13*track)+clearing*(.26-.8*track+.32*edge))
}
