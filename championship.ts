import { circuits } from './race.ts'

export const F1_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const
const STORAGE_KEY = 'nr.championship.2026.v1'

export interface ConstructorDef {
  team: string
  short: string
  color: string
  drivers: [string, string]
  strength: number
}

export const f1Constructors2026: readonly ConstructorDef[] = [
  { team: 'McLaren MCL40', short: 'McLaren', color: '#ff8000', drivers: ['NOR', 'PIA'], strength: 97 },
  { team: 'Ferrari SF-26', short: 'Ferrari', color: '#e8002d', drivers: ['LEC', 'HAM'], strength: 96 },
  { team: 'Mercedes-AMG W17', short: 'Mercedes', color: '#27f4d2', drivers: ['RUS', 'ANT'], strength: 95 },
  { team: 'Oracle Red Bull RB22', short: 'Red Bull', color: '#3671c6', drivers: ['VER', 'HAD'], strength: 95 },
  { team: 'Aston Martin AMR26', short: 'Aston Martin', color: '#229971', drivers: ['ALO', 'STR'], strength: 88 },
  { team: 'Williams FW48', short: 'Williams', color: '#00a3ff', drivers: ['ALB', 'SAI'], strength: 86 },
  { team: 'Alpine A526', short: 'Alpine', color: '#ff5fa2', drivers: ['GAS', 'DOO'], strength: 84 },
  { team: 'Racing Bulls VCARB 03', short: 'Racing Bulls', color: '#2b7fff', drivers: ['TSU', 'LAW'], strength: 84 },
  { team: 'Haas VF-26', short: 'Haas', color: '#e10600', drivers: ['OCO', 'BEA'], strength: 82 },
  { team: 'Audi R26', short: 'Audi', color: '#e6002b', drivers: ['HUL', 'BOR'], strength: 81 },
  { team: 'Cadillac MAC-26', short: 'Cadillac', color: '#d0d6e0', drivers: ['PER', 'BOT'], strength: 79 },
]

export interface CalendarRound {
  round: number
  trackId: string
  name: string
  country: string
  lengthKm: string
  accent: string
}

export const calendar2026: readonly CalendarRound[] = circuits
  .filter((c) => c.id !== 'bay')
  .map((c, idx) => ({
    round: idx + 1,
    trackId: c.id,
    name: c.name,
    country: c.style || 'GRAND PRIX',
    lengthKm: (c.length / 1000).toFixed(3),
    accent: c.colors[0],
  }))

export interface RoundResult {
  trackId: string
  order: { code: string; team: string; you?: boolean }[]
  playerPos: number
  playerPts: number
  bestLap: number | null
}

export interface ChampionshipState {
  generation?: number
  playerTeam: string
  playerCode: string
  rounds: Record<string, RoundResult>
}

export interface DriverStanding {
  code: string
  team: string
  shortTeam: string
  color: string
  points: number
  wins: number
  podiums: number
  bestFinish: number
  you: boolean
}

export interface ConstructorStanding {
  team: string
  short: string
  color: string
  drivers: [string, string]
  points: number
  wins: number
  podiums: number
  hasPlayer: boolean
}

export function defaultChampionship(playerTeam = 'Mercedes-AMG W17', playerCode = 'YOU'): ChampionshipState {
  return {
    playerTeam,
    playerCode,
    rounds: {},
  }
}

// Older saves include the chassis name in the team key, including historical results.
function currentTeam(team: string) {
  if (team === 'Alpine A525') return 'Alpine A526'
  if (team === 'Racing Bulls VCARB 01') return 'Racing Bulls VCARB 03'
  return team
}

// A truncated or legacy save must not prevent other weekends from loading.
// Use the actual classification as the single source of positions and points.
function validRounds(raw: ChampionshipState['rounds']) {
  const rounds: ChampionshipState['rounds'] = {}
  for (const { trackId } of calendar2026) {
    const res = raw[trackId]
    if (!Array.isArray(res?.order) || !res.order.length || res.order.length > 22) continue
    const seen = new Set<string>()
    const order: RoundResult['order'] = []
    for (const row of res.order) {
      if (typeof row?.code !== 'string' || !row.code.trim() || typeof row.team !== 'string') break
      const team = currentTeam(row.team)
      const you = row.you === true
      const key = you ? '__YOU__' : row.code
      const constructor = f1Constructors2026.find(c => c.team === team)
      if (!constructor || seen.has(key) || (!you && !constructor.drivers.includes(row.code))) break
      seen.add(key)
      order.push({ code: row.code, team, you })
    }
    const idx = order.findIndex(row => row.you)
    if (order.length !== res.order.length || idx < 0) continue
    rounds[trackId] = {
      trackId, order, playerPos: idx + 1, playerPts: F1_POINTS[idx] ?? 0,
      bestLap: res.bestLap && Number.isFinite(res.bestLap) && res.bestLap > 0 ? res.bestLap : null,
    }
  }
  return rounds
}

// Reset is an explicit change, even if the new season has no races yet.
function generation(state: Partial<ChampionshipState>) {
  const n = state.generation
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0
}

export function loadChampionship(playerTeam = 'Mercedes-AMG W17', playerCode = 'YOU'): ChampionshipState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultChampionship(playerTeam, playerCode)
    const parsed = JSON.parse(raw) as Partial<ChampionshipState>
    if (!parsed || typeof parsed !== 'object' || typeof parsed.rounds !== 'object' || !parsed.rounds) {
      return defaultChampionship(playerTeam, playerCode)
    }
    return {
      playerTeam: typeof parsed.playerTeam === 'string' ? currentTeam(parsed.playerTeam) : playerTeam,
      playerCode: typeof parsed.playerCode === 'string' ? parsed.playerCode : playerCode,
      generation: generation(parsed),
      rounds: validRounds(parsed.rounds),
    }
  } catch {
    return defaultChampionship(playerTeam, playerCode)
  }
}

export function saveChampionship(state: ChampionshipState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {}
}

export function resetChampionship(playerTeam: string, playerCode: string): ChampionshipState {
  const next = defaultChampionship(playerTeam, playerCode)
  next.generation = generation(loadChampionship()) + 1
  saveChampionship(next)
  return next
}

export function mergeChampionship(local: ChampionshipState, remote: unknown): ChampionshipState {
  if (!remote || typeof remote !== 'object') return local
  const r = remote as Partial<ChampionshipState>
  if (!r.rounds || typeof r.rounds !== 'object') return local
  if (Array.isArray(r.rounds) || generation(r) < generation(local)) return local
  const remoteRounds = validRounds(r.rounds)
  if (generation(r) > generation(local)) {
    if (typeof r.playerTeam !== 'string' || typeof r.playerCode !== 'string' ||
        (Object.keys(r.rounds).length && !Object.keys(remoteRounds).length)) return local
    return {
      generation: generation(r), playerTeam: currentTeam(r.playerTeam),
      playerCode: r.playerCode, rounds: remoteRounds,
    }
  }
  const mergedRounds: Record<string, RoundResult> = { ...local.rounds }
  for (const round of calendar2026) {
    const rRes = remoteRounds[round.trackId]
    const lRes = mergedRounds[round.trackId]
    if (rRes && Array.isArray(rRes.order)) {
      if (!lRes || (rRes.playerPts ?? 0) > (lRes.playerPts ?? 0)) {
        mergedRounds[round.trackId] = rRes
      }
    }
  }
  const remoteCount = Object.keys(remoteRounds).length
  if (!remoteCount) return local
  const localCount = Object.keys(local.rounds).length
  return {
    generation: generation(local),
    playerTeam:
      remoteCount > localCount && typeof r.playerTeam === 'string' ? currentTeam(r.playerTeam) : local.playerTeam,
    playerCode:
      remoteCount > localCount && typeof r.playerCode === 'string' ? r.playerCode : local.playerCode,
    rounds: mergedRounds,
  }
}

function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

export function recordChampionshipRound(
  state: ChampionshipState,
  params: {
    trackId: string
    playerTeam: string
    playerCode: string
    board: { code: string; team?: string; you: boolean }[]
    bestLap: number | null
  },
): { state: ChampionshipState; result: RoundResult } | null {
  if (!calendar2026.some((r) => r.trackId === params.trackId)) return null

  const teamEntry =
    f1Constructors2026.find((c) => c.team === params.playerTeam) ?? f1Constructors2026[0]

  // Build full 22-driver roster for this race
  const roster: { code: string; team: string; strength: number; you: boolean }[] = []
  for (const c of f1Constructors2026) {
    for (let seat = 0; seat < 2; seat++) {
      const isPlayer = c.team === teamEntry.team && seat === 0
      roster.push({
        code: isPlayer ? params.playerCode : c.drivers[seat],
        team: c.team,
        strength: c.strength - seat * 1.5,
        you: isPlayer,
      })
    }
  }

  // Reserve known seats before filling unknown/duplicate names. Skipping an
  // unmatched rival would promote every driver behind it, including the player.
  const grid = roster.filter(d => !d.you)
  const player = { code: params.playerCode, team: teamEntry.team, you: true }
  const rows = params.board.filter(r => !r.you).slice(0, grid.length)
  const livePos = params.board.findIndex(r => r.you)
  const used = new Set<string>()
  const matched = rows.map(row => {
    const driver = grid.find(d => d.code === row.code && !used.has(d.code))
    if (driver) used.add(driver.code)
    return driver
  })
  const remaining = grid.filter(d => !used.has(d.code))
    .map(d => ({ ...d, score: d.strength + (hashSeed(params.trackId + ':' + d.code) - .5) * 14 }))
    .sort((a, b) => b.score - a.score)
  let next = 0
  const order: RoundResult['order'] = grid.map((_, i) => {
    const { code, team } = matched[i] ?? remaining[next++]
    return { code, team }
  })
  order.splice(livePos < 0 ? rows.length : livePos, 0, player)

  const playerIdx = order.findIndex((r) => r.you)
  const playerPos = playerIdx >= 0 ? playerIdx + 1 : order.length
  const playerPts = F1_POINTS[playerIdx] ?? 0
  const result: RoundResult = {
    trackId: params.trackId,
    order,
    playerPos,
    playerPts,
    bestLap: params.bestLap,
  }

  const nextState: ChampionshipState = {
    generation: generation(state),
    playerTeam: teamEntry.team,
    playerCode: params.playerCode,
    rounds: {
      ...state.rounds,
      [params.trackId]: result,
    },
  }
  saveChampionship(nextState)
  return { state: nextState, result }
}

export function computeStandings(state: ChampionshipState): {
  drivers: DriverStanding[]
  constructors: ConstructorStanding[]
  completed: number
  nextRound: CalendarRound | null
} {
  const teamEntry =
    f1Constructors2026.find((c) => c.team === state.playerTeam) ?? f1Constructors2026[0]

  const driverMap = new Map<string, DriverStanding>()
  const teamMap = new Map<string, ConstructorStanding>()

  for (const c of f1Constructors2026) {
    const isPlayerTeam = c.team === teamEntry.team
    const d0 = isPlayerTeam ? state.playerCode : c.drivers[0]
    const d1 = c.drivers[1]
    teamMap.set(c.team, {
      team: c.team,
      short: c.short,
      color: c.color,
      drivers: [d0, d1],
      points: 0,
      wins: 0,
      podiums: 0,
      hasPlayer: isPlayerTeam,
    })
    for (let seat = 0; seat < 2; seat++) {
      const you = isPlayerTeam && seat === 0
      const key = you ? '__YOU__' : c.drivers[seat]
      driverMap.set(key, {
        code: you ? state.playerCode : c.drivers[seat],
        team: c.team,
        shortTeam: c.short,
        color: c.color,
        points: 0,
        wins: 0,
        podiums: 0,
        bestFinish: 99,
        you,
      })
    }
  }

  for (const round of calendar2026) {
    const res = state.rounds[round.trackId]
    if (!res) continue
    res.order.forEach((entry, idx) => {
      const pos = idx + 1
      const pts = F1_POINTS[idx] ?? 0
      const key = entry.you ? '__YOU__' : entry.code
      const drv = driverMap.get(key)
      if (drv) {
        drv.points += pts
        if (pos === 1) drv.wins++
        if (pos <= 3) drv.podiums++
        if (pos < drv.bestFinish) drv.bestFinish = pos
      }
      const ctor = teamMap.get(currentTeam(entry.team))
      if (ctor) {
        ctor.points += pts
        if (pos === 1) ctor.wins++
        if (pos <= 3) ctor.podiums++
      }
    })
  }

  const drivers = Array.from(driverMap.values()).sort(
    (a, b) => b.points - a.points || b.wins - a.wins || a.bestFinish - b.bestFinish,
  )
  const constructors = Array.from(teamMap.values()).sort(
    (a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums,
  )

  const completed = calendar2026.filter((r) => !!state.rounds[r.trackId]).length
  const nextRound = calendar2026.find((r) => !state.rounds[r.trackId]) ?? null

  return { drivers, constructors, completed, nextRound }
}
