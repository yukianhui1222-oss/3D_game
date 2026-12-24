import type { Gearbox } from './gearbox.ts'
import { clamp } from './race.ts'
import { audioOutput } from './audio-bus.ts'

// Six slightly unequal combustion pulses per two crank rotations. The pulse
// width and the two exhaust banks give the V6 its engine orders, not a pitch
// shifted recording. Web Audio band-limits each wave as the engine revs.
export function combustion(load: number) {
  const real = new Float32Array(61),
    imag = new Float32Array(61)
  const pulses = [1, 0.55, 0.87, 0.64, 0.78, 0.47]
  for (let n = 1; n < real.length; n++) {
    const envelope = Math.exp(-n / (9 + load * 17))
    for (let i = 0; i < pulses.length; i++) {
      const angle = 2 * Math.PI * n * (i / 6 + (i % 2 ? 0.011 : 0))
      const weight = envelope * pulses[i] * (i % 2 ? 0.67 + load * 0.15 : 1)
      real[n] += Math.cos(angle) * weight
      imag[n] += Math.sin(angle) * weight
    }
  }
  return { real, imag }
}

export function formulaSound(ctx: BaseAudioContext, air: AudioNode, noise: AudioBuffer) {
  const bus = ctx.createGain(),
    engine = ctx.createGain()
  bus.gain.value = 0
  bus.connect(audioOutput(ctx))
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.Q.value = 0.4
  engine.connect(lowpass).connect(bus)

  function oscillator(target: AudioNode, load?: number) {
    const source = ctx.createOscillator(),
      level = ctx.createGain()
    level.gain.value = 0
    if (load !== undefined) {
      const wave = combustion(load)
      source.setPeriodicWave(ctx.createPeriodicWave(wave.real, wave.imag))
    }
    source.connect(level).connect(target)
    source.start()
    return { hz: source.frequency, amp: level.gain }
  }
  const pipes = oscillator(engine, 1),
    closed = oscillator(engine, 0)
  const mechanical = oscillator(bus),
    turbo = oscillator(bus)
  // A low exhaust resonance under the moving band of intake noise.
  const rumble = ctx.createBiquadFilter(),
    bass = ctx.createGain()
  rumble.type = 'bandpass'
  rumble.Q.value = 0.9
  rumble.frequency.value = 235
  bass.gain.value = 1.5
  engine.connect(rumble).connect(bass).connect(bus)
  // A short pair of reflections from the cockpit and airbox broadens the
  // engine note. The two delays are fixed in time, not locked to shaft RPM.
  for (const side of [-1, 1]) {
    const delay = ctx.createDelay(0.05),
      pan = ctx.createStereoPanner(),
      reflection = ctx.createGain()
    delay.delayTime.value = side === 1 ? 0.0097 : 0.0151
    reflection.gain.value = 0.38
    pan.pan.value = side * 0.78
    lowpass.connect(delay).connect(reflection).connect(pan).connect(bus)
  }
  const rasp = ctx.createBiquadFilter(),
    roar = ctx.createGain()
  rasp.type = 'bandpass'
  rasp.Q.value = 1.6
  roar.gain.value = 0
  air.connect(rasp).connect(roar).connect(bus)
  // Airflow modulates the combustion harmonics so sustained high RPM has
  // texture, while the compressor and transmission have independent inertia.
  const flutter = ctx.createBiquadFilter(),
    depth = ctx.createGain()
  flutter.type = 'lowpass'
  flutter.frequency.value = 85
  depth.gain.value = 3.9
  air.connect(flutter).connect(depth).connect(engine.gain)
  const jitter = ctx.createGain()
  jitter.gain.value = 9
  flutter.connect(jitter)
  jitter.connect(pipes.hz)
  jitter.connect(closed.hz)
  const intake = ctx.createBiquadFilter(),
    hiss = ctx.createGain()
  intake.type = 'bandpass'
  intake.Q.value = 0.75
  hiss.gain.value = 0
  air.connect(intake).connect(hiss).connect(bus)

  function transient(now: number, down: boolean) {
    // A short engagement knock followed by the rasp of the exhaust cut.
    const hit = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      volume = ctx.createGain()
    hit.buffer = noise
    filter.type = 'bandpass'
    filter.Q.value = 1.4
    filter.frequency.setValueAtTime(down ? 1500 : 3000, now)
    filter.frequency.exponentialRampToValueAtTime(310, now + 0.055)
    volume.gain.setValueAtTime(0.001, now)
    volume.gain.exponentialRampToValueAtTime(down ? 0.85 : 1.1, now + 0.003)
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.084)
    hit.connect(filter).connect(volume).connect(bus)
    hit.start(now, Math.random() * 0.7, 0.09)
    const knock = ctx.createOscillator(),
      env = ctx.createGain()
    knock.frequency.setValueAtTime(down ? 245 : 185, now)
    knock.frequency.exponentialRampToValueAtTime(70, now + 0.047)
    env.gain.setValueAtTime(0.55, now)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.068)
    knock.connect(env).connect(bus)
    knock.start(now)
    knock.stop(now + 0.07)
  }

  let gear = 0,
    loaded = false,
    pressure = 0,
    last = 0
  function update(
    box: Gearbox,
    rpm: number,
    gas: boolean,
    speed: number,
    level: number,
    film: boolean,
    now = ctx.currentTime,
    throttle = gas ? 1 : 0,
  ) {
    const rev = clamp(rpm / box.engine.red, 0, 1)
    const dt = clamp(now - last, 0, 0.1)
    const torque = throttle * rev
    pressure += (torque - pressure) * (1 - Math.exp(-dt * (torque > pressure ? 7 : 3.2)))
    const shift = !film && !box.reverse && speed > 7 && gear && gear !== box.gear
    const down = box.gear < gear
    if (shift) transient(now, down)
    const blip = film ? 0 : box.blip
    const cut = film ? 0 : box.cut
    const limiter = !film && box.manual && rev > 0.99 && gas && Math.sin(now * 94) > 0
    const drive = Math.max(throttle, blip)
    const cycle = rpm / 120
    // Vary the bank balance as the exhaust resonates through its rev range.
    const resonance = 0.5 + 0.5 * Math.sin(rev * 25)
    rasp.frequency.setTargetAtTime(180 + rev * 780, now, 0.015)
    roar.gain.setTargetAtTime((0.21 + 0.47 * drive) * rev * (1 - 0.9 * cut), now, 0.008)
    const slew = shift ? 0.005 : film ? 0.035 : 0.012
    pipes.hz.setTargetAtTime(cycle, now, slew)
    closed.hz.setTargetAtTime(cycle, now, slew)
    pipes.amp.setTargetAtTime(
      (0.15 + drive * 0.56) * (limiter ? 0.16 : 1 - cut * 0.93),
      now,
      cut ? 0.002 : 0.01,
    )
    closed.amp.setTargetAtTime((0.32 - drive * 0.19) * (1 - cut) * (0.7 + resonance * 0.6), now, 0.016)
    lowpass.frequency.setTargetAtTime(950 + rev * (1500 + drive * 3050), now, 0.017)
    mechanical.hz.setTargetAtTime((rpm / 60) * (9.5 - box.gear * 0.19), now, 0.015)
    mechanical.amp.setTargetAtTime(rev * (gas ? 0.042 : 0.082), now, 0.019)
    turbo.hz.setTargetAtTime(770 + pressure * 2190, now, 0.065)
    turbo.amp.setTargetAtTime(pressure * (gas ? 0.034 : 0.057), now, 0.046)
    intake.frequency.setTargetAtTime(680 + rev * 2600, now, 0.04)
    if (gas && !loaded) hiss.gain.cancelScheduledValues(now)
    if (loaded && !gas && pressure > 0.45) {
      hiss.gain.setTargetAtTime(0.48 * pressure, now, 0.008)
      hiss.gain.setTargetAtTime(0.065, now + 0.046, 0.075)
    } else if (gas || pressure < 0.45) hiss.gain.setTargetAtTime(0.032 + drive * rev * 0.15, now, 0.034)
    bus.gain.setTargetAtTime(level * (0.126 + rev * 0.14 + drive * 0.045), now, film ? 0.045 : 0.012)
    loaded = gas
    gear = film ? 0 : box.gear
    last = now
  }
  function mute(now = ctx.currentTime, tail = 0.009) {
    bus.gain.setTargetAtTime(0, now, tail)
    gear = pressure = 0
    loaded = false
  }
  return { update, mute }
}
