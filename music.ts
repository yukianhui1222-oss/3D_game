// A sixteen-bar synth track at 120 BPM. Render once and loop on the audio
// clock so a slow frame or loading a different track can't break the beat.
import { audioOutput } from './audio-bus.ts'
export const sampleRate = 24000
export function soundtrack() {
  const beat = sampleRate / 2
  const pcm = new Float32Array(64 * beat)
  const tau = 2 * Math.PI
  const chords = [
    [38, 57, 60, 65, 69], [34, 53, 57, 62, 65],
    [41, 57, 60, 64, 69], [36, 55, 59, 62, 67],
  ]
  const motif = [0, 2, 1, 3, 2, 1, 2, 1]
  function note(at: number, midi: number, beats: number, volume: number, pad = false) {
    const step = tau * 440 * 2 ** ((midi - 69) / 12) / sampleRate
    const start = Math.round(at * beat)
    const length = Math.round(beats * beat)
    for (let i = 0; i < length; i++) {
      const phase = i * step
      const env = Math.min(1, i / (pad ? 3600 : 120)) * (1 - i / length) ** (pad ? 1 : 2)
      const tone = Math.sin(phase) + (pad ? 0.55 * Math.sin(phase * 1.004) : 0.32 * Math.sin(phase * 2))
      pcm[(start + i) % pcm.length] += volume * env * tone
    }
  }
  for (let bar = 0; bar < 16; bar++) {
    const [bass, ...notes] = chords[bar % 4]
    const start = bar * 4
    for (const pitch of notes) note(start, pitch, 4.8, 0.052, true)
    for (let i = 0; i < 8; i++) {
      const at = start + i / 2
      if (i !== 6) note(at, bass + (i === 5 ? 12 : 0), 0.56, 0.23)
      if (bar < 12 || i % 2 === 0) {
        const pitch = notes[motif[(i + (bar % 2) * 3) % 8]] + (bar >= 8 && i === 3 ? 12 : 0)
        note(at, pitch, 0.75, 0.092)
        note(at + 0.75, pitch, 0.68, 0.031)
      }
    }
  }
  let seed = 17
  for (let i = 0; i < pcm.length; i++) {
    const t = (i % beat) / sampleRate
    const offbeat = Math.max(0, t - 0.25)
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    const kick = Math.sin(tau * (52 * t + 1.6 * (1 - Math.exp(-58 * t)))) * Math.exp(-17 * t)
    const snare = Math.floor(i / beat) % 2 ? 0.14 * Math.exp(-27 * t) : 0
    const hat = offbeat ? 0.055 * Math.exp(-69 * offbeat) : 0
    pcm[i] = pcm[i] * (1 - 0.45 * Math.exp(-14 * t)) + 0.42 * kick + noise * (snare + hat)
  }
  return pcm
}

export function playMusic(ctx: AudioContext, data: Float32Array) {
  const buffer = ctx.createBuffer(1, data.length, sampleRate)
  buffer.getChannelData(0).set(data)
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = 0
  source.buffer = buffer
  source.loop = true
  source.connect(gain).connect(audioOutput(ctx))
  source.start()
  let level = 0
  return (next: number) => {
    if (level === next) return
    level = next
    gain.gain.setTargetAtTime(level, ctx.currentTime, 0.12)
  }
}
