import { clamp, type Circuit } from './race.ts'
import { qualifyingTimes, RivalField, type Rival } from './rivals.ts'

import { PitRun, type Tyre } from './pit.ts'
type Phase = 'idle' | 'qualifying' | 'race' | 'finished'
type Splits = [number | null, number | null, number | null]
type Sample = [time: number, distance: number, offset: number, angle: number]
const empty = (): Splits => [null, null, null]
const sampleLimit = 6000

function interpolate(a: Sample, b: Sample, t: number): Sample {
  const f = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1)
  const turn = b[3] - a[3]
  return [
    t,
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
    a[3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * f,
  ]
}

function loadReplay(key: string, length: number): Sample[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw.length > 600000) return []
    const rows = JSON.parse(raw)
    if (
      Array.isArray(rows) &&
      rows.length >= 2 &&
      rows.length <= sampleLimit &&
      rows.every(
        (row, i) =>
          Array.isArray(row) &&
          row.length === 4 &&
          row.every(Number.isFinite) &&
          (i ? row[0] > rows[i - 1][0] : row[0] === 0) &&
          Math.abs(row[2]) <= 12 &&
          Math.abs(row[1]) <= length + 1,
      ) &&
      Math.abs(rows.at(-1)[1] - length) < 0.01
    )
      return rows
  } catch {
    /* Private browsing or a corrupt local replay. */
  }
  return []
}

export class RaceControl {
  readonly field = new RivalField()
  private phase: Phase = 'idle'
  private qualify = false
  private grid: number[] = []
  private key = ''
  private length = 0
  private lap = 1
  private totalLaps = 2
  private startTime = 0
  private splitTime = 0
  private sector = 0
  private sectors = empty()
  private last = empty()
  private valid = true
  private previous: Sample = [0, 0, 0, 0]
  private recording: Sample[] = []
  private replay: Sample[] = []
  private firstPass: number[] = []

  private setReplay(samples: Sample[]) {
    this.replay = samples
    this.firstPass = []
    let high = -Infinity
    for (let i = 0; i < samples.length; i++) {
      if (samples[i][1] <= high) continue
      high = samples[i][1]
      this.firstPass.push(i)
    }
  }

  // Seek by distance, then use the actual preceding sample. A spin or stop
  // in the reference lap must not spread lost time over earlier corners.
  private delta(lapTime: number) {
    const distance = this.previous[1] - (this.lap - 1) * this.length
    if (!this.valid || !this.firstPass.length || distance <= 0 ||
        (this.phase !== 'race' && !this.qualifying)) return null
    let lo = 0, hi = this.firstPass.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.replay[this.firstPass[mid]][1] < distance) lo = mid + 1
      else hi = mid
    }
    const i = this.firstPass[lo]
    if (!i) return null
    const [t, d] = this.replay[i - 1], [end, next] = this.replay[i]
    return lapTime - (t + (end - t) * (distance - d) / (next - d))
  }
  private sessionBest: number | null = null
  private best: number | null = null
  pits = new PitRun('', 1, 2, 0)

  get qualifying() {
    return this.phase === 'qualifying'
  }
  setLaps(n: number) {
    this.totalLaps = clamp(Math.round(n), 1, 20)
  }
  get laps() {
    return this.totalLaps
  }
  get finishTime() {
    return this.phase === 'finished' && this.lap === this.totalLaps ? this.previous[0] : null
  }
  requestQualifying(enabled: boolean) {
    this.qualify = enabled
  }

  clear() {
    this.field.overtaking.reset()
    this.phase = 'idle'
    this.qualify = false
    this.grid = []
    this.pits = new PitRun('', 1, this.laps, 0)
  }

  begin(course: Circuit, setup: string, wet: number, solo: boolean, fresh: boolean, team = 0, opponents = 4, formula = false) {
    const key = 'neon.ghost.v1.' + course.id + '.' + setup
    if (key !== this.key || fresh || !solo) this.grid = []
    this.phase = solo && (this.qualify || (!fresh && this.qualifying)) ? 'qualifying' : 'race'
    this.qualify = false
    if (this.qualifying) this.grid = qualifyingTimes(course, wet, opponents, formula)
    this.length = course.length
    if (this.key !== key) {
      this.key = key
      this.setReplay(loadReplay(key, course.length))
    }
    this.sessionBest = null
    this.best = this.replay.at(-1)?.[0] ?? null
    this.lap = 1
    this.startTime = this.splitTime = this.sector = 0
    this.sectors = empty()
    this.last = empty()
    this.valid = true
    this.previous = [0, 0, 0, course.yaw(0)]
    this.recording = [this.previous]
    this.pits = new PitRun(course.id, course.length, this.qualifying ? 1 : this.laps, team, wet)
    this.field.reset(Math.floor(Math.random() * 4294967296))
  }

  gridSlot(i: number) {
    return this.grid.indexOf(i)
  }

  // The player always occupies distance zero. Translate the staggered grid
  // around that slot to preserve the existing two-lap progress counter.
  placeRival(car: Rival, i: number) {
    if (this.qualifying || i >= this.grid.length - 1) return
    const gap = this.gridSlot(this.grid.length - 1) - this.gridSlot(i)
    car.d = 8 * gap
    car.side = gap % 2 ? -3.8 : 3.8
  }

  requestPit(tyre: Tyre) { return this.phase === 'race' && this.pits.request(tyre) }
  cancelPit() { this.pits.request(null) }

  resetCar() {
    this.field.overtaking.resetPlayer()
    this.invalidateLap()
  }
  invalidateLap() {
    if (!this.valid) return
    this.valid = false
    this.recording = []
  }
  grip(wet: number) { return this.phase === 'idle' ? 1 : this.pits.grip(wet) }

  private record(sample: Sample) {
    if (!this.valid || this.recording.length >= sampleLimit) return
    this.recording.push([
      sample[0] - this.startTime,
      sample[1] - (this.lap - 1) * this.length,
      sample[2],
      sample[3],
    ])
  }

  // Use unwrapped progress, not nearest-point coordinates. A reverse crossing
  // cannot repeat an already completed split. Return true only on grid release.
  update(t: number, d: number, offset: number, angle: number, penalty: number) {
    if (this.phase !== 'race' && !this.qualifying) return false
    if (Math.abs(offset) > 12) this.valid = false
    const current: Sample = [t, d, offset, angle]
    const prev = this.previous
    this.previous = current
    const line = (this.lap - 1 + (this.sector + 1) / 3) * this.length
    if (d < line || d <= prev[1]) {
      if (t - this.startTime >= this.recording.length * 0.1) this.record(current)
      return false
    }
    const crossing = prev[0] + ((t - prev[0]) * (line - prev[1])) / (d - prev[1])
    this.sectors[this.sector++] = crossing - this.splitTime
    this.splitTime = crossing
    if (this.sector !== 3) return false
    const end = interpolate(prev, current, crossing)
    this.last = this.sectors
    const duration = crossing - this.startTime
    if (this.valid) this.sessionBest = Math.min(this.sessionBest ?? Infinity, duration)
    if (this.valid && (this.best === null || duration < this.best)) {
      this.best = duration
      if (this.recording.length < sampleLimit) {
        this.record(end)
        this.setReplay(this.recording)
        try {
          localStorage.setItem(this.key, JSON.stringify(this.replay))
        } catch {
          /* Keep in memory. */
        }
      }
    }
    if (this.qualifying) {
      const times = [...this.grid, this.valid ? duration + penalty : Infinity]
      this.grid = times.map((_, i) => i).sort((a, b) => times[a] - times[b])
      this.phase = 'finished'
      return true
    }
    if (this.lap >= this.totalLaps) {
      this.previous = end
      this.phase = 'finished'
      return false
    }
    this.lap++
    this.startTime = crossing
    this.sector = 0
    this.sectors = empty()
    this.valid = true
    this.recording = []
    this.record(end)
    return false
  }

  get drsOpen() {
    return this.phase === 'race' && this.field.overtaking.player.drs === 'open'
  }

  snapshot() {
    const lapTime = this.previous[0] - this.startTime
    let ghost = null
    if (this.phase !== 'idle' && this.replay.length && lapTime <= this.replay.at(-1)![0]) {
      let lo = 0,
        hi = this.replay.length - 1
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (this.replay[mid][0] < lapTime) lo = mid
        else hi = mid
      }
      const [, d, offset, angle] = interpolate(this.replay[lo], this.replay[hi], lapTime)
      ghost = { d, offset, angle }
    }
    return {
      phase: this.phase,
      draft: this.phase === 'race' ? this.field.overtaking.player.draft : 0,
      drs: this.phase === 'race' ? this.field.overtaking.player.drs : 'off',
      lap: this.lap,
      lapTime,
      delta: this.delta(lapTime),
      valid: this.valid,
      bestLap: this.best,
      sessionBest: this.sessionBest,
      sectorTimes: [...this.sectors],
      lastSectors: [...this.last],
      ghost,
      gridPosition: this.grid.length && !this.qualifying ? this.gridSlot(this.grid.length - 1) + 1 : null,
      pitState: this.pits.locked ? 'servicing' : this.pits.active ? (this.pits.s >= this.pits.layout.limitOut ? 'exit' : 'entry') :
        this.pits.requested ? 'requested' : 'none',
      pitSeconds: this.pits.remaining,
      compound: this.pits.compound,
      tyreLife: this.pits.life,
      tyreTemperature: Math.round(this.pits.temperature),
      puncture: this.pits.puncture,
      wingDamage: this.pits.wingDamage,
      floorDamage: this.pits.floorDamage,
      engineDamage: this.pits.engineDamage,
      localWater: this.pits.localWater,
      tyreChanges: this.pits.changes,
      requestedCompound: this.pits.requested,
    }
  }
}

export const raceControl = new RaceControl()
