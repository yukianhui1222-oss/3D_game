import type { Action } from './bindings.ts'

type Pad = Pick<Gamepad, 'mapping' | 'index' | 'axes' | 'buttons' | 'connected'> &
  Partial<Pick<Gamepad, 'vibrationActuator'>>

const presses: [number, Action][] = [
  [9, 'pause'], [1, 'camera'], [3, 'reset'], [4, 'downshift'], [5, 'upshift'],
  [12, 'engineer'], [13, 'limiter'], [14, 'boxMedium'], [15, 'boxWet'],
]

function axis(value: number, dead: number) {
  if (!Number.isFinite(value) || Math.abs(value) <= dead) return 0
  return Math.sign(value) * (Math.min(1, Math.abs(value)) - dead) / (1 - dead)
}

export class DriverPad {
  steer = 0
  throttle = 0
  brake = 0
  private held = 0
  private index = -1
  private driving = false
  private actuator?: GamepadHapticActuator
  private nextPulse = 0

  pulse(impact: boolean, now: number) {
    if (!this.driving || !this.actuator || now < this.nextPulse) return
    this.nextPulse = now + (impact ? 300 : 125)
    try {
      void this.actuator.playEffect('dual-rumble', {
        duration: impact ? 110 : 38,
        strongMagnitude: impact ? .45 : .03,
        weakMagnitude: impact ? .32 : .15,
      }).catch(() => {})
    } catch { /* Some browsers expose the actuator without effect support. */ }
  }

  down(action: Action) {
    if (action === 'throttle') return this.throttle > 0
    if (action === 'brake') return this.brake > 0
    if (action === 'drift') return !!(this.held & 4)
    if (action === 'nitro') return !!(this.held & 1)
    return false
  }

  clear() {
    this.index = -1
    this.held = this.steer = this.throttle = this.brake = 0
    this.driving = false
    this.actuator = undefined
  }

  // Only the pad in use can pause a race on disconnect. Ignore neutral pads
  // and suppress one-shot commands already held at the first sample.
  sample(pads: readonly (Pad | null)[], send: (action: Action) => void) {
    const current = pads.find(p => p?.connected && p.index === this.index && p.mapping === 'standard')
    if (!current && this.driving) {
      this.clear()
      return true
    }
    const active = pads.find(p => p?.connected && p.mapping === 'standard' &&
      (Math.abs(p.axes[0]) > .14 || p.buttons.some(b => b.pressed || b.value > .06)))
    const pad = this.driving ? current : active ?? current ?? pads.find(p => p?.connected && p.mapping === 'standard')
    if (!pad) {
      this.clear()
      return false
    }
    const x = axis(pad.axes[0], .14)
    this.steer = x * (.58 + .42 * x * x)
    this.throttle = axis(pad.buttons[7]?.value, .06)
    this.brake = axis(pad.buttons[6]?.value, .06)
    let held = 0
    for (let i = 0; i < 16; i++) if (pad.buttons[i]?.pressed) held |= 1 << i
    const edge = current && pad.index === current.index ? held & ~this.held : 0
    this.actuator = pad.vibrationActuator
    this.index = pad.index
    this.held = held
    this.driving ||= !!(this.steer || this.brake || this.throttle || (held & 5))
    for (const [button, action] of presses) {
      if (edge & (1 << button)) {
        send(action)
        break
      }
    }
    return false
  }
}
