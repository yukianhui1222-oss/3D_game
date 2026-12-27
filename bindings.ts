export const labels = {
  throttle: 'Accelerate',
  brake: 'Brake / Reverse',
  left: 'Steer left',
  right: 'Steer right',
  drift: 'Drift',
  nitro: 'Nitro',
  graphics: 'Graphics preset',
  camera: 'Camera',
  reset: 'Reset vehicle',
  pause: 'Pause / Resume',
  upshift: 'Shift up',
  downshift: 'Shift down',
  racingLine: 'Racing line',
  limiter: 'Pit speed limiter',
  transmission: 'Auto / Manual',
  boxSoft: 'Box · Soft',
  boxMedium: 'Box · Medium',
  boxHard: 'Box · Hard',
  boxInter: 'Box · Intermediate',
  boxWet: 'Box · Full wet',
  engineer: 'Ask engineer',
}
export type Action = keyof typeof labels
export const actions = Object.keys(labels) as Action[]
export type Bindings = Record<Action, [string, string]>
export const defaults: Bindings = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  drift: ['Space', ''],
  nitro: ['ShiftLeft', 'ShiftRight'],
  graphics: ['KeyG', ''],
  camera: ['KeyC', ''],
  reset: ['KeyR', ''],
  pause: ['Escape', ''],
  upshift: ['KeyE', ''],
  downshift: ['KeyQ', ''],
  racingLine: ['KeyL', ''],
  limiter: ['KeyB', ''],
  transmission: ['KeyM', ''],
  boxSoft: ['Digit1',''],
  boxMedium: ['Digit2',''],
  boxHard: ['Digit3',''],
  boxInter: ['Digit4',''],
  boxWet: ['Digit5',''],
  engineer: ['KeyT',''],
}

const names: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: 'L Shift',
  ShiftRight: 'R Shift',
  Escape: 'Esc',
  Space: 'Space',
  Enter: 'Enter',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Backquote: '`',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadDecimal: 'Num .',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadEnter: 'Num ↵',
}
export function keyName(code: string): string {
  if (Object.hasOwn(names, code)) return names[code]
  if (/^(Key[A-Z]|Digit[0-9])$/.test(code)) return code.slice(-1)
  if (/^Numpad[0-9]$/.test(code)) return 'Num ' + code.slice(-1)
  return ''
}
export function readBindings(json: string | null): Bindings {
  try {
    const data = JSON.parse(json || 'null')
    if (data?.pause?.[0] !== 'Escape') return structuredClone(defaults)
    // Fill only new actions, preserving legacy custom keys even if E/Q/L are taken.
    const added = ['upshift', 'downshift', 'racingLine', 'limiter', 'transmission', 'boxSoft', 'boxMedium', 'boxHard', 'boxInter', 'boxWet', 'engineer', 'graphics'] as const
    const taken = new Set(Object.values(data).flat())
    for (const action of added) {
      if (Object.hasOwn(data, action)) continue
      const free = [
        defaults[action][0],
        ...Array.from('TFGHJKUYIOPMNBZXCVASDRWELQ', (c) => 'Key' + c),
        ...Array.from('0123456789', (c) => 'Digit' + c),
        ...Object.keys(names).filter(code => code !== 'Escape'),
      ].find((k) => !taken.has(k))
      if (!free) return structuredClone(defaults)
      data[action] = [free, '']
      taken.add(free)
    }
    const seen = new Set<string>()
    const result = {} as Bindings
    for (const action of actions) {
      const pair = data?.[action]
      if (!Array.isArray(pair) || pair.length !== 2 || !pair[0]) return structuredClone(defaults)
      for (const code of pair) {
        if (code === '') continue
        if (
          typeof code !== 'string' ||
          !keyName(code) ||
          seen.has(code) ||
          (code === 'Escape' && action !== 'pause')
        )
          return structuredClone(defaults)
        seen.add(code)
      }
      result[action] = pair as [string, string]
    }
    return result
  } catch {
    return structuredClone(defaults)
  }
}
export function owner(map: Bindings, code: string) {
  return code ? actions.find((a) => map[a].includes(code)) : undefined
}
// Edit a draft only. A swap must never leave another action without a primary key.
export function assign(map: Bindings, action: Action, slot: 0 | 1, code: string) {
  if (action === 'pause' && slot === 0) return { ok: false, message: 'Esc is reserved for pause.' }
  const old = map[action][slot]
  if (!code && slot === 0) return { ok: false, message: 'Each action needs a primary key.' }
  if (code && (!keyName(code) || code === 'Escape'))
    return {
      ok: false,
      message: 'Choose a letter, number, arrow, Shift, Space, Enter or punctuation key.',
    }
  const other = owner(map, code)
  if (other === action && old !== code && slot === 1 && !old)
    return { ok: false, message: 'That key is already assigned to this action.' }
  if (other && old !== code) {
    const index = map[other].indexOf(code)
    if (!old && index === 0)
      return {
        ok: false,
        message: keyName(code) + ' is used by ' + labels[other] + '. Choose another key.',
      }
    map[other][index] = old
  }
  map[action][slot] = code
  return {
    ok: true,
    message:
      other && other !== action
        ? 'Updated ' + labels[action] + ' and ' + labels[other] + '.'
        : labels[action] + (code ? '  ·  ' + keyName(code) : '  ·  Alternate cleared'),
  }
}
