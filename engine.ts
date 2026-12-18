import { engines, type Gearbox } from './gearbox.ts'

export function powerSound(ctx: AudioContext) {
  const output = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  output.gain.value = 0
  output.connect(ctx.destination)
  filter.type = 'lowpass'
  filter.Q.value = 0.45
  filter.connect(output)
  const waves = new Map(
    Object.values(engines).map((e) => [
      e,
      ctx.createPeriodicWave(new Float32Array(e.tone.length + 1), new Float32Array([0, ...e.tone])),
    ]),
  )
  const block = ctx.createOscillator(),
    exhaust = ctx.createOscillator(),
    whine = ctx.createOscillator()
  function layer(osc: OscillatorNode, level: number) {
    const gain = ctx.createGain()
    gain.gain.value = level
    osc.connect(gain).connect(filter)
    osc.start()
  }
  exhaust.type = 'triangle'
  whine.type = 'sine'
  layer(block, 0.72)
  layer(exhaust, 0.42)
  layer(whine, 0.07)
  // Reuse a noise buffer for intake hiss and short overrun crackles.
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const air = ctx.createBufferSource(),
    hiss = ctx.createGain(),
    band = ctx.createBiquadFilter()
  air.buffer = noise
  air.loop = true
  band.type = 'bandpass'
  band.frequency.value = 1600
  hiss.gain.value = 0
  air.connect(band).connect(hiss).connect(output)
  air.start()
  let profile: Gearbox['engine'] | undefined
  function update(box: Gearbox, gas: boolean, boost: boolean) {
    const e = box.engine,
      now = ctx.currentTime
    if (profile !== e) {
      block.setPeriodicWave(waves.get(e)!)
      profile = e
    }
    const rev = box.rpm / e.red,
      base = box.rpm / 60
    block.frequency.setTargetAtTime(base, now, 0.022)
    exhaust.frequency.setTargetAtTime(((base * e.cylinders) / 4) * 1.007, now, 0.026)
    whine.frequency.setTargetAtTime(base * (e.cylinders + 0.5), now, 0.03)
    filter.frequency.setTargetAtTime(180 + e.filter * rev * (gas || boost ? 1.35 : 0.73), now, 0.045)
    hiss.gain.setTargetAtTime(boost ? 0.56 : rev * 0.14, now, 0.05)
    const volume =
      (0.06 + rev * 0.07 + (gas || boost ? 0.07 : 0) + box.blip * 0.065) * (1 - box.cut * 0.7)
    output.gain.setTargetAtTime(volume, now, 0.018)
  }
  function pop() {
    const now = ctx.currentTime,
      crack = ctx.createBufferSource(),
      env = ctx.createGain(),
      tone = ctx.createBiquadFilter()
    crack.buffer = noise
    tone.frequency.setValueAtTime(3600, now)
    tone.frequency.exponentialRampToValueAtTime(240, now + 0.09)
    env.gain.setValueAtTime(1.8, now)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.115)
    crack.connect(tone).connect(env).connect(output)
    crack.start(now, Math.random() * 0.5, 0.12)
  }
  function mute() {
    output.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
  }
  return { update, pop, mute }
}
