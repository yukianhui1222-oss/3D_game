import {
  actions,
  assign,
  defaults,
  keyName,
  labels,
  owner,
  readBindings,
  type Action,
} from './bindings.ts'

export function controls() {
  const storageKey = 'nr.bindings'
  let raw = null
  try {
    raw = localStorage.getItem(storageKey)
  } catch {
    /* Session only */
  }
  let active = readBindings(raw)
  let draft = structuredClone(active)
  const held = new Set<string>()
  const dialog = document.querySelector<HTMLDialogElement>('#controls')!
  const rows = document.getElementById('bindings')!
  const hint = document.getElementById('keyHint')!
  const apply = document.getElementById('applyKeys')!
  const manual = document.querySelector<HTMLInputElement>('#manual')!
  const guide = document.querySelector<HTMLInputElement>('#lineEnabled')!
  const films = document.querySelector<HTMLInputElement>('#filmsEnabled')!
  const tips = 'Select a key to change it. Assigned keys swap when possible.'
  let listening: { action: Action; slot: 0 | 1; button: HTMLButtonElement } | undefined
  const buttons = new Map<Action, HTMLButtonElement[]>()
  const primary = (action: Action) => keyName(active[action][0])
  const updateHelp = () => {
    const drive = [primary('throttle'), primary('left'), primary('brake'), primary('right')].join(' ')
    const hints = [
      drive,
      primary('drift'),
      primary('nitro'),
      primary('camera'),
      primary('reset'),
      primary('pause'),
    ]
    document.querySelectorAll('#help kbd').forEach((kbd, i) => (kbd.textContent = hints[i]))
    document.getElementById('pauseKeys')!.textContent =
      primary('drift') +
      ' to drift · ' +
      primary('nitro') +
      ' for nitro · ' +
      primary('camera') +
      ' camera · ' +
      primary('reset') +
      ' reset'
  }
  function render(message = tips, error = false) {
    hint.textContent = message
    hint.classList.toggle('invalid', error)
    for (const [action, pair] of buttons) {
      pair.forEach((btn, slot) => {
        const capturing = listening?.button === btn
        const label = keyName(draft[action][slot])
        btn.textContent = capturing ? 'Press key' : label || '+'
        btn.setAttribute(
          'aria-label',
          labels[action] +
            (slot ? ' alternate' : ' primary') +
            ', ' +
            (capturing ? 'listening' : label || 'unassigned'),
        )
        btn.classList.toggle('listening', capturing)
        btn.classList.toggle('unbound', !label && !capturing)
      })
    }
  }
  for (const action of actions) {
    const label = document.createElement('span')
    label.textContent = labels[action]
    rows.append(label)
    const pair = ([0, 1] as const).map((slot) => {
      const button = document.createElement('button')
      button.disabled = action === 'pause' && slot === 0
      if (button.disabled) button.title = 'Esc is always available to pause'
      button.onclick = () => {
        listening = listening?.button === button ? undefined : { action, slot, button }
        render(listening ? 'Press a key · Esc cancels' + (slot ? ' · Delete clears' : '') : tips)
      }
      rows.append(button)
      return button
    })
    buttons.set(action, pair)
  }
  for (const id of ['editKeys', 'pauseKeys']) {
    document.getElementById(id)!.onclick = () => {
      held.clear()
      draft = structuredClone(active)
      listening = undefined
      render()
      manual.checked = document.body.classList.contains('manual')
      guide.checked = document.body.classList.contains('racingLine')
      films.checked = document.body.classList.contains('cinematics')
      dialog.showModal()
      dialog.scrollTop = 0
    }
  }
  document.getElementById('closeKeys')!.onclick = () => dialog.close()
  document.getElementById('defaultKeys')!.onclick = () => {
    listening = undefined
    draft = structuredClone(defaults)
    manual.checked = false
    guide.checked = true
    films.checked = true
    render('Default keys restored. Save to apply.')
  }
  apply.onclick = () => {
    listening = undefined
    active = structuredClone(draft)
    updateHelp()
    document.dispatchEvent(
      new CustomEvent('driveOptions', {
        detail: { manual: manual.checked, line: guide.checked, films: films.checked },
      }),
    )
    try {
      localStorage.setItem(storageKey, JSON.stringify(active))
    } catch {
      render('Applied for this session only. Browser storage is unavailable.', true)
      return
    }
    dialog.close()
  }
  dialog.onclose = () => {
    listening = undefined
    held.clear()
  }
  dialog.addEventListener('keydown', (e) => {
    if (!listening) return
    if (e.code === 'Tab') {
      listening = undefined
      render()
      return
    }
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Escape') {
      listening = undefined
      render()
      return
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) {
      render('Use a single key without Ctrl, Alt or Meta.', true)
      return
    }
    const { action, slot } = listening
    const clear = e.code === 'Delete' || e.code === 'Backspace'
    const result = assign(draft, action, slot, clear ? '' : e.code || 'Unknown')
    if (result.ok) listening = undefined
    render(result.message, !result.ok)
  })
  updateHelp()
  addEventListener('keyup', (e) => held.delete(e.code))
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
    const token = 'touch:' + btn.dataset.action
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId)
      held.add(token)
      btn.classList.add('pressed')
    }
    btn.onlostpointercapture = () => {
      held.delete(token)
      btn.classList.remove('pressed')
    }
    btn.oncontextmenu = (e) => e.preventDefault()
  }
  return {
    primary,
    matches: (action: Action, code: string) => !!code && active[action].includes(code),
    clear: () => held.clear(),
    down: (action: Action) =>
      held.has('touch:' + action) || active[action].some((code) => held.has(code)),
    press(e: KeyboardEvent, paused: boolean) {
      if (dialog.open || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing)
        return
      const action = owner(active, e.code)
      if (!action || (paused && action !== 'pause')) return
      e.preventDefault()
      if (e.repeat) return
      held.add(e.code)
      return action
    },
  }
}
