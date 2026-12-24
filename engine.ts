import type { Weather } from './weather.ts'
import { engines, type Gearbox } from './gearbox.ts'
import { formulaSound } from './formulaSound.ts'
import { audioOutput } from './audio-bus.ts'

export function powerSound(ctx: AudioContext) {
  const output = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  output.gain.value = 0
  output.connect(audioOutput(ctx))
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
  const ambience = ctx.createGain()
  ambience.gain.value = 0
  ambience.connect(audioOutput(ctx))
  function channel(type: BiquadFilterType, hz: number) {
    const f = ctx.createBiquadFilter(),
      level = ctx.createGain()
    f.type = type
    f.frequency.value = hz
    level.gain.value = 0
    air.connect(f).connect(level).connect(ambience)
    return level.gain
  }
  const rain = channel('highpass', 2200),
    wind = channel('bandpass', 360)
  function thunder() {
    const now = ctx.currentTime
    const roll = ctx.createBufferSource(),
      low = ctx.createBiquadFilter(),
      env = ctx.createGain()
    roll.buffer = noise
    roll.loop = true
    roll.playbackRate.value = 0.42
    low.type = 'lowpass'
    low.frequency.setValueAtTime(330, now)
    low.frequency.exponentialRampToValueAtTime(68, now + 2.4)
    env.gain.setValueAtTime(0.001, now)
    env.gain.exponentialRampToValueAtTime(1.35, now + 0.06)
    env.gain.exponentialRampToValueAtTime(0.44, now + 0.34)
    env.gain.exponentialRampToValueAtTime(0.85, now + 0.61)
    env.gain.exponentialRampToValueAtTime(0.001, now + 3.5)
    roll.connect(low).connect(env).connect(ambience)
    roll.start()
    roll.stop(now + 3.55)
  }
  let profile: Gearbox['engine'] | undefined
  let formula: ReturnType<typeof formulaSound> | undefined
  function update(
    box: Gearbox, gas: boolean, boost: boolean, weather: Weather, speed: number,
    shot?: { rev: number; distance: number; throttle?: number },
  ) {
    const e = box.engine,
      now = ctx.currentTime
    ambience.gain.setTargetAtTime(1, now, 0.09)
    rain.setTargetAtTime(weather.air.rain * 0.065, now, 0.2)
    wind.setTargetAtTime(0.13 * Math.min(1, speed / 100) + weather.air.storm * 0.09, now, 0.18)
    const rpm = shot ? e.idle + shot.rev * (e.red - e.idle) : box.rpm
    const level = shot ? Math.min(1, 8 / (4 + shot.distance)) : 1
    if (box.formula) {
      if (profile !== e) output.gain.setTargetAtTime(0, now, 0.008)
      profile = e
      formula ??= formulaSound(ctx, air, noise)
      formula.update(box, rpm, gas || boost, speed, level, !!shot, now, shot?.throttle)
      return
    }
    if (profile !== e) {
      formula?.mute()
      block.setPeriodicWave(waves.get(e)!)
      profile = e
    }
    const rev = rpm / e.red,
      base = rpm / 60
    block.frequency.setTargetAtTime(base, now, 0.022)
    exhaust.frequency.setTargetAtTime(((base * e.cylinders) / 4) * 1.007, now, 0.026)
    whine.frequency.setTargetAtTime(base * (e.cylinders + 0.5), now, 0.03)
    filter.frequency.setTargetAtTime(180 + e.filter * rev * (gas || boost ? 1.35 : 0.73), now, 0.045)
    hiss.gain.setTargetAtTime(boost ? 0.56 : rev * 0.14, now, 0.05)
    const volume =
      (0.06 + rev * 0.07 + (gas || boost ? 0.07 : 0) + box.blip * 0.065) * (1 - box.cut * 0.7)
    output.gain.setTargetAtTime(volume * level, now, 0.018)
  }
  function pop() {
    if (profile === engines[6]) return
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
  function mute(tail?: number) {
    formula?.mute(ctx.currentTime, tail)
    ambience.gain.setTargetAtTime(0, ctx.currentTime, tail ?? 0.012)
    output.gain.setTargetAtTime(0, ctx.currentTime, tail ?? 0.012)
  }
  return { update, pop, mute, thunder }
}
