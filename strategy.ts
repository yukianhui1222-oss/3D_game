import type {PitRun} from './pit.ts'
import {tyreName,type Tyre} from './tyres.ts'
import type {Forecast} from './weather.ts'
import type {Flag} from './stewards.ts'

export const requests:Partial<Record<string,Tyre>>={
  boxSoft:'soft',boxMedium:'standard',boxHard:'hard',boxInter:'inter',boxWet:'wet',
}
export function prepare(p:PitRun,forecast:Forecast|undefined,phase:Flag) {
  p.forecastRain=forecast?.rain??null
  p.forecastIn=forecast?.seconds??9999
  p.neutralised=phase==='sc'||phase==='vsc'
}
export function pitCall(p:PitRun,tyre:Tyre,zh:boolean) {
  const name=tyreName(tyre,zh)
  const repair=p.wingDamage>0
  return zh ? '收到，这圈进站换'+name+(repair?'，同时更换前翼。':'。')
    : 'Box this lap for '+name.toLowerCase()+' tyres.'+(repair?' We’ll change the front wing too.':'')
}
export function advice(p:PitRun,zh:boolean) {
  const say=(en:string,cn:string)=>zh?cn:en
  const name=tyreName(p.recommended,zh)
  if(p.special) return say('Serve the penalty first.','先执行处罚。')
  if(p.active) return say('Watch the pit limiter.','注意维修区限速。')
  if(!p.canBoxThisLap || p.declinedLap===p.highLap) {
    return p.puncture?say('Stay slow. Avoid the kerbs.','慢速行驶，避开路肩。'):
      p.water>.25?say('Brake early. Stay on the drying line.','提前刹车，尽量走干线。'):say('Stay out. Protect the tyres.','继续跑，注意保胎。')
  }
  if(p.requested && p.requested===p.recommended) return pitCall(p,p.requested,zh)
  if(p.needsRepair) return say('Box for repairs and '+name+' tyres.','建议这圈进站维修，换'+name+'。')
  if(p.safetyStop) return say('Good time to box for '+name+' tyres.','现在进站损失更小，建议换'+name+'。')
  if(p.dueForTyres || p.weatherChange || p.requested)
    return say('We recommend '+name+' tyres this lap.','建议这圈进站换'+name+'。')
  if(p.heat>18) return say('Overheating. Ease off on corner exits.','胎温过高，出弯轻给油。')
  if(p.heat< -24) return say('Cold tyres. Build temperature gently.','轮胎偏冷，先把温度带起来。')
  return say('Stay out for now.','暂时不用进站。')
}
export function outlook(p:PitRun,zh:boolean) {
  if(p.forecastRain===null || p.forecastIn>60 || p.forecastIn<1) return ''
  const s=Math.ceil(p.forecastIn)
  const rain=p.forecastRain
  return zh ? '预计'+s+'秒后'+(rain===0?'雨停':rain>.7?'有大雨':'有降雨')+'。'
    : (rain===0?'Rain easing':rain>.7?'Heavy rain':'Rain')+' in about '+s+' seconds.'
}
export function report(p:PitRun,zh:boolean) {
  const temp=Math.round(p.temperature)
  const health=p.puncture?(zh?'轮胎爆了。':'Puncture.'):
    zh?'胎温'+temp+'度，剩余百分之'+p.life+'。':'Tyres at '+temp+' degrees, '+p.life+' percent remaining.'
  const damage=p.engineDamage>.05?(zh?'动力下降。':'Power loss.'):p.floorDamage>.1?(zh?'底板受损。':'Floor damage.'):''
  return [health,damage,outlook(p,zh),advice(p,zh)].filter(Boolean).join(' ')
}
