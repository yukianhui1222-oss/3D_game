import racer from './preload-racer.webp?inline'

// Keep the artwork available before the GLBs arrive, including in the standalone build.
export function mountPreloadArt(panel: HTMLElement) {
  const scan = panel.querySelector<HTMLElement>('.fpScan')!
  const kicker = panel.querySelector<HTMLElement>('.fpKicker')!
  const title = panel.querySelector<HTMLElement>('.fpTitle')!
  const rush = title.querySelector('em')!
  const lights = panel.querySelector<HTMLElement>('.fpLights')!
  const status = panel.querySelector<HTMLElement>('.fpStatus')!
  const progress = panel.querySelector<HTMLElement>('.fpBar')!
  const start = panel.querySelector<HTMLElement>('#fpStart')!

  panel.removeAttribute('aria-hidden')
  status.setAttribute('role', 'status')
  scan.setAttribute('aria-hidden', 'true')
  Object.assign(scan.style, {
    inset: '0', animation: 'none', backgroundColor: '#030914',
    backgroundRepeat: 'no-repeat', pointerEvents: 'none',
  })
  // Reserve the button footprint even before the five lights turn green.
  const slot = document.createElement('div')
  start.before(slot)
  slot.append(start)
  slot.style.position = 'relative'
  Object.assign(start.style, {
    width: '100%', height: '100%', margin: '0', padding: '0 1em',
    boxShadow: '0 5px 30px #14ffe12e', letterSpacing: '0.13em',
  })
  Object.assign(kicker.style, {
    color: '#cfdfed', fontWeight: '700', whiteSpace: 'nowrap',
  })
  Object.assign(title.style, {
    letterSpacing: '-0.045em', textShadow: '0 3px 24px #00204455', whiteSpace: 'nowrap',
  })
  Object.assign(rush.style, { textShadow: '0 0 26px #14edff48', color: '#46f6ff' })
  Object.assign(lights.style, {
    justifyContent: 'space-between', gap: '0', background: '#060f1fc9',
    boxShadow: 'none', borderColor: '#a1d5ed3d',
  })
  Object.assign(status.style, { color: '#d6f8ff', margin: '0', whiteSpace: 'nowrap' })
  progress.style.height = '3px'
  const layout = () => {
    const w = panel.clientWidth || innerWidth
    const h = panel.clientHeight || innerHeight
    const portrait = w < h
    const column = portrait
      ? Math.min(w * 0.76, h * 0.37, 380)
      : Math.min(w * (w < 900 ? 0.31 : 0.28), h * 0.56, 370)
    const gap = Math.min(column * 0.058, h * 0.024)
    // The W17 is centred in the photograph. Give it its own frame beside the wordmark.
    const photoWidth = Math.round(portrait ? Math.min(w * 1.23, Math.max(w, h * 0.94)) : w * 0.75)
    const photoHeight = Math.round(photoWidth * 9 / 16)
    const top = Math.round(portrait ? h * 0.28 - photoHeight * 0.53 : h * 0.51 - photoHeight * 0.54)
    const dark = portrait
      ? 'linear-gradient(0deg, #030914 0%, #030914 41%, transparent 66%)'
      : 'linear-gradient(90deg, #030914 25%, #030914e0 32%, #03091466 43%, transparent 58%)'
    const edge = 'linear-gradient(180deg, #030914 1%, #030914aa 14%, transparent 37%, transparent 73%, #03091470 87%, #030914 99%)'
    scan.style.backgroundImage = dark + ', ' + edge + ', url("' + racer + '")'
    const frame = (portrait ? '50% ' : '100% ') + top + 'px'
    const size = photoWidth + 'px ' + photoHeight + 'px'
    scan.style.backgroundSize = 'cover, ' + size + ', ' + size
    scan.style.backgroundPosition = 'center, ' + frame + ', ' + frame
    Object.assign(panel.style, {
      alignItems: portrait ? 'center' : 'flex-start', justifyContent: portrait ? 'flex-end' : 'center',
      gap: gap + 'px',
      paddingLeft: portrait ? '0' : 'max(7vw, env(safe-area-inset-left))',
      paddingBottom: portrait ? 'max(7vh, env(safe-area-inset-bottom))' : '0',
    })
    kicker.style.fontSize = Math.max(9, column * (portrait ? 0.044 : 0.047)) + 'px'
    kicker.style.letterSpacing = portrait || column < 240 ? '0.18em' : '0.22em'
    title.style.fontSize = (portrait ? column * 0.152 : Math.min(w * 0.102, h * 0.173)) + 'px'
    title.style.lineHeight = portrait ? '1' : '0.88'
    title.style.margin = gap * 0.5 + 'px 0 ' + gap + 'px'
    rush.style.display = portrait ? 'inline' : 'block'
    for (const el of [lights, progress, slot]) el.style.width = column + 'px'
    lights.style.padding = column * 0.032 + 'px ' + column * 0.075 + 'px'
    lights.style.marginTop = '0'
    for (const lamp of lights.querySelectorAll('i')) {
      lamp.style.width = lamp.style.height = column * 0.083 + 'px'
    }
    status.style.fontSize = Math.max(10, column * 0.049) + 'px'
    status.style.letterSpacing = column < 240 ? '0.105em' : '0.17em'
    slot.style.height = Math.max(36, column * 0.165) + 'px'
    slot.style.marginTop = gap * 0.45 + 'px'
    start.style.fontSize = Math.max(12, column * 0.055) + 'px'
  }
  layout()
  window.addEventListener('resize', layout)
  return () => window.removeEventListener('resize', layout)
}
