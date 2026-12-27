import {
  chapters,
  dailyPrize, featuredEvent, utcDay,
  thresholds,
  events,
  goals,
  newCareer,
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
import { readCareer, writeCareer } from './career-save.ts'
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
import {
  calendar2026,
  computeStandings,
  loadChampionship,
  resetChampionship,
} from './championship.ts'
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
export function loadCareer() {
  try {
    return readCareer(localStorage)
  } catch {
    return newCareer()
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
  launchChampionshipRound?: (trackId: string) => void
  onSeasonReset?: () => void
  championshipIdentity?: () => { team: string; code: string }
}
export function tour(p: Career, hooks: Hooks) {
  const panel = $('tour') as HTMLDialogElement,
    body = $('tourContent'),
    srToggle = $('srToggleList') as HTMLButtonElement | null
  let srCollapsed = false
  const syncSrToggle = () => {
    const inShop = tab === 1 && panel.open
    document.body.classList.toggle('srCollapsed', inShop && srCollapsed)
    if (!srToggle) return
    srToggle.hidden = !inShop
    srToggle.textContent = srCollapsed ? '›' : '‹'
    srToggle.title = srCollapsed ? 'Show list' : 'Hide list'
  }
  if (srToggle) {
    srToggle.onclick = () => {
      srCollapsed = !srCollapsed
      syncSrToggle()
    }
  }
  let tab = 0,
    screen = 0,
    champView = 0,
    focus = 0,
    part = 0,
    level = 1,
    angle = 0.42
  let car = getCar(p.driver),
    message = '',
    persistent = true
  let launching = false
  function save() {
    try {
      writeCareer(localStorage, p)
      persistent = true
    } catch {
      persistent = false
    }
  }
  function status() {
    const rPts = readRankedNum('f1Points')
    const tier = rankedTiers[loadRankedTier()]
    const wallet = $('wallet')
    const compact = innerWidth <= 960
    wallet.hidden = compact
    wallet.innerHTML =
      `<span class="rankedPill" style="border-color:${tier.color};color:${tier.color}">${tier.badge} · ${rPts} PTS</span> <span>★ ${stars(p)}/60</span> ${cr(p.credits)}`
    const summary = tier.badge + ' · ' + rPts + ' PTS   ★ ' + stars(p) + '/60   ' + cr(p.credits)
    $('tourStatus').textContent = persistent ? message || (compact ? summary : '') : 'Session only · Browser storage unavailable'
  }
  const tabs = [...panel.querySelectorAll<HTMLElement>('[data-tab]')]
  function fitTabs() {
    if (!panel.open) return
    for (const [i, el] of tabs.entries()) {
      const short = ['Tour', 'Cars', 'Rank', 'WDC'][i]
      if (el.textContent !== short) el.dataset.full = el.textContent ?? ''
      el.textContent = innerWidth < 480 ? short : el.dataset.full ?? short
    }
    status()
  }
  addEventListener('resize', fitTabs)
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
    angle = 0.42
    resetLevel()
    panel.showModal()
    render()
  }
  function resetLevel() {
    level = Math.min(3, p.cars[car.id].purchased[part] + 1)
  }
  $('closeTour').onclick = () => panel.close()
  panel.onclose = () => {
    srCollapsed = false
    syncSrToggle()
    if (!launching && !panel.open) hooks.exit()
  }
  function render(keep = false) {
    const scroll = keep ? body.scrollTop : 0
    const prev =
      keep && document.activeElement instanceof HTMLElement ? document.activeElement.dataset.do : ''
    panel.classList.toggle('workshop', tab === 1)
    document.body.classList.toggle('inWorkshop', tab === 1)
    if (tab !== 1) srCollapsed = false
    syncSrToggle()
    panel
      .querySelectorAll<HTMLElement>('[data-tab]')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(i === tab)))
    if (tab === 0) map()
    if (tab === 1) shop()
    if (tab === 2) {
      ladder()
      driver()
    }
    if (tab === 3) championship()
    fitTabs()
    body.scrollTop = scroll
    if (prev) body.querySelector<HTMLElement>('[data-do="' + prev + '"]')?.focus({ preventScroll: true })
  }
  function map() {
    const day = utcDay()
    const chapter = Math.floor(focus / 4),
      e = events[focus],
      rec = p.results[focus],
      why = lock(p, focus)
    const circuit = circuits.find((c) => c.id === e[2])!,
      selected = getCar(p.driver)
    const best =
      e[1] === 'drift'
        ? rec.best + ' pts'
        : e[1] === 'escape'
          ? rec.best + ' km/h'
          : hooks.time(rec.best / 100)
    const entry = hooks.available(selected.id)
    const daily = p.dailyClaim < day ? featuredEvent(chapter, day) : -1
    body.innerHTML = `
      <div class="headliner"><div><small>NEON RUSH &nbsp; / &nbsp; CAREER TOUR</small><h3>${chapters[chapter]}</h3></div>
      <div class="chapterScore">${clears(p, chapter)} / 4 cleared${progress(clears(p, chapter), 4)}</div></div>
      <div class="chapters">${chapters
        .map(
          (name, i) => `<button data-do="chapter:${i}" aria-pressed="${i === chapter}">
        <b>${num(i)}</b> <span>${name}</span> <small>${lock(p, i * 4) ? thresholds[i] + ' ★' : clears(p, i) + '/4'}</small></button>`,
        )
        .join('')}</div>
      <div class="eventGrid"><div class="eventList">${events
        .map((item, i) =>
          Math.floor(i / 4) !== chapter
            ? ''
            : `
        <button data-do="event:${i}" aria-pressed="${i === focus}">
          <b>${num(i)}</b><span>${item[0]}<small>${formats[item[1]]} · ${skies[item[3]][0]}${i === daily ? ' · DAILY' : ''}</small></span>
          <strong>${lock(p, i) ? 'LOCK' : tag(count(p.results[i].mask))}</strong>
        </button>`,
        )
        .join('')}
        <button class="tourCar" data-do="garage"><span><small>RACE CAR · ${tunes[hooks.tune()].name}</small>${selected.name}</span> Change ›</button>
      </div>
      <div class="brief">
        <div class="venue"><div><small>${formats[e[1]]} &nbsp; / &nbsp; ${skies[e[3]][1]}</small>
        <strong>${circuit.name}</strong><span>${rec.mask ? 'Best · ' + best : 'First clear · ' + cr(purse(focus))}</span></div>
        <canvas width="360" height="300"></canvas></div>
        <div class="tasks">${goals(e)
          .map(
            ([goal], i) =>
              `<div class="${rec.mask & (1 << i) ? 'won' : ''}"><b>${rec.mask & (1 << i) ? '★' : '☆'}</b> ${goal} <small>${i ? 'BONUS' : 'GOAL'}</small></div>`,
          )
          .join('')}</div>
        <div class="hint">${why || (daily === focus ? 'Daily · Earn 2 stars in one run for +' + cr(dailyPrize) + ' · Once per day (UTC)' : e[1] === 'drift' ? 'Turn with Drift or both pedals. Straighten for 1.35s to bank points.' : e[9])}</div>
        <button class="go" data-do="launch" ${why || !entry ? 'disabled' : ''}>${why ? 'Locked' : !entry ? 'Choose another car' : (rec.mask ? 'Replay' : 'Race') + ' &nbsp; / &nbsp; ' + cr(rec.mask ? purse(focus) / 2 : purse(focus)) + ' &nbsp; →'}</button>
      </div></div>`
    const canvas = body.querySelector('canvas')!
    if (e[1] === 'relay' || e[1] === 'traps' || e[1] === 'drift') {
      canvas.width = 672
      canvas.height = 624
      drawAtlas(
        canvas,
        { x: 0, z: 0 },
        0,
        route.map(() => 0),
        e[1] === 'relay' ? 0 : undefined,
      )
    } else hooks.outline(circuit, canvas)
  }
  function ladder() {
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
          <div class="ladderEmblem">${tierEmblemSvg(tier.id, 108)}</div>
          <div class="ladderIdentity">
            <h3>${tier.name}</h3>
            <div class="ladderProgRow">
              <div class="ladderBar"><i style="width:${pct}%"></i></div>
              <span class="ladderPts">${rPts} / ${isMax ? 'MAX' : tier.promoPts}</span>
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
            <div class="tierNodeIcon">${tierEmblemSvg(t.id, 52)}</div>
            <span>${t.name}</span>
          </div>`,
          )
          .join('')}
      </div>
      <div class="promoPanel ${promoReady ? 'ready' : ''}">
        <div class="promoLeft">
          <div class="promoMatchup">
            ${tierEmblemSvg(tier.id, 42)}
            <strong>${tier.name}</strong>
            ${isMax ? '' : `<span class="promoArrow">→</span>${tierEmblemSvg(nextTier.id, 42)}<strong>${nextTier.name}</strong>`}
          </div>
          <div class="promoReqs">
            <span>Top <b>${tier.reqPos}</b></span>
            <span>≥ <b>${tier.reqPeak} km/h</b></span>
            <span><b>${tier.laps} Laps</b></span>
            <span class="promoReward">+<b>${cr(tier.rewardCr)}</b></span>
          </div>
        </div>
        <button class="go promoStartBtn" data-do="rankedLaunch">
          ${promoReady ? 'START PROMOTION →' : 'PLAY RANKED →'}
        </button>
      </div>`
  }
  function shop() {
    const { id } = car
    const active = p.driver === id
    const availableCars = fleet.filter((c) => hooks.available(c.id))
    const spec = performanceKit(car, hooks.tune(), p.cars[id].fitted)
    const maxKmh = Math.round(cruiseSpeed(spec.boost) * 3.6)
    const launchPct = Math.round(spec.acc * 100)
    const gripPct = Math.round((spec.grip / 7) * 100)
    const brakePct = Math.round(spec.brakes * 100)
    const nitroSec = (spec.capacity / 28).toFixed(1)
    const steerPct = Math.round(spec.turn * 100)
    const idx = Math.max(0, availableCars.findIndex((c) => c.id === id))
    const teamColor = (n: string) => {
      const k = n.toLowerCase()
      if (k.includes('mercedes')) return '#00d2be'
      if (k.includes('red bull')) return '#3671c6'
      if (k.includes('mclaren')) return '#ff8000'
      if (k.includes('ferrari')) return '#e10600'
      if (k.includes('audi')) return '#f43f5e'
      if (k.includes('aston')) return '#229971'
      if (k.includes('cadillac')) return '#f5c518'
      if (k.includes('haas')) return '#e2e8f0'
      if (k.includes('williams')) return '#3b82f6'
      if (k.includes('alpine')) return '#ff6bb5'
      if (k.includes('vcarb') || k.includes('racing bulls')) return '#6692ff'
      return '#e10600'
    }
    const accent = teamColor(car.name)

    const specs = [
      ['TOP SPEED', maxKmh, 'KM/H', Math.min(100, Math.round((maxKmh / 370) * 100))],
      ['LAUNCH', launchPct, '%', Math.min(100, Math.round((launchPct / 150) * 100))],
      ['GRIP', gripPct, '%', Math.min(100, Math.round((gripPct / 150) * 100))],
      ['BRAKES', brakePct, '%', Math.min(100, Math.round((brakePct / 150) * 100))],
      ['ERS BOOST', nitroSec, 'S', Math.min(100, Math.round((Number(nitroSec) / 5) * 100))],
      ['STEER', steerPct, '%', Math.min(100, Math.round((steerPct / 150) * 100))],
    ] as const
    body.innerHTML = `<div class="showroomPane">
      <div class="srHead" style="--team:${accent}">
        <div class="srHeadMeta">
          <small>${String(idx + 1).padStart(2, '0')} / ${String(availableCars.length).padStart(2, '0')} &nbsp;·&nbsp; ${car.role}</small>
          <strong>${car.name}</strong>
        </div>
        <button class="srDriveBtn ${active ? 'isActive' : ''}" data-do="useShowroomCar" ${active ? 'disabled' : ''}>
          ${active ? '✓ ACTIVE CAR' : 'DRIVE THIS CAR →'}
        </button>
      </div>
      <div class="srSpecs" style="--team:${accent}">
        ${specs
          .map(
            ([label, val, unit, pct]) => `
          <div class="srStat">
            <div class="srStatTop"><small>${label}</small><span class="srVal"><b>${val}</b><i>${unit}</i></span></div>
            <div class="srBar"><i style="width:${pct}%"></i></div>
          </div>`,
          )
          .join('')}
      </div>
      <div class="srList" role="listbox" aria-label="Team showroom">
        ${availableCars
          .map(
            (c, i) => `
          <button
            class="srRow ${c.id === id ? 'selected' : ''} ${c.id === p.driver ? 'equipped' : ''}"
            style="--team:${teamColor(c.name)}"
            data-do="pickCar:${c.id}"
            aria-pressed="${c.id === id}"
          >
            <span class="srNum">${String(i + 1).padStart(2, '0')}</span>
            <i class="srDot"></i>
            <span class="srRowName">${c.name}</span>
            ${c.id === p.driver ? '<small class="srTag">ACTIVE</small>' : ''}
          </button>`,
          )
          .join('')}
      </div>
      <div class="seg angles srAngles">${['Rear', 'Side', 'Front'].map((s, i) => `<button data-do="angle:${i}" aria-pressed="${angle === [Math.PI, Math.PI / 2, 0][i]}">${s}</button>`).join('')}</div>
    </div>`
    hooks.preview(car, angle)
  }
  function driver() {
    const cleared = p.results.filter((r) => r.mask).length
    const elite = p.results.filter((r) => r.mask === 7).length
    const rPts = readRankedNum('f1Points')
    const fleetInGame = fleet.filter(c => hooks.available(c.id))
    const badges = [
      ['First flag', 'Clear a season round', cleared, 1],
      ['Podium club', 'Finish in the top three', p.podiums, 3],
      ['Velocity', 'Reach 330 km/h', p.peak, 330],
      ['Sideways', 'Bank 10,000 drift points', p.drift, 10000],
      ['Long haul', 'Drive 100 km', Math.floor(p.km / 1000), 100],
      ['Collector', 'Own the full fleet', fleetInGame.filter(c => p.owned.includes(c.id)).length, fleetInGame.length],
      [
        'Chief engineer',
        'Max out a car setup',
        Math.max(...Object.values(p.cars).map((c) => c.purchased.reduce((a, b) => a + b, 0))),
        21,
      ],
      ['Champion', 'Win the season finale', Number(!!p.results.at(-1)?.mask), 1],
      ['Perfect season', 'Three stars in every round', elite, events.length],
    ] as const
    body.innerHTML += `<div class="headliner"><div><small>CAREER &nbsp; / &nbsp; ACHIEVEMENTS</small>
      <h3>${rPts >= 250 ? 'World Champion' : rPts >= 120 ? 'Contender' : rPts >= 50 ? 'Points Scorer' : stars(p) >= 30 ? 'Elite' : stars(p) >= 12 ? 'Pro' : 'Rookie'}</h3></div>
      <div>${cleared} / 20 rounds · ${p.wins} season wins<br>${cr(p.earned)} earned</div></div>
      <div class="badges">${badges
        .map(
          ([name, desc, n, total]) => `<div class="${n >= total ? 'won' : ''}">
        <strong>${n >= total ? '★ ' : '◇ '}${name}</strong><span>${desc}</span>${progress(n, total)}<small>${n.toLocaleString('en-US')} / ${total.toLocaleString('en-US')}</small></div>`,
        )
        .join('')}</div>`
  }
  function championship() {
    const ident = hooks.championshipIdentity?.() ?? { team: getCar(p.driver).name, code: 'YOU' }
    const state = loadChampionship(ident.team, ident.code)
    const { drivers, constructors, completed, nextRound } = computeStandings(state)
    const pDriverIdx = drivers.findIndex((d) => d.you)
    const pDriver = drivers[pDriverIdx]
    const pCtorIdx = constructors.findIndex((c) => c.hasPlayer)
    const pCtor = constructors[pCtorIdx]
    const nextIdx = nextRound ? calendar2026.indexOf(nextRound) : -1
    const fmtLap = (s: number | null) => {
      if (!s || !Number.isFinite(s)) return '—'
      const m = Math.floor(s / 60)
      const sec = (s % 60).toFixed(2).padStart(5, '0')
      return `${m}:${sec}`
    }
    const tableHtml =
      champView === 0
        ? `<div class="champTable">
            <div class="ctHead"><span>POS</span><span>DRIVER</span><span>TEAM</span><span>WINS</span><span>POD</span><span>PTS</span></div>
            <div class="ctBody">${drivers
              .map(
                (d, i) => `<div class="ctRow${d.you ? ' you' : ''}${i === 0 ? ' leader' : ''}">
                  <span class="ctPos">${i + 1}</span>
                  <span class="ctDriver"><i class="ctBar" style="background:${d.color}"></i><b>${d.code}</b>${d.you ? '<em class="ctYou">YOU</em>' : ''}</span>
                  <span class="ctTeam">${d.shortTeam}</span>
                  <span class="ctNum">${d.wins}</span>
                  <span class="ctNum">${d.podiums}</span>
                  <span class="ctPts">${d.points}</span>
                </div>`,
              )
              .join('')}</div>
          </div>`
        : champView === 1
        ? `<div class="champTable ctor">
            <div class="ctHead"><span>POS</span><span>CONSTRUCTOR</span><span>DRIVERS</span><span>WINS</span><span>POD</span><span>PTS</span></div>
            <div class="ctBody">${constructors
              .map(
                (c, i) => `<div class="ctRow${c.hasPlayer ? ' you' : ''}${i === 0 ? ' leader' : ''}">
                  <span class="ctPos">${i + 1}</span>
                  <span class="ctDriver"><i class="ctBar" style="background:${c.color}"></i><b>${c.short}</b></span>
                  <span class="ctTeam">${c.drivers[0]} · ${c.drivers[1]}</span>
                  <span class="ctNum">${c.wins}</span>
                  <span class="ctNum">${c.podiums}</span>
                  <span class="ctPts">${c.points}</span>
                </div>`,
              )
              .join('')}</div>
          </div>`
        : `<div class="champCalendar">${calendar2026
            .map((r, i) => {
              const res = state.rounds[r.trackId]
              const isNext = nextRound?.trackId === r.trackId
              return `<button class="calCard${res ? ' done' : ''}${isNext ? ' next' : ''}" data-do="champRace:${i}" style="--acc:${r.accent}">
                <div class="calTop"><span>R${String(r.round).padStart(2, '0')}</span><em>${res ? 'P' + res.playerPos + ' · +' + res.playerPts + ' PTS' : isNext ? 'NEXT GP' : r.lengthKm + ' KM'}</em></div>
                <strong>${r.name}</strong>
                <small>${res ? 'Best lap ' + fmtLap(res.bestLap) : r.country}</small>
              </button>`
            })
            .join('')}</div>`

    body.innerHTML = `
      <div class="champHero">
        <div class="champHeroLeft">
          <small>2026 FIA FORMULA 1 WORLD CHAMPIONSHIP · ${completed} / 24 ROUNDS</small>
          <h3>${completed >= 24 ? (pDriverIdx === 0 ? '2026 WORLD CHAMPION' : 'SEASON COMPLETE') : nextRound ? 'ROUND ' + String(nextRound.round).padStart(2, '0') + ' · ' + nextRound.name.toUpperCase() : '2026 SEASON'}</h3>
          <div class="champStats">
            <div><small>WDC POS</small><strong>P${pDriverIdx + 1}</strong></div>
            <div><small>DRIVER PTS</small><strong>${pDriver?.points ?? 0}</strong></div>
            <div><small>WCC POS</small><strong>P${pCtorIdx + 1}</strong></div>
            <div><small>TEAM PTS</small><strong>${pCtor?.points ?? 0}</strong></div>
          </div>
        </div>
        <div class="champHeroRight">
          ${nextIdx >= 0 ? `<button class="primary" data-do="champRace:${nextIdx}">RACE ROUND ${String(nextRound!.round).padStart(2, '0')} →</button>` : ''}
          <button class="champResetBtn" data-do="champReset:0">Reset 2026 Season</button>
        </div>
      </div>
      <div class="champSubTabs">
        <button data-do="champTab:0" aria-pressed="${champView === 0}">Drivers' Championship (22)</button>
        <button data-do="champTab:1" aria-pressed="${champView === 1}">Constructors' Championship (11)</button>
        <button data-do="champTab:2" aria-pressed="${champView === 2}">24-Race Calendar</button>
      </div>
      ${tableHtml}
    `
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
      case 'champTab':
        champView = n
        break
      case 'champRace': {
        const roundItem = calendar2026[n]
        if (roundItem && hooks.launchChampionshipRound) {
          launching = true
          panel.close()
          hooks.launchChampionshipRound(roundItem.trackId)
          return
        }
        break
      }
      case 'champReset': {
        const ident = hooks.championshipIdentity?.() ?? { team: getCar(p.driver).name, code: 'YOU' }
        resetChampionship(ident.team, ident.code)
        hooks.onSeasonReset?.()
        message = '2026 Championship reset'
        hooks.click()
        break
      }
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
      case 'pickCar': {
        const picked = fleet.find((c) => c.id === n)
        if (picked && hooks.available(picked.id)) {
          car = picked
          resetLevel()
        }
        break
      }
      case 'useShowroomCar': {
        p.driver = car.id
        if (!p.owned.includes(car.id)) p.owned.push(car.id)
        save()
        message = car.name + ' selected'
        break
      }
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
        angle = [Math.PI, Math.PI / 2, 0][n]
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
