// Keep the original five indices for saved garage preferences.
export const skies = [
  ['Dusk', 'Sunset', 'Warm light · dry'],
  ['Rain', 'Night rain', 'Wet asphalt · reduced grip'],
  ['Day', 'Daylight', 'Clear skies · dry'],
  ['Night', 'Night', 'Headlights · dry'],
  ['Auto', 'Day / night', 'Two-minute cycle · dry'],
  ['Drizzle', 'Light rain', 'Light spray · damp'],
  ['Heavy', 'Heavy rain', 'Standing water · low grip'],
  ['Storm', 'Thunderstorm', 'Lightning · heavy rain'],
  ['Fog', 'Dense fog', 'Short visibility · dry'],
  ['Dynamic', 'Dynamic', 'Changing skies · wet & dry'],
] as const
export type Air = { day: number; night: number; rain: number; mist: number; storm: number }
const presets: Air[] = [
  [0, 0, 0, 0, 0],
  [0, 1, 0.58, 0.18, 0],
  [1, 0, 0, 0, 0],
  [0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0],
  [0.82, 0, 0.25, 0.1, 0],
  [0.46, 0, 0.91, 0.35, 0],
  [0, 0.88, 1, 0.49, 1],
  [0.75, 0, 0, 1, 0],
  [1, 0, 0, 0, 0],
].map(([day, night, rain, mist, storm]) => ({ day, night, rain, mist, storm }))
const channels = ['day', 'night', 'rain', 'mist', 'storm'] as const
export type Forecast = {seconds:number; rain:number}
export type Front = {segment:number; air:Air; wet:number; forecast?:Forecast}
export class Weather {
  mode = 0
  segment = 0
  time = 0
  air = { ...presets[0] }
  wet = 0
  flash = 0
  private raceLength = 0
  private remote = false
  private next = 0
  private upcoming = 2
  private remoteRain = 0
  get forecast():Forecast|undefined {
    if(this.mode!==9) return undefined
    return {seconds:Math.max(0,this.next-this.time),rain:this.remote?this.remoteRain:presets[this.upcoming].rain}
  }
  private chooseFront() {
    const options=presets[this.segment].rain>0?[2,0,8,3]:[5,6,7,1]
    this.upcoming=options[Math.floor(this.random()*4)]
  }
  private lightning = 0
  private thunder = 0
  private random: () => number
  constructor(random = Math.random) {
    this.random = random
  }
  reset(mode: number, raceLength = 0) {
    this.raceLength = raceLength
    this.remote = false
    this.mode = mode
    this.segment = mode === 9 ? 2 : mode
    Object.assign(this.air, presets[this.segment])
    this.wet = this.air.rain
    this.time = this.flash = this.thunder = 0
    this.next = 8 + this.random() * 6
    if(mode===9) this.chooseFront()
    this.lightning = 3 + this.random() * 4
  }
  // A multiplayer room supplies the front and the surface. Between snapshots
  // keep interpolating the same target rather than rolling local weather.
  sync(segment: number, air: Air, wet: number, forecast?:Forecast) {
    if(forecast){this.next=this.time+forecast.seconds;this.remoteRain=forecast.rain}
    if (this.mode !== 9 || !presets[segment]) return
    this.remote = true
    this.segment = segment
    Object.assign(this.air, air)
    this.wet = wet
  }
  // Alternate clear spells with randomly chosen fronts. Physics, audio and
  // graphics all sample this one race clock, including after a checkpoint reset.
  advance(dt: number) {
    this.time += dt
    if (this.mode === 9 && !this.remote && this.time >= this.next) {
      this.segment = this.upcoming
      this.chooseFront()
      // Allow a lap to reach the box and some running on the new set.
      const duration = this.raceLength ? Math.max(65, this.raceLength / 38)
        : presets[this.segment].rain ? 18 : 25
      this.next = this.time + duration + this.random() * 14
    }
    const a = this.air
    if (this.mode === 4) {
      const phase = Math.sin((this.time * Math.PI) / 60)
      a.day = Math.max(0, phase)
      a.night = Math.max(0, -phase)
    } else if (this.mode === 9) {
      for (const k of channels) a[k] += (presets[this.segment][k] - a[k]) * (1 - Math.exp(-dt / 2.9))
    }
    this.wet += (a.rain - this.wet) * (1 - Math.exp(-dt / (a.rain > this.wet ? 3.8 : 7.2)))
    this.flash = Math.max(0, this.flash - dt * 2.8)
    if (a.storm > 0.56 && (this.lightning -= dt) <= 0) {
      this.lightning = 6 + this.random() * 10
      this.thunder = 0.8 + this.random() * 1.9
      this.flash = 0.84
    }
    return this.thunder > 0 && (this.thunder -= dt) <= 0
  }
  get lamps() {
    return Math.min(1, this.air.night * 1.5 + this.air.mist * 1.4 + this.air.rain * 1.3)
  }
  get condition() {
    const { day, night, mist, rain, storm } = this.air
    return storm > 0.55
      ? 'Storm'
      : mist > 0.55
        ? 'Fog'
        : rain > 0.74
          ? 'Heavy rain'
          : rain > 0.36
            ? 'Rain'
            : rain > 0.07
              ? 'Drizzle'
              : day > 0.42
                ? 'Day'
                : night > 0.42
                  ? 'Night'
                  : 'Dusk'
  }
  get surface() {
    return this.wet > 0.42 ? 'Wet' : this.wet > 0.07 ? 'Damp' : 'Dry'
  }
}
export const gripFactor = (wet: number) => 1 - 0.32 * wet
export const brakingFactor = (wet: number) => 1 - 0.27 * wet
