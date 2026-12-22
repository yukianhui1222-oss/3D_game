export type RankedTier = {
  id: string
  name: string
  zhName: string
  badge: string
  color: string
  glow: string
  minPts: number
  promoPts: number
  reqPos: number
  reqPeak: number
  laps: number
  trialName: string
  trialDesc: string
  rewardCr: number
}

export const rankedTiers: RankedTier[] = [
  {
    id: 'bronze',
    name: 'BRONZE',
    zhName: '青铜车手',
    badge: 'BRZ',
    color: '#cd7f32',
    glow: 'rgba(205, 127, 50, 0.35)',
    minPts: 0,
    promoPts: 50,
    reqPos: 12,
    reqPeak: 220,
    laps: 3,
    trialName: 'ROOKIE PROMOTION',
    trialDesc: '22-car grid · Finish Top 12 & reach 220 km/h',
    rewardCr: 2000,
  },
  {
    id: 'silver',
    name: 'SILVER',
    zhName: '白银车手',
    badge: 'SLV',
    color: '#cbd5e1',
    glow: 'rgba(203, 213, 225, 0.35)',
    minPts: 50,
    promoPts: 120,
    reqPos: 10,
    reqPeak: 250,
    laps: 5,
    trialName: 'POINTS PROMOTION',
    trialDesc: '22-car grid · Finish Top 10 & reach 250 km/h',
    rewardCr: 3500,
  },
  {
    id: 'gold',
    name: 'GOLD',
    zhName: '黄金车手',
    badge: 'GLD',
    color: '#facc15',
    glow: 'rgba(250, 204, 21, 0.38)',
    minPts: 120,
    promoPts: 210,
    reqPos: 7,
    reqPeak: 270,
    laps: 7,
    trialName: 'MIDFIELD PROMOTION',
    trialDesc: '22-car grid · Finish Top 7 & reach 270 km/h',
    rewardCr: 5000,
  },
  {
    id: 'platinum',
    name: 'PLATINUM',
    zhName: '铂金车手',
    badge: 'PLT',
    color: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.38)',
    minPts: 210,
    promoPts: 320,
    reqPos: 5,
    reqPeak: 285,
    laps: 10,
    trialName: 'FRONT-RUNNER TRIAL',
    trialDesc: '22-car grid · Finish Top 5 & reach 285 km/h',
    rewardCr: 7500,
  },
  {
    id: 'diamond',
    name: 'DIAMOND',
    zhName: '钻石车手',
    badge: 'DIA',
    color: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.4)',
    minPts: 320,
    promoPts: 460,
    reqPos: 3,
    reqPeak: 300,
    laps: 13,
    trialName: 'PODIUM TRIAL',
    trialDesc: '22-car grid · Finish Podium (Top 3) & reach 300 km/h',
    rewardCr: 10000,
  },
  {
    id: 'master',
    name: 'MASTER',
    zhName: '大师车手',
    badge: 'MST',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.42)',
    minPts: 460,
    promoPts: 650,
    reqPos: 1,
    reqPeak: 315,
    laps: 16,
    trialName: 'CHAMPION TRIAL',
    trialDesc: '22-car grid · Win P1 & reach 315 km/h',
    rewardCr: 15000,
  },
  {
    id: 'legend',
    name: 'APEX LEGEND',
    zhName: '最强王者',
    badge: 'APX',
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.45)',
    minPts: 650,
    promoPts: 9999,
    reqPos: 1,
    reqPeak: 325,
    laps: 20,
    trialName: 'MAX RANK REACHED',
    trialDesc: 'Defend your crown on the 22-car grid!',
    rewardCr: 25000,
  },
]

const tierKey = 'nr.rankedTier'
const resetKey = 'nr.rankedResetV2'

let resetChecked = false
function ensureFreshSeasonOnce(): void {
  if (resetChecked) return
  resetChecked = true
  try {
    if (localStorage.getItem(resetKey) === '1') return
    localStorage.setItem('nr.f1Points', '0')
    localStorage.setItem('nr.rankedMatches', '0')
    localStorage.setItem('nr.rankedWins', '0')
    localStorage.setItem('nr.rankedBest', '0')
    localStorage.setItem(tierKey, '0')
    localStorage.setItem(resetKey, '1')
  } catch {}
}
ensureFreshSeasonOnce()

export function readRankedNum(key: string): number {
  ensureFreshSeasonOnce()
  try {
    return Number(localStorage.getItem('nr.' + key)) || 0
  } catch {
    return 0
  }
}

export function loadRankedTier(): number {
  ensureFreshSeasonOnce()
  try {
    const raw = Number(localStorage.getItem(tierKey)) || 0
    return Math.max(0, Math.min(rankedTiers.length - 1, Math.floor(raw)))
  } catch {
    return 0
  }
}

export function saveRankedTier(tier: number): void {
  try {
    const safe = Math.max(0, Math.min(rankedTiers.length - 1, Math.floor(tier)))
    localStorage.setItem(tierKey, String(safe))
  } catch {}
}

export function tierLaps(tierIdx: number): number {
  const safe = Math.max(0, Math.min(rankedTiers.length - 1, Math.floor(tierIdx)))
  return Math.min(20, rankedTiers[safe].laps)
}

export function isPromoReady(tier: number, pts: number): boolean {
  const cur = rankedTiers[Math.max(0, Math.min(rankedTiers.length - 1, tier))]
  return tier < rankedTiers.length - 1 && pts >= cur.promoPts
}

export function checkPromoPass(
  tier: number,
  pts: number,
  finishPos: number,
  peakKmh: number,
): boolean {
  if (!isPromoReady(tier, pts)) return false
  const cur = rankedTiers[tier]
  return finishPos >= 1 && finishPos <= cur.reqPos && peakKmh >= cur.reqPeak
}

/** Crisp inline SVG competitive rank emblems for all 7 tiers. */
export function tierEmblemSvg(id: string, size = 48): string {
  const s = `width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"`
  switch (id) {
    case 'bronze':
      return `<svg ${s}>
        <defs><linearGradient id="rb_${size}" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse"><stop stop-color="#f3b06b"/><stop offset="0.55" stop-color="#cd7f32"/><stop offset="1" stop-color="#7c3f14"/></linearGradient></defs>
        <path d="M32 6 52 14v17c0 13.5-8.6 22.8-20 27C20.6 53.8 12 44.5 12 31V14L32 6Z" fill="url(#rb_${size})" stroke="#ffd2a1" stroke-width="2.2"/>
        <path d="M32 13 46 18.5v12.2c0 9.6-5.8 16.5-14 19.8-8.2-3.3-14-10.2-14-19.8V18.5L32 13Z" fill="#2a160a" fill-opacity="0.45"/>
        <path d="m22 33 10-10 10 10-3.2 3.2L32 29.4l-6.8 6.8L22 33Z" fill="#ffe6c7"/>
      </svg>`
    case 'silver':
      return `<svg ${s}>
        <defs><linearGradient id="rs_${size}" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#f8fafc"/><stop offset="0.55" stop-color="#cbd5e1"/><stop offset="1" stop-color="#64748b"/></linearGradient></defs>
        <path d="M32 5 53 14v18c0 14-9 23.5-21 27C20 55.5 11 46 11 32V14L32 5Z" fill="url(#rs_${size})" stroke="#ffffff" stroke-width="2.2"/>
        <path d="M32 12 46 18v13c0 10-5.8 17-14 20.5-8.2-3.5-14-10.5-14-20.5V18L32 12Z" fill="#0f172a" fill-opacity="0.48"/>
        <path d="m21 30 11-9.5L43 30l-3 3-8-6.8-8 6.8-3-3Zm0 8 11-9.5L43 38l-3 3-8-6.8-8 6.8-3-3Z" fill="#f1f5f9"/>
      </svg>`
    case 'gold':
      return `<svg ${s}>
        <defs><linearGradient id="rg_${size}" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#fef08a"/><stop offset="0.5" stop-color="#facc15"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs>
        <path d="M10 22 4 14l11 3 5-9 12 8 12-8 5 9 11-3-6 8v11c0 13.5-9.5 23-22 27C19.5 56 10 46.5 10 33V22Z" fill="url(#rg_${size})" stroke="#fef9c3" stroke-width="2"/>
        <path d="M32 15 47 21v11.5c0 9.6-6.2 16.5-15 20-8.8-3.5-15-10.4-15-20V21l15-6Z" fill="#451a03" fill-opacity="0.48"/>
        <path d="m32 21 3.4 7.2 7.9 1-5.8 5.5 1.5 7.8-7-3.8-7 3.8 1.5-7.8-5.8-5.5 7.9-1L32 21Z" fill="#fef08a"/>
      </svg>`
    case 'platinum':
      return `<svg ${s}>
        <defs><linearGradient id="rp_${size}" x1="6" y1="8" x2="58" y2="56" gradientUnits="userSpaceOnUse"><stop stop-color="#cffafe"/><stop offset="0.5" stop-color="#22d3ee"/><stop offset="1" stop-color="#0e7490"/></linearGradient></defs>
        <path d="M4 20 18 16l6 10-8 10L4 20Zm56 0L46 16l-6 10 8 10 12-16Z" fill="#0891b2" stroke="#a5f3fc" stroke-width="1.6"/>
        <path d="M32 6 50 16v16c0 12.5-7.6 21-18 25-10.4-4-18-12.5-18-25V16L32 6Z" fill="url(#rp_${size})" stroke="#ecfeff" stroke-width="2.2"/>
        <path d="M32 14 43 20v11c0 8.5-4.8 14.5-11 17.5-6.2-3-11-9-11-17.5V20l11-6Z" fill="#083344" fill-opacity="0.55"/>
        <path d="M32 20 40 31 32 42 24 31l8-11Z" fill="#a5f3fc" stroke="#ffffff" stroke-width="1.4"/>
      </svg>`
    case 'diamond':
      return `<svg ${s}>
        <defs><linearGradient id="rd_${size}" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#dbeafe"/><stop offset="0.45" stop-color="#60a5fa"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs>
        <path d="M3 18 17 13l7 11-7 13L3 18Zm58 0L47 13l-7 11 7 13 14-19Z" fill="#2563eb" stroke="#bfdbfe" stroke-width="1.6"/>
        <path d="M32 4 52 24 32 58 12 24 32 4Z" fill="url(#rd_${size})" stroke="#eff6ff" stroke-width="2.2"/>
        <path d="M12 24h40M32 4 23 24l9 34 9-34L32 4Z" stroke="#eff6ff" stroke-width="1.5" stroke-opacity="0.7"/>
        <path d="M32 16 39 24 32 40 25 24l7-8Z" fill="#ffffff" fill-opacity="0.88"/>
      </svg>`
    case 'master':
      return `<svg ${s}>
        <defs><linearGradient id="rm_${size}" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse"><stop stop-color="#f5d0fe"/><stop offset="0.5" stop-color="#c084fc"/><stop offset="1" stop-color="#6b21a8"/></linearGradient></defs>
        <path d="M4 16 18 14l8 12-9 12L4 16Zm56 0L46 14l-8 12 9 12 13-22Z" fill="#7e22ce" stroke="#f0abfc" stroke-width="1.6"/>
        <path d="m18 18 6-9 8 7 8-7 6 9v15c0 12.5-8.2 21-14 25-5.8-4-14-12.5-14-25V18Z" fill="url(#rm_${size})" stroke="#fae8ff" stroke-width="2.2"/>
        <path d="m32 19 3 6.2 6.8.9-5 4.8 1.3 6.8-6.1-3.3-6.1 3.3 1.3-6.8-5-4.8 6.8-.9L32 19Z" fill="#fef08a"/>
        <circle cx="32" cy="44" r="3" fill="#f5d0fe"/>
      </svg>`
    default:
      return `<svg ${s}>
        <defs><linearGradient id="rl_${size}" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#fef08a"/><stop offset="0.45" stop-color="#fb7185"/><stop offset="1" stop-color="#be123c"/></linearGradient></defs>
        <path d="M2 16 18 10l9 15-8 16L2 16Zm60 0L46 10l-9 15 8 16 17-25Z" fill="url(#rl_${size})" stroke="#fef08a" stroke-width="1.6"/>
        <path d="m16 17 7-11 9 8 9-8 7 11v15c0 13.5-8.5 22.5-16 27-7.5-4.5-16-13.5-16-27V17Z" fill="url(#rl_${size})" stroke="#fef9c3" stroke-width="2.4"/>
        <path d="m32 17 4 8.2 9 1.2-6.6 6.3 1.6 9-8-4.3-8 4.3 1.6-9-6.6-6.3 9-1.2L32 17Z" fill="#fef08a" stroke="#fff7ed" stroke-width="1.2"/>
        <path d="M22 48c4 3 16 3 20 0" stroke="#fef08a" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`
  }
}
