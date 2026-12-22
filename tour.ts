import {
  chapters,
  thresholds,
  events,
  goals,
  restore,
  fit,
  select,
  stars,
  count,
  lock,
  clears,
  prices,
  parts,
  stages,
  upgradeCost,
  performanceKit,
  purse,
  formats,
  plateText,
  factory,
  type Career,
} from './career.ts'
import { fleet, type Spec } from './garage.ts'
import { cruiseSpeed } from './gearbox.ts'

const partIcons = [
  '<path d="M7 7h10v3l2 2v5h-4v2H9v-2H5v-6l2-1V7zm2-3h6M12 4v3M3 12h2M19 13h2"/>',
  '<circle cx="11" cy="13" r="6"/><circle cx="11" cy="13" r="2.2"/><path d="M11 7h8v4h-3"/>',
  '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 8v8M8.5 14l7-4M8.5 10l7 4"/>',
  '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M16.5 4.5a9 9 0 0 1 4 7.5h-3.5a5.5 5.5 0 0 0-2.5-4.5z"/>',
  '<path d="M3 11c5-2 13-2 18 0l-1.5 3c-4-1.2-11-1.2-15 0zM8 14v5M16 14v5M6 19h12"/>',
  '<rect x="8.5" y="7" width="7" height="13" rx="2.5"/><path d="M10.5 7V4.5h3V7M9.5 3.5h5M12 11l-1.5 3h3L12 17"/>',
  '<path d="M20 4C13 4 7 9 6 17l-2 3m2-3c5 0 11-4 14-13zm-8 7l-4-2"/>',
]
const stockIcon = '<path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5"/>'
import { circuits, tunes } from './race.ts'
import {
  rankedTiers,
  readRankedNum,
  loadRankedTier,
  isPromoReady,
  tierEmblemSvg,
} from './ranked.ts'
import { skies } from './weather.ts'
import { palette, swatches, decals } from './styling.ts'
import { drawAtlas } from './atlas.ts'
import { route } from './challenges.ts'

const $ = (id: string) => document.getElementById(id)!
export const cr = (n: number) => n.toLocaleString('en-US') + ' CR'
const num = (n: number) => String(n + 1).padStart(2, '0')
const getCar = (id: number) => fleet.find((c) => c.id === id)!
const tag = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
const progress = (n: number, total: number) =>
  '<div class="progress"><i style="width:' + (100 * n) / total + '%"></i></div>'
const storageKey = 'nr.career.v1'
export function loadCareer() {
  try {
    return restore(localStorage.getItem(storageKey))
  } catch {
    return restore(null)
  }
}
type Hooks = {
  available: (id: number) => boolean
  outline: (course: (typeof circuits)[number], canvas: HTMLCanvasElement) => void
  time: (n: number) => string
  preview: (car: Spec, angle: number) => void
  exit: () => void
  launch: (event: number) => void
  tune: () => number
  click: () => void
  launchRanked?: () => void
}
export function tour(p: Career, hooks: Hooks) {
  const panel = $('tour') as HTMLDialogElement,
    body = $('tourContent')
  let tab = 0,
    screen = 0,
    focus = 0,
    part = 0,
    level = 1,
    angle = 0.94
  let car = getCar(p.driver),
    message = '',
    persistent = true
  let launching = false
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(p))
      persistent = true
    } catch {
      persistent = false
    }
  }
  function status() {
    const rPts = readRankedNum('f1Points')
    const tier = rankedTiers[loadRankedTier()]
    $('wallet').innerHTML =
      `<span class="rankedPill" style="border-color:${tier.color};color:${tier.color}">${tier.badge} · ${rPts} PTS</span> <span>★ ${stars(p)}/60</span> ${cr(p.credits)}`
    $('tourStatus').textContent = persistent ? message : 'Session only · Browser storage unavailable'
  }
  function open(page = 0, id = p.driver, round = -1) {
    tab = page
    message = ''
    launching = false
    car = getCar(id)
    focus = round
    if (focus < 0) focus = events.findIndex((_, i) => !p.results[i].mask && !lock(p, i))
    if (focus < 0) focus = events.findIndex((_, i) => p.results[i].mask !== 7 && !lock(p, i))
    if (focus < 0) focus = events.length - 1
    screen = 0
    part = 0
    angle = 0.94
    resetLevel()
    panel.showModal()
    render()
  }
  function resetLevel() {
    level = Math.min(3, p.cars[car.id].purchased[part] + 1)
  }
  $('closeTour').onclick = () => panel.close()
  panel.onclose = () => {
    if (!launching) hooks.exit()
  }
  function render(keep = false) {
    const scroll = keep ? panel.scrollTop : 0
    const prev =
      keep && document.activeElement instanceof HTMLElement ? document.activeElement.dataset.do : ''
    panel.classList.toggle('workshop', tab === 1)
    document.body.classList.toggle('inWorkshop', tab === 1)
    panel
      .querySelectorAll<HTMLElement>('[data-tab]')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(i === tab)))
    if (tab === 0) map()
    if (tab === 1) shop()
    if (tab === 2) driver()
    status()
    panel.scrollTop = scroll
    if (prev) body.querySelector<HTMLElement>('[data-do="' + prev + '"]')?.focus({ preventScroll: true })
  }
  function map() {
    const tierIdx = loadRankedTier()
    const tier = rankedTiers[tierIdx]
    const nextTier = rankedTiers[Math.min(rankedTiers.length - 1, tierIdx + 1)]
    const rPts = readRankedNum('f1Points')
    const rMatches = readRankedNum('rankedMatches')
    const rWins = readRankedNum('rankedWins')
    const rBest = readRankedNum('rankedBest')
    const promoReady = isPromoReady(tierIdx, rPts)
    const isMax = tierIdx >= rankedTiers.length - 1
    const pct = isMax
      ? 100
      : Math.max(0, Math.min(100, Math.round(((rPts - tier.minPts) / Math.max(1, tier.promoPts - tier.minPts)) * 100)))
    const selected = getCar(p.driver)
    body.innerHTML = `
      <div class="ladderHero" style="--tier:${tier.color};--tierGlow:${tier.glow}">
        <div class="ladderBadgeWrap">
          <div class="ladderEmblem">${tierEmblemSvg(tier.id, 78)}</div>
          <div class="ladderIdentity">
            <small>RANKED SEASON · 22-CAR GRID</small>
            <h3>${tier.name}</h3>
            <div class="ladderSub">${tier.zhName}</div>
            <div class="ladderProgRow">
              <div class="ladderBar"><i style="width:${pct}%"></i></div>
              <span class="ladderPts">${rPts} / ${isMax ? 'MAX' : tier.promoPts} PTS</span>
              <b class="ladderPct">${pct}%</b>
            </div>
          </div>
        </div>
        <div class="ladderMiniStats">
          <div><small>MATCHES</small><strong>${rMatches}</strong></div>
          <div><small>WINS</small><strong>${rWins}</strong></div>
          <div><small>BEST</small><strong>${rBest > 0 ? 'P' + rBest : '—'}</strong></div>
        </div>
      </div>
      <div class="tierStrip">
        ${rankedTiers
          .map(
            (t, i) => `
          <div class="tierNode ${i < tierIdx ? 'done' : i === tierIdx ? 'cur' : 'lock'}" style="--tier:${t.color};--tierGlow:${t.glow}">
            <div class="tierNodeIcon">${tierEmblemSvg(t.id, 42)}</div>
            <span>${t.name}</span>
            <small>${t.minPts}+ PTS</small>
          </div>`,
          )
          .join('')}
      </div>
      <div class="promoPanel ${promoReady ? 'ready' : ''}">
        <div class="promoLeft">
          <small>${isMax ? 'APEX CHAMPION' : promoReady ? '★ PROMOTION TRIAL UNLOCKED' : 'NEXT PROMOTION TRIAL'}</small>
          <div class="promoMatchup">
            ${tierEmblemSvg(tier.id, 34)}
            <strong>${tier.name}</strong>
            ${isMax ? '' : `<span class="promoArrow">→</span>${tierEmblemSvg(nextTier.id, 34)}<strong>${nextTier.name}</strong>`}
          </div>
          <div class="promoReqs">
            <span>🏁 22-Car Grid · <b>Top ${tier.reqPos}</b></span>
            <span>⚡ Speed · <b>≥ ${tier.reqPeak} km/h</b></span>
            <span class="promoReward">🎁 <b>+${cr(tier.rewardCr)}</b></span>
          </div>
        </div>
        <div class="promoActions">
          <button class="promoCarBtn" data-do="garage">
            <small>RACE CAR · ${tunes[hooks.tune()].name}</small>
            <b>${selected.name} ›</b>
          </button>
          <button class="go promoStartBtn" data-do="rankedLaunch">
            ${promoReady ? 'START PROMOTION TRIAL →' : 'PLAY RANKED · 22 GRID →'}
          </button>
        </div>
      </div>`
  }
  function shop() {
    const { id } = car,
      owned = p.owned.includes(id),
      cost = prices[id],
      active = p.driver === id
    const { look, purchased, fitted } = p.cars[id]
    const price = level > purchased[part] ? upgradeCost(part, level - 1) : 0
    const installed = fitted[part] === level
    const config = (arr: number[]) => performanceKit(car, hooks.tune(), arr)
    const now = config(fitted),
      next = config(fitted.map((n, i) => (i === part ? level : n)))
    function metrics(k: typeof now) {
      return [
        Math.round(cruiseSpeed(k.boost) * 3.6),
        Math.round(k.acc * 100 * (part === 1 ? 1 + k.turbo : 1)) + '%',
        Math.round((k.grip / 7) * 100 * (part === 4 ? 1 + k.aero : 1)) + '%',
        Math.round(k.brakes * 100) + '%',
        (k.capacity / 28).toFixed(1) + ' s',
        Math.round(k.turn * 100) + '%',
      ]
    }
    const a = metrics(now),
      b = metrics(next)
    const swatch = (
      type: 'rim' | 'glow',
      name: string,
    ) => `<div class="swatchRow"><strong>${name}</strong>
       ${palette.map((tone, i) => `<button data-do="${type}:${i}" aria-label="${name} ${swatches[i]}" aria-pressed="${look[type] === i}" style="--chip:${tone || 'transparent'}">${!i ? '×' : ''}</button>`).join('')}</div>`
    body.innerHTML = `<div class="shopPane">
      <div class="chooseCar"><button aria-label="Previous model" data-do="car:-1">‹</button>
      <div><small>${car.role} &nbsp; / &nbsp; ${active ? 'Active race car' : owned ? 'In garage' : 'Showroom'}</small>
      <strong>${car.name}</strong></div><button aria-label="Next model" data-do="car:1">›</button></div>
      ${active ? '' : `<button class="purchase" data-do="select" ${cost > p.credits && !owned ? 'disabled' : ''}>${owned ? 'Select for season' : cost > p.credits ? 'Unlock car · Need ' + cr(cost - p.credits) + ' more' : 'Unlock & drive · ' + cr(cost)}</button>`}
      <div class="seg">${['Aero & Setup', 'Livery & Trim'].map((name, i) => `<button data-do="screen:${i}" aria-pressed="${screen === i}">${name}</button>`).join('')}</div>
      ${
        screen === 0
          ? `<div class="partList">${parts
              .map(
                ([name], i) => `<button data-do="part:${i}" aria-pressed="${i === part}"><svg viewBox="0 0 24 24" aria-hidden="true">${partIcons[i]}</svg><b>${name}</b>
        <span>${[1, 2, 3].map((n) => `<i class="${fitted[i] >= n ? 'on' : purchased[i] >= n ? 'have' : ''}"></i>`).join('')}</span></button>`,
              )
              .join('')}
        <button data-do="factory" ${fitted.some(Boolean) ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true">${stockIcon}</svg><b>Fit stock</b></button></div>
      <div class="seg">${stages.map((s, i) => `<button data-do="stage:${i}" aria-pressed="${level === i}" ${i > purchased[part] + 1 ? 'disabled' : ''}>${s}</button>`).join('')}</div>
      <div class="partInfo"><strong>${level ? parts[part][level] : 'Factory ' + parts[part][0].toLowerCase()}</strong>
        <span>${stages[fitted[part]]} fitted</span></div>
      <div class="hint">${parts[part][5]} per stage</div>
      <div class="dyno">${['Max km/h', part === 1 ? 'Peak pull' : 'Launch', part === 4 ? 'Fast grip' : 'Grip', 'Brake', 'Nitro', 'Steer'].map((label, i) => `<div><small>${label}</small>${a[i]}${a[i] !== b[i] ? '<b> → ' + b[i] + '</b>' : ''}</div>`).join('')}</div>
      <button class="go" data-do="fit" ${!owned || installed || price > p.credits ? 'disabled' : ''}>${!owned ? 'Buy car to upgrade' : installed ? 'Installed' : price > p.credits ? 'Need ' + cr(price - p.credits) + ' more' : price ? 'Install · ' + cr(price) : 'Fit for free'}</button>`
          : `${swatch('rim', 'Rims')}${swatch('glow', 'Glow')}
      <small>Door vinyl</small><div class="seg">${decals.map((name, i) => `<button data-do="decal:${i}" aria-pressed="${look.decal === i}">${name}</button>`).join('')}</div>
      <label class="plateLabel">Rear plate<input id="plate" maxlength="8" autocomplete="off" placeholder="NR  01" value="${look.plate}"></label>
      <div class="hint">A–Z, 0–9, spaces and dashes. Leave blank for factory trim.</div>
      <button class="purchase" data-do="clear">Restore factory style</button>`
      }
      <div class="seg angles">${['Rear', 'Side', 'Front'].map((s, i) => `<button data-do="angle:${i}">${s}</button>`).join('')}</div>
    </div>`
    hooks.preview(car, angle)
    if (screen === 1) {
      const input = $('plate') as HTMLInputElement
      input.oninput = () => {
        look.plate = input.value = plateText(input.value)
        save()
        hooks.preview(car, 0)
        angle = 0
        status()
      }
    }
  }
  function driver() {
    const cleared = p.results.filter((r) => r.mask).length
    const elite = p.results.filter((r) => r.mask === 7).length
    const rPts = readRankedNum('f1Points')
    const rMatches = readRankedNum('rankedMatches')
    const rWins = readRankedNum('rankedWins')
    const rBest = readRankedNum('rankedBest')
    const badges = [
      ['First flag', 'Clear a season round', cleared, 1],
      ['Podium club', 'Finish in the top three', p.podiums, 3],
      ['Velocity', 'Reach 330 km/h', p.peak, 330],
      ['Sideways', 'Bank 10,000 drift points', p.drift, 10000],
      ['Long haul', 'Drive 100 km', Math.floor(p.km / 1000), 100],
      ['Collector', 'Own the full fleet', p.owned.length, fleet.length],
      [
        'Chief engineer',
        'Max out a car setup',
        Math.max(...Object.values(p.cars).map((c) => c.purchased.reduce((a, b) => a + b, 0))),
        21,
      ],
      ['Champion', 'Win the season finale', Number(!!p.results.at(-1)?.mask), 1],
      ['Perfect season', 'Three stars in every round', elite, events.length],
    ] as const
    body.innerHTML = `<div class="headliner"><div><small>RANKED &nbsp; / &nbsp; 22-CAR GRID</small>
      <h3>${rPts >= 250 ? 'World Champion' : rPts >= 120 ? 'Contender' : rPts >= 50 ? 'Points Scorer' : stars(p) >= 30 ? 'Elite' : stars(p) >= 12 ? 'Pro' : 'Rookie'}</h3></div>
      <div>${cleared} / 20 rounds · ${p.wins} season wins<br>${cr(p.earned)} earned</div></div>
      <div class="rankedSummary">
        <div><small>RANKED PTS</small><strong>${rPts}</strong></div>
        <div><small>MATCHES</small><strong>${rMatches}</strong></div>
        <div><small>WINS</small><strong>${rWins}</strong></div>
        <div><small>BEST FINISH</small><strong>${rBest > 0 ? 'P' + rBest : '—'}</strong></div>
      </div>
      <div class="badges">${badges
        .map(
          ([name, desc, n, total]) => `<div class="${n >= total ? 'won' : ''}">
        <strong>${n >= total ? '★ ' : '◇ '}${name}</strong><span>${desc}</span>${progress(n, total)}<small>${n.toLocaleString('en-US')} / ${total.toLocaleString('en-US')}</small></div>`,
        )
        .join('')}</div>`
  }
  panel.onclick = (event) => {
    const el = (event.target as Element).closest('button')
    if (!el || el.disabled) return
    message = ''
    if (el.dataset.tab) {
      tab = Number(el.dataset.tab)
      if (tab === 1) {
        car = getCar(p.driver)
        resetLevel()
      }
      render()
      return
    }
    if (!el.dataset.do) return
    const [action, arg] = el.dataset.do.split(':'),
      n = Number(arg),
      id = car.id
    const kit = p.cars[id]
    switch (action) {
      case 'rankedLaunch':
        launching = true
        panel.close()
        if (hooks.launchRanked) hooks.launchRanked()
        return
      case 'chapter':
        focus = n * 4
        break
      case 'event':
        focus = n
        break
      case 'garage':
        tab = 1
        car = getCar(p.driver)
        resetLevel()
        break
      case 'launch':
        if (lock(p, focus) || !hooks.available(p.driver)) return
        launching = true
        panel.close()
        hooks.launch(focus)
        return
      case 'screen':
        screen = n
        break
      case 'car': {
        const list = fleet.filter((c) => hooks.available(c.id))
        car = list[(list.indexOf(car) + n + list.length) % list.length]
        resetLevel()
        break
      }
      case 'part':
        part = n
        resetLevel()
        break
      case 'stage':
        level = n
        break
      case 'angle':
        angle = [0, Math.PI / 2, 2.7][n]
        break
      case 'fit':
        if (fit(p, id, part, level)) {
          message = stages[level] + ' ' + parts[part][0] + ' fitted'
          hooks.click()
          save()
        }
        break
      case 'select':
        if (select(p, id)) {
          message = car.name + ' selected for the tour'
          hooks.click()
          save()
        }
        break
      case 'factory':
        kit.fitted = factory()
        message = 'Stock fitted · Purchased parts kept'
        save()
        break
      case 'clear':
        kit.look = { rim: 0, glow: 0, decal: 0, plate: '' }
        save()
        break
      case 'decal':
      case 'rim':
      case 'glow':
        kit.look[action] = n
        angle = 1.35
        save()
        break
    }
    render(action !== 'garage')
  }
  return { open, save, preview: () => panel.open && tab === 1 }
}
