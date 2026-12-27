export const presets = ['AUTO', 'PERFORMANCE', 'QUALITY'] as const
const budgets = [2560 * 1440, 1600 * 900, 3840 * 2160]

export class Graphics {
  mode: number
  scale = 1
  private seconds = 0
  private frames = 0
  private fast = 0
  constructor(mode = 0) {
    this.mode = Number.isInteger(mode) && presets[mode] ? mode : 0
  }
  reset() {
    this.seconds = this.frames = this.fast = 0
  }
  cycle() {
    this.mode = (this.mode + 1) % presets.length
    this.scale = 1
    this.reset()
    return presets[this.mode]
  }
  ratio(w: number, h: number, dpr: number) {
    return this.scale * Math.min(dpr || 1, 2, Math.sqrt(budgets[this.mode] / Math.max(1, w * h)),
      8192 / Math.max(1, w, h))
  }
  get mirrorInterval() {
    return 1000 / (this.mode === 1 || this.scale < .85 ? 24 : this.mode === 2 ? 60 : 30)
  }
  sample(seconds: number) {
    if (this.mode === 2 || !(seconds > 0 && seconds < .15)) return false
    this.seconds += seconds
    if (++this.frames < 10 || this.seconds < .8) return false
    const fps = this.frames / this.seconds
    this.seconds = this.frames = 0
    this.fast = fps > 55 ? this.fast + 1 : 0
    const before = this.scale
    if (fps < 39) this.scale = Math.max(.65, this.scale - (fps < 28 ? .1 : .05))
    else if (this.fast >= 4) {
      this.scale = Math.min(1, this.scale + .05)
      this.fast = 0
    }
    return before !== this.scale
  }
}
