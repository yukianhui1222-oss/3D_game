// Embedded in the Vite bundle for both the website and the single-file build.
import mercedes from './team-marks/mercedes.webp?inline'
import redBull from './team-marks/redbullracing.webp?inline'
import mclaren from './team-marks/mclaren.webp?inline'
import ferrari from './team-marks/ferrari.webp?inline'
import audi from './team-marks/audi.webp?inline'
import aston from './team-marks/astonmartin.webp?inline'
import cadillac from './team-marks/cadillac.webp?inline'
import haas from './team-marks/haasf1team.webp?inline'
import williams from './team-marks/williams.webp?inline'
import alpine from './team-marks/alpine.webp?inline'
import racingBulls from './team-marks/racingbulls.webp?inline'

// In grid order, independent of which GLBs finished loading before the film.
export const teamMarks = [
  ['Mercedes', mercedes, '#27f4d2'],
  ['Red Bull', redBull, '#528bff'],
  ['McLaren', mclaren, '#ff8000'],
  ['Ferrari', ferrari, '#ff283d'],
  ['Audi', audi, '#ef274c'],
  ['Aston Martin', aston, '#28ba92'],
  ['Cadillac', cadillac, '#c5cbd5'],
  ['Haas', haas, '#e93844'],
  ['Williams', williams, '#249aff'],
  ['Alpine', alpine, '#ff91c6'],
  ['Racing Bulls', racingBulls, '#617aff'],
] as const
const teams = teamMarks

export function mountOpeningTitle(logo: HTMLElement) {
  const caption = logo.querySelector<HTMLElement>('.filmLogoSub')!
  caption.style.textShadow = 'none'
  caption.style.paddingLeft = '0.42em'
  const title = logo.querySelector('div')!
  title.style.transform = 'skew(-11deg)'
  title.style.whiteSpace = 'nowrap'
  logo.style.flexDirection = 'column'
  logo.style.fontSize = 'min(11vw, 20vh)'
  logo.style.gap = 'min(2.2vh, 2.2vw)'
  const marks = document.createElement('div')
  marks.setAttribute('role', 'group')
  marks.setAttribute('aria-label', '2026 Formula 1 teams')
  Object.assign(marks.style, {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'center',
    textShadow: 'none', marginTop: 'min(2.6vh, 2.6vw)',
  })
  for (const [name, src, color] of teams) {
    const team = document.createElement('div')
    const mark = new Image()
    mark.alt = name
    mark.src = src
    mark.style.width = '62%'
    mark.style.aspectRatio = '1'
    const stripe = document.createElement('span')
    Object.assign(stripe.style, {
      width: '31%', height: '2px', background: color, transform: 'skew(-24deg)',
      boxShadow: '0 0 9px ' + color + '55',
    })
    Object.assign(team.style, {
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45em',
      fontFamily: 'Rajdhani, sans-serif', fontWeight: '700', lineHeight: '1.15',
      letterSpacing: '0.055em', textTransform: 'uppercase', color: '#c9d4e5', whiteSpace: 'nowrap',
    })
    const label = document.createElement('span')
    label.setAttribute('aria-hidden', 'true')
    label.textContent = name
    team.append(mark, stripe, label)
    marks.append(team)
  }
  logo.append(marks)
  const layout = () => {
    const portrait = innerHeight > innerWidth
    const columns = portrait ? 4 : innerWidth < 1024 && innerHeight >= 450 ? 6 : 11
    marks.style.width = columns === 4 ? 'min(95vw, 50vh)' : columns === 6 ? 'min(94vw, 116vh)' : 'min(94vw, 191vh)'
    marks.style.rowGap = '2.5vh'
    marks.style.fontSize = columns === 4 ? 'min(2.95vw, 1.54vh)' :
      columns === 6 ? 'min(1.86vw, 2.3vh)' : 'min(1.06vw, 2.16vh)'
    for (const team of marks.children) (team as HTMLElement).style.width = 99.9 / columns + '%'
  }
  layout()
  window.addEventListener('resize', layout)
  return () => {
    window.removeEventListener('resize', layout)
    marks.remove()
  }
}
