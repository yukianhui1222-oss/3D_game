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
    trialName: 'MAX RANK REACHED',
    trialDesc: 'Defend your crown on the 22-car grid!',
    rewardCr: 25000,
  },
]

const tierKey = 'nr.rankedTier'

export function readRankedNum(key: string): number {
  try {
    return Number(localStorage.getItem('nr.' + key)) || 0
  } catch {
    return 0
  }
}

export function loadRankedTier(): number {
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
