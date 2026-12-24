import { audioOutput } from './audio-bus.ts'
import { corners, servicePose, timing, type ServiceClock } from './pit-sequence.ts'

type Effect = 'jack'|'undo'|'pull'|'seat'|'lock'|'vent'|'drop'
type Cue = { at:number; effect:Effect; pan:number; level:number; rate:number }
const lengths = {jack:.195,undo:.237,pull:.407,seat:.155,lock:.265,vent:.245,drop:.307}
const cues:Cue[] = [
  {at:timing.jack,effect:'jack',pan:0,level:.47,rate:1},
  {at:timing.down,effect:'vent',pan:-.16,level:.54,rate:1},
  {at:timing.drop,effect:'drop',pan:0,level:.72,rate:1},
]
for(const {side,rear,delay} of corners){
  for(const [effect,at,level] of [
    ['undo',timing.undo,.237],['pull',timing.off,.32],
    ['seat',timing.fit,.36],['lock',timing.lock,.237],
  ] as const) {
    cues.push({effect,at:at+delay,level:level*(rear?.91:1),
      pan:side*(rear?.78:.54),rate:(rear?.947:1.038)+side*.021})
  }
}
cues.sort((a,b)=>a.at-b.at)

// Each transient is synthesized once per context, not on every simulation tick.
export function renderTool(effect:Effect, sampleRate:number) {
  const length=lengths[effect], data=new Float32Array(Math.ceil(sampleRate*length))
  let phase=0, air=0, seed=1837,low=0
  const tau=2*Math.PI
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate, u=t/length
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1
    air+=.22*(noise-air)
    low+=.05*(air-low)
    const hiss=noise-air
    const attack=Math.min(1,t*1100), fade=Math.min(1,(1-u)*6)
    const hit=(hz:number,decay:number)=>Math.sin(tau*hz*t)*Math.exp(-decay*t)
    let v=0
    if(effect==='undo'||effect==='lock'){
      // Loaded hammer chatter gives way to free spin when undoing.
      // Fitting runs the opposite way, ending in a torque-limited rattle.
      const undo=effect==='undo'
      const spin=undo?1-Math.exp(-u*5):1/(1+Math.exp((u-.51)*16))
      phase+=tau*(335+552*spin-115*u*u+93*air)/sampleRate
      const hammer=Math.exp(-5*((t*(undo?36:43))%1))*(1-.68*spin)
      const rotor=Math.sin(phase)+.32*Math.sin(2*phase)+.14*Math.sin(3*phase)
      v=(.074+.07*spin)*rotor+.24*hiss+.28*air+hammer*(1.28*noise+.73*Math.sin(phase*.29))
        +.29*hit(2250,72)+.23*hit(382,55)
    } else if(effect==='vent') {
      v=(.61*hiss+.23*air)*Math.exp(-3*u)+.17*hit(817,84)
    } else if(effect==='jack') {
      v=.52*hit(172,28)+.34*hit(1537,43)+.36*hiss*Math.exp(-4*u)+.14*hit(611,19)
    } else if(effect==='drop'){
      v=.63*hit(73,16)+.28*hit(121,23)+.37*noise*Math.exp(-39*t)+.17*hit(784,51)
      if(t>.045) v+=.21*Math.sin(tau*94*(t-.045))*Math.exp(-24*(t-.045))
    } else if(effect==='pull'){
      v=.62*hit(227,30)+.37*hit(1691,47)+.54*noise*Math.exp(-57*t)
        +(.55*air+.45*low)*Math.sin(Math.PI*u)**2*(.58+.42*Math.cos(32*t))
    } else {
      v=.55*hit(146,30)+.34*hit(938,47)+.51*noise*Math.exp(-57*t)+.32*air*Math.exp(-12*t)
    }
    // A short, diffuse return from the concrete garage behind the crew.
    const echo=(ms:number)=>data[i-Math.round(sampleRate*ms*.001)]||0
    data[i]=Math.tanh(v*attack+.16*echo(31)+.092*echo(53))*fade
  }
  return data
}

export function createPitAudio(){
  const buffers=new Map<Effect,AudioBuffer>()
  const active=new Set<AudioBufferSourceNode>()
  let last=-1
  function silence(){
    for(const source of active) source.stop()
    active.clear()
  }
  function reset(){
    silence()
    last=-1
  }
  function update(stop:ServiceClock,ctx?:AudioContext){
    const {working,t}=servicePose(stop)
    if(!working){
      last=-1
      return
    }
    // Advance silently across missing snapshots or mute. Never replay a
    // previously heard burst if a network correction rewinds the clock.
    const before=last
    last=Math.max(last,t)
    if(!ctx || ctx.state!=='running' || t<=before || t-(before<0?0:before)>.12) return
    for(const cue of cues){
      if(cue.at<=before || cue.at>t) continue
      let buffer=buffers.get(cue.effect)
      if(!buffer){
        const data=renderTool(cue.effect,ctx.sampleRate)
        buffer=ctx.createBuffer(1,data.length,ctx.sampleRate)
        buffer.getChannelData(0).set(data)
        buffers.set(cue.effect,buffer)
      }
      const source=ctx.createBufferSource(), gain=ctx.createGain(), stereo=ctx.createStereoPanner()
      source.buffer=buffer
      source.playbackRate.value=cue.rate
      gain.gain.value=cue.level
      stereo.pan.value=cue.pan
      source.connect(gain).connect(stereo).connect(audioOutput(ctx))
      active.add(source)
      source.onended=()=>active.delete(source)
      source.start()
    }
  }
  return {update,silence,reset}
}
