const STORAGE_KEY = 'nr.volume'
const buses = new WeakMap<BaseAudioContext, GainNode>()
const liveGains = new Set<GainNode>()

let volume = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return 1
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 1
  } catch {
    return 1
  }
})()

let muted = false

function applyGain() {
  const target = muted ? 0 : volume
  for (const gain of liveGains) {
    try {
      gain.gain.value = target
    } catch {}
  }
}

export function getVolume(): number {
  return volume
}

export function setVolume(next: number) {
  volume = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 1))
  try {
    localStorage.setItem(STORAGE_KEY, String(volume))
  } catch {}
  applyGain()
}

export function setAudioMuted(next: boolean) {
  muted = next
  applyGain()
}

export function audioOutput(ctx: BaseAudioContext): AudioNode {
  if (typeof ctx.createGain !== 'function') return ctx.destination
  const existing = buses.get(ctx)
  if (existing) return existing
  const gain = ctx.createGain()
  gain.gain.value = muted ? 0 : volume
  gain.connect(ctx.destination)
  buses.set(ctx, gain)
  liveGains.add(gain)
  return gain
}
