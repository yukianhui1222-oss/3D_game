import type { Lang } from './i18n.ts'

type Rival = { id: string; d: number }
type Sample = { time: number; d: number }
type Report = { place: number; behind?: number; ahead?: number; catchIn?: number }

// Measure the interval at the same point on the circuit. Distances include completed laps.
function interval(history: Sample[], now: number, distance: number) {
  for (let i = history.length - 1; i > 0; i--) {
    const a = history[i - 1], b = history[i]
    if (a.d <= distance && distance <= b.d && b.d > a.d) {
      const crossed = a.time + (b.time - a.time) * (distance - a.d) / (b.d - a.d)
      return now - crossed
    }
  }
}

export function engineerLine(lang: Lang, { place, behind, ahead, catchIn }: Report) {
  const zh = lang === 'zh'
  let line = zh ? `目前第${place}名。` : `P ${place}.`
  if (behind !== undefined) {
    const gap = Math.max(0.1, behind).toFixed(1)
    if (behind < 0.15) return line + (zh ? '后车已经贴上来了。' : ' Car right on your gearbox.')
    line += zh ? `后车落后${gap}秒。` : ` Gap behind, ${gap} seconds.`
    if (catchIn !== undefined)
      line += zh ? `照这个速度，大约${catchIn}秒后追上你。` : ` At this rate they'll catch you in about ${catchIn} seconds.`
    else if (behind < 0.8) line += zh ? '注意防守。' : ' Watch your mirrors.'
  } else if (ahead !== undefined) {
    const gap = Math.max(0.1, ahead).toFixed(1)
    line += zh ? `距前车${gap}秒。` : ` Gap ahead, ${gap} seconds.`
  }
  return line
}

export class RaceEngineer {
  private player: Sample[] = []
  private leader: Sample[] = []
  private trend: Sample[] = []
  private frontId: string | undefined = undefined
  private backId: string | undefined = undefined
  private place = 0
  private stableSince = 0
  private reported = 0
  private lastCall = -Infinity
  private pressure = false
  private catching = false

  reset() {
    Object.assign(this, new RaceEngineer())
  }

  // Sample at 4 Hz. A distance reset, overtake or rival swap invalidates the old trend.
  update(now: number, d: number, rivals: Rival[], lapLength: number): Report | undefined {
    const last = this.player.at(-1)
    if (last && (now < last.time || d < last.d - 1 || now - last.time > 1)) this.reset()
    else if (last && now - last.time < 0.24) return
    let front: Rival | undefined, back: Rival | undefined, place = 1
    for (const car of rivals) {
      if (car.d > d) {
        place++
        if (!front || car.d < front.d) front = car
      } else if (!back || car.d > back.d) back = car
    }
    if (place !== this.place) {
      this.place = place
      this.stableSince = now
    }
    if (front?.id !== this.frontId) {
      this.frontId = front?.id
      this.leader.length = 0
    }
    if (back?.id !== this.backId) {
      this.backId = back?.id
      this.trend.length = 0
      this.pressure = this.catching = false
    }
    this.player.push({ time: now, d })
    if (front) this.leader.push({ time: now, d: front.d })
    for (const history of [this.player, this.leader])
      while (history.length && history[0].time < now - 45) history.shift()
    const behind = back && d - back.d < lapLength ? interval(this.player, now, back.d) : undefined
    const ahead = front && front.d - d < lapLength ? interval(this.leader, now, d) : undefined
    let catchIn: number | undefined
    if (behind === undefined) this.trend.length = 0
    else {
      this.trend.push({ time: now, d: behind })
      while (this.trend[0].time < now - 6) this.trend.shift()
      const first = this.trend[0], mid = this.trend[Math.floor(this.trend.length / 2)]
      const duration = now - first.time
      if (duration >= 5 && first.d - mid.d > 0.12 && mid.d - behind > 0.12) {
        const eta = Math.round(behind * duration / (first.d - behind))
        if (eta >= 5 && eta <= 45) catchIn = eta
      }
    }
    const pressure = behind !== undefined && behind < 0.8
    if (behind === undefined || behind > 1.25) this.pressure = false
    if (!catchIn) this.catching = false
    const since = now - this.lastCall
    if (!rivals.length || now < 7 || now - this.stableSince < 1.5 || since < 8) return
    if (place === this.reported && since < 25 && !(pressure && !this.pressure) && !(catchIn && !this.catching)) return
    this.reported = place
    this.lastCall = now
    this.pressure = pressure
    this.catching = !!catchIn
    return { place, behind, ahead: !back ? ahead : undefined, catchIn }
  }
}
