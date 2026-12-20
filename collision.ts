import { clamp, type Circuit } from './race.ts'

/** Realistic 2026 F1 chassis half-extents in metres (total ~4.9m x 2.05m). */
export const F1_HALF_LEN = 2.45
export const F1_HALF_WID = 1.03

export type SolidCar = {
  x: number
  z: number
  vx: number
  vz: number
  yaw: number
  /** Dynamic lateral displacement rate in m/s (for AI knockback / side-scrub). */
  sideVel: number
  /** Visual yaw wobble/slip in radians after a side-to-side hit. */
  yawKick: number
}

export type ContactResult = {
  hit: boolean
  /** Normal pointing from car B -> car A (world XZ). */
  nx: number
  nz: number
  /** Positional overlap depth in metres. */
  depth: number
  /** Closing speed along contact normal (m/s, positive when colliding). */
  closing: number
  /** World contact point (approx midpoint). */
  cx: number
  cz: number
  /** Recommended impulse magnitude to separate cars cleanly. */
  impulse: number
}

/**
 * Oriented 2D box/capsule intersection using the separating axis theorem (SAT)
 * for two slim open-wheel F1 chassis in world XZ space.
 */
export function testF1Collision(
  ax: number,
  az: number,
  ayaw: number,
  avx: number,
  avz: number,
  bx: number,
  bz: number,
  byaw: number,
  bvx: number,
  bvz: number,
  halfLen = F1_HALF_LEN,
  halfWid = F1_HALF_WID,
): ContactResult | null {
  const dx = ax - bx
  const dz = az - bz
  // Quick broadphase reject before SAT trig.
  const maxR = halfLen * 2 + halfWid * 2
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) return null
  if (dx * dx + dz * dz > (halfLen * 2 + 0.5) * (halfLen * 2 + 0.5)) return null

  const aFx = Math.sin(ayaw),
    aFz = Math.cos(ayaw)
  const aRx = Math.cos(ayaw),
    aRz = -Math.sin(ayaw)
  const bFx = Math.sin(byaw),
    bFz = Math.cos(byaw)
  const bRx = Math.cos(byaw),
    bRz = -Math.sin(byaw)

  const axes = [
    [aFx, aFz],
    [aRx, aRz],
    [bFx, bFz],
    [bRx, bRz],
  ] as const

  let minOverlap = Infinity
  let bestNx = 0
  let bestNz = 0

  for (let i = 0; i < 4; i++) {
    const ux = axes[i][0]
    const uz = axes[i][1]
    const projA =
      Math.abs(ux * aFx + uz * aFz) * halfLen + Math.abs(ux * aRx + uz * aRz) * halfWid
    const projB =
      Math.abs(ux * bFx + uz * bFz) * halfLen + Math.abs(ux * bRx + uz * bRz) * halfWid
    const dist = Math.abs(dx * ux + dz * uz)
    const overlap = projA + projB - dist
    if (overlap <= 0) return null
    if (overlap < minOverlap) {
      minOverlap = overlap
      const sign = dx * ux + dz * uz >= 0 ? 1 : -1
      bestNx = ux * sign
      bestNz = uz * sign
    }
  }

  const rvx = avx - bvx
  const rvz = avz - bvz
  const closing = -(rvx * bestNx + rvz * bestNz)
  // Soft realistic F1 carbon/rubber restitution so contacts deflect smoothly instead of stopping dead.
  const restitution = 0.08
  const impulse = closing > 0 ? Math.min((1 + restitution) * closing * 0.28, 5.5) : 0

  return {
    hit: true,
    nx: bestNx,
    nz: bestNz,
    depth: minOverlap,
    closing: Math.max(0, closing),
    cx: (ax + bx) * 0.5,
    cz: (az + bz) * 0.5,
    impulse,
  }
}

const f1PaceCache = new Map<string, { spacing: number; count: number; limits: Float32Array }>()

/**
 * Compute a realistic 2026 Formula 1 speed & late-braking profile along any circuit:
 * ~3.0G lateral cornering grip, ~3.9G carbon-ceramic braking, 340–365 km/h straights.
 * Cached per circuit so per-frame lookup is O(1).
 */
export function f1Pace(course: Circuit, d: number, driverRank: number): number {
  const len = course.length
  let entry = f1PaceCache.get(course.id)
  if (!entry) {
    const spacing = 4
    const count = Math.max(40, Math.round(len / spacing))
    const step = len / count
    const angles = new Float32Array(count)
    for (let i = 0; i < count; i++) angles[i] = course.yaw(i * step)
    const reach = Math.max(2, Math.round(11 / step))
    const limits = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a0 = angles[(i + count - reach) % count]
      const a1 = angles[(i + reach) % count]
      const da = Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)))
      const curve = da / (2 * reach * step)
      // Balanced competitive 2026 F1 cornering grip: hairpins ~25 m/s (90 km/h), sweepers ~65 m/s (234 km/h), straights ~84 m/s (302 km/h).
      limits[i] = clamp(Math.sqrt(22.5 / Math.max(0.001, curve)), 24, 84)
    }
    // Backwards braking propagation (28 m/s² carbon brakes).
    for (let j = count * 2 - 1; j >= 0; j--) {
      const i = j % count
      const next = limits[(i + 1) % count]
      limits[i] = Math.min(limits[i], Math.sqrt(next * next + 2 * 28 * step))
    }
    // Smooth 3-sample corner exit blend so AI rolls onto throttle early and naturally.
    const smooth = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      smooth[i] = (limits[(i + count - 1) % count] + limits[i] * 2 + limits[(i + 1) % count]) * 0.25
    }
    entry = { spacing: step, count, limits: smooth }
    f1PaceCache.set(course.id, entry)
  }
  const wrapped = ((d % len) + len) % len
  const idx = Math.floor(wrapped / entry.spacing) % entry.count
  // Competitive field spread (leaders 0.96x, midfield ~0.91x, backmarkers ~0.86x).
  const skill = 0.96 - clamp(driverRank, 0, 18) * 0.0055
  return entry.limits[idx] * skill
}

export type TacticalBot = {
  d: number
  side: number
  pace: number
  finish: number
  active: boolean
  /** Current lateral velocity (m/s) for smooth lane changes & physical knockback. */
  sideVel: number
  /** Temporary defensive/overtake target lane (-7..7). */
  targetSide: number
  /** Cooldown before starting a new defensive move (FIA one-move spirit). */
  defendHold: number
  defendCooldown: number
  /** Residual chassis yaw disturbance from collisions (rad). */
  yawKick: number
  /** Current tactical state for visuals / telemetry. */
  tactic: 'line' | 'defend' | 'attack' | 'avoid'
}

export type TrafficSnap = {
  d: number
  side: number
  pace: number
}

/**
 * Full F1 racecraft step for an AI car: racing line, overtaking slower traffic,
 * mirror-watching defensive blocking when a faster car behind closes in,
 * and smooth lateral velocity integration.
 */
export function computeBotTactics(
  course: Circuit,
  bot: TacticalBot,
  botIndex: number,
  allTraffic: readonly TrafficSnap[],
  selfTrafficIndex: number,
  dt: number,
  wet: number,
) {
  const bend = Math.sin(course.yaw(bot.d + 38) - course.yaw(bot.d))
  const bendAhead = Math.sin(course.yaw(bot.d + 78) - course.yaw(bot.d + 25))
  const apexSign = Math.sign(Math.abs(bend) > 0.08 ? bend : bendAhead)
  const baseLine = clamp(bend * 4.2, -1, 1) * (1.2 + (botIndex % 4) * 0.45)

  bot.defendHold = Math.max(0, bot.defendHold - dt)
  bot.defendCooldown = Math.max(0, bot.defendCooldown - dt)
  bot.yawKick *= Math.exp(-dt * 5.2)

  // Check if a target lane is safely clear of other cars (generous F1 racing room).
  const isLaneClear = (lane: number) => {
    for (let i = 0; i < allTraffic.length; i++) {
      if (i === selfTrafficIndex) continue
      const o = allTraffic[i]
      const ahead = course.delta(o.d, bot.d)
      if (ahead < -9.5 || ahead > 20) continue
      if (Math.abs(lane - o.side) < 3.35) return false
    }
    return true
  }

  let leader: TrafficSnap | null = null
  let leaderGap = 100
  let threat: TrafficSnap | null = null
  let threatGap = -100
  let blockedLeft = false
  let blockedRight = false

  for (let i = 0; i < allTraffic.length; i++) {
    if (i === selfTrafficIndex) continue
    const o = allTraffic[i]
    const gap = course.delta(o.d, bot.d)
    // Detect side-by-side cars so we ALWAYS leave racing room and never turn into them.
    if (Math.abs(gap) < 8.5) {
      const ds = o.side - bot.side
      if (ds > -4.6 && ds < -0.1) blockedLeft = true
      if (ds >= 0.1 && ds < 4.6) blockedRight = true
    }
    // Car ahead in our lane (look 34m ahead for smooth early planning).
    if (gap > 0 && gap < leaderGap && gap < 34 && Math.abs(o.side - bot.side) < 3.1) {
      leader = o
      leaderGap = gap
    }
    // Faster car clearly behind preparing an overtake (never defend if already alongside!).
    const closing = o.pace - bot.pace
    if (gap < -8.5 && gap > -30 && closing > 0.8 && gap > threatGap) {
      threat = o
      threatGap = gap
    }
  }

  let target = baseLine
  let speedCap = Infinity
  let tactic: TacticalBot['tactic'] = 'line'

  if (blockedLeft || blockedRight) {
    // Hold steady line side-by-side; nudge slightly away only if cramped.
    target = bot.side + (blockedLeft && !blockedRight ? 0.8 : blockedRight && !blockedLeft ? -0.8 : 0)
    target = clamp(target, -6.9, 6.9)
    tactic = 'avoid'
    if (leader && leaderGap < 11) {
      speedCap = Math.max(0, leader.pace + (leaderGap - 7.5) * 1.6)
    }
  } else if (leader && leaderGap < 28) {
    // Smoothly pull out early to overtake the slower car ahead.
    const preferLeft = leader.side > 0 ? -1 : 1
    const first = clamp(leader.side + preferLeft * 4.0, -6.9, 6.9)
    const second = clamp(leader.side - preferLeft * 4.0, -6.9, 6.9)
    if (isLaneClear(first)) {
      target = first
      tactic = 'attack'
    } else if (isLaneClear(second)) {
      target = second
      tactic = 'attack'
    } else {
      tactic = 'avoid'
      // Smoothly match the leader's speed keeping a clean ~8.5m nose-to-tail gap.
      speedCap = Math.max(0, leader.pace + (leaderGap - 8.5) * 1.45)
    }
  } else if (threat && (bot.defendHold > 0 || bot.defendCooldown <= 0)) {
    // Clean FIA-style one-move defense when the car behind is still clearly behind us.
    const coverCorner = Math.abs(bend) > 0.14 || Math.abs(bendAhead) > 0.18
    const desiredBlock = coverCorner
      ? clamp(apexSign * 3.8, -6.4, 6.4)
      : clamp(threat.side, -6.2, 6.2)
    if (isLaneClear(desiredBlock)) {
      target = desiredBlock
      tactic = 'defend'
      if (bot.defendHold <= 0) {
        bot.defendHold = 1.4
        bot.defendCooldown = 3.2
      }
    }
  } else if (bot.defendHold > 0 && isLaneClear(bot.targetSide)) {
    target = bot.targetSide
    tactic = 'defend'
  }

  bot.targetSide = target
  bot.tactic = tactic

  // Calm, smooth F1 lateral steering (no twitchy snapping or side-chopping).
  const grip = clamp(1 - wet * 0.28, 0.65, 1)
  const maxLatSpeed = (tactic === 'defend' ? 4.4 : tactic === 'attack' ? 4.6 : 3.6) * grip
  const desiredLatVel = clamp((target - bot.side) * 2.8, -maxLatSpeed, maxLatSpeed)
  bot.sideVel += (desiredLatVel - bot.sideVel) * Math.min(1, dt * 6.0)
  bot.side = clamp(bot.side + bot.sideVel * dt, -7.2, 7.2)

  return speedCap
}
