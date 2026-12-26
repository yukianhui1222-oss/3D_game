import test from 'node:test'
import assert from 'node:assert/strict'
import {
  F1_POINTS,
  calendar2026,
  computeStandings,
  defaultChampionship,
  f1Constructors2026,
  loadChampionship,
  mergeChampionship,
  recordChampionshipRound,
} from './championship.ts'

test('2026 championship calendar contains all 24 F1 circuits and 11 constructors / 22 drivers', () => {
  assert.equal(calendar2026.length, 24)
  assert.equal(f1Constructors2026.length, 11)
  const initial = defaultChampionship('Mercedes-AMG W17', 'KIA')
  const { drivers, constructors, completed, nextRound } = computeStandings(initial)
  assert.equal(drivers.length, 22)
  assert.equal(constructors.length, 11)
  assert.equal(completed, 0)
  assert.equal(nextRound?.round, 1)
  assert.equal(drivers.filter((d) => d.you).length, 1)
})

test('2026 chassis upgrades preserve local and cloud championship points', () => {
  const trackId = calendar2026[0].trackId
  for (const [oldTeam, current] of [['Alpine A525', 'Alpine A526'], ['Racing Bulls VCARB 01', 'Racing Bulls VCARB 03']]) {
    const saved = defaultChampionship(oldTeam, 'KIA')
    saved.rounds[trackId] = {
      trackId, playerPos: 1, playerPts: 25, bestLap: 84,
      order: [{ code: 'KIA', team: oldTeam, you: true }],
    }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    try {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => JSON.stringify(saved) } })
      for (const state of [loadChampionship(), mergeChampionship(defaultChampionship(), saved)]) {
        assert.equal(state.playerTeam, current)
        const standings = computeStandings(state)
        assert.equal(standings.constructors[0].team, current)
        assert.equal(standings.constructors[0].points, 25)
        assert.equal(standings.drivers.find(d => d.you).points, 25)
      }
    } finally {
      if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
      else delete globalThis.localStorage
    }
  }
})

test('recording a Grand Prix awards F1 points to both drivers and constructors accurately', () => {
  let state = defaultChampionship('Mercedes-AMG W17', 'KIA')
  const r1 = recordChampionshipRound(state, {
    trackId: calendar2026[0].trackId,
    playerTeam: 'Mercedes-AMG W17',
    playerCode: 'KIA',
    board: [
      { code: 'KIA', you: true },
      { code: 'ANT', you: false },
      { code: 'VER', you: false },
    ],
    bestLap: 82.45,
  })
  assert.ok(r1)
  assert.equal(r1.result.playerPos, 1)
  assert.equal(r1.result.playerPts, F1_POINTS[0])
  state = r1.state

  const { drivers, constructors, completed, nextRound } = computeStandings(state)
  assert.equal(completed, 1)
  assert.equal(nextRound?.round, 2)
  assert.equal(drivers[0].code, 'KIA')
  assert.equal(drivers[0].points, 25)
  assert.equal(drivers[0].wins, 1)
  assert.equal(constructors[0].team, 'Mercedes-AMG W17')
  assert.equal(constructors[0].points, 25 + 18)
  assert.equal(constructors[0].wins, 1)
})

test('mergeChampionship preserves completed rounds across cloud and local saves', () => {
  const localRes = recordChampionshipRound(defaultChampionship('Mercedes-AMG W17', 'KIA'), {
    trackId: calendar2026[0].trackId,
    playerTeam: 'Mercedes-AMG W17',
    playerCode: 'KIA',
    board: [{ code: 'KIA', you: true }],
    bestLap: 83.1,
  })
  const remoteRes = recordChampionshipRound(defaultChampionship('Mercedes-AMG W17', 'KIA'), {
    trackId: calendar2026[1].trackId,
    playerTeam: 'Mercedes-AMG W17',
    playerCode: 'KIA',
    board: [{ code: 'KIA', you: true }],
    bestLap: 79.4,
  })
  assert.ok(localRes && remoteRes)
  const merged = mergeChampionship(localRes.state, remoteRes.state)
  assert.equal(Object.keys(merged.rounds).length, 2)
  assert.ok(merged.rounds[calendar2026[0].trackId])
  assert.ok(merged.rounds[calendar2026[1].trackId])
})
