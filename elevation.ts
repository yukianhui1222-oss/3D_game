import { calendar } from './calendar.ts'
// Distances along our simplified racing lines and heights relative to the grid (metres).
// The lap ranges and key climbs follow Formula 1's "Highs and lows" (see README).
// Intermediate heights are authored approximations, with level pit boxes.
const profiles: Record<string, [number, number][]> = {
  spielberg: [
    [0, 0], [145, 0], [320, 10], [615, 23], [970, 39], [1247, 63.3],
    [1610, 47], [2060, 21], [2270, 15], [2550, 26], [2960, 13],
    [3310, 17], [3660, 24], [3890, 8], [4163, 0],
  ],
  interlagos: [
    [0, 0], [150, 0], [280, 3], [420, -9], [620, -24], [1100, -33],
    [1495, -40], [1770, -27], [1970, -14], [2328, -5], [2560, -16],
    [2750, -10], [2990, -24], [3250, -33], [3590, -22], [3900, -6], [4150, 0],
  ],
  melbourne: [
    [0, 0], [160, 0], [400, 0.8], [1065, 1.7], [1460, 1.1], [1865, 2.1],
    [2190, 1.4], [2840, 0.4], [3370, 0.9], [4080, 2.6], [4470, 1.4],
    [4750, 1.7], [5050, 0],
  ],
  austin: [
    [0, 0], [115, 0], [170, 4], [302, 20], [345, 22.9], [610, 1.2],
    [900, 6], [1200, 4], [1650, 16], [1890, 18], [2170, 2], [2280, 4],
    [2650, 12], [3150, 1], [3440, 3], [3700, 0], [4040, 2], [4470, 0],
    [4770, -4], [4950, -8], [5060, -7], [5360, 0],
  ],
  spa: [
    [0, 0],
    [115, 0],
    [245, 1.2],
    [395, -6],
    [680, -25],
    [807, -32],
    [870, -33.4],
    [932, -27.45],
    [1060, -9.55],
    [1135, -0.5],
    [1220, 3],
    [1500, 12],
    [1950, 36],
    [2240, 49],
    [2475, 51.2],
    [2810, 39],
    [3130, 21],
    [3650, -11],
    [4140, -22],
    [4480, -35],
    [4850, -47],
    [5120, -51],
    [5500, -44],
    [6030, -21],
    [6370, -8],
    [6630, -3],
    [6889, 0],
  ],
  monza: [
    [0, 0],
    [115, 0],
    [615, 2.8],
    [1240, 5.6],
    [1805, 8.2],
    [2230, 8.8],
    [2560, 8],
    [3110, -1.8],
    [3310, -3.2],
    [3650, 1],
    [3890, 1.5],
    [4580, -3],
    [4900, -4],
    [5390, -1.7],
    [5678, 0],
  ],
  silverstone: [
    [0, 0],
    [115, 0],
    [390, 2],
    [800, 5.6],
    [1220, 3.7],
    [1920, -1.4],
    [2190, -2.3],
    [2600, 2],
    [3000, 4.2],
    [3630, 1],
    [4090, 3.5],
    [4750, 6.1],
    [4995, 4.2],
    [5405, -5.2],
    [5580, -4],
    [5776, 0],
  ],
  bahrain: [
    [0, 0],
    [115, 0],
    [570, -1.9],
    [825, 2],
    [1240, 13.4],
    [1350, 15],
    [1760, 9.2],
    [2125, 3.2],
    [2390, 6.1],
    [2610, 1],
    [3300, 0.4],
    [3700, 9.6],
    [4020, 11],
    [4780, 0.8],
    [5297, 0],
  ],
}

// Approximate positions on the in-game lap. Keep only the most useful calls.
const turns: Record<string, [number, string][]> = {
  spielberg: [
    [317, 'Turn 1'], [1247, 'Turn 3 hairpin'], [2063, 'Turn 4'],
    [2554, 'Turn 6'], [2969, 'Turn 7'], [3658, 'Rindt'], [3880, 'Turn 10'],
  ],
  interlagos: [
    [350, 'Senna S'], [560, 'Curva do Sol'], [1000, 'Reta Oposta'],
    [1361, 'Descida do Lago'], [1973, 'Ferradura'], [2328, 'Laranjinha'],
    [2748, 'Bico de Pato'], [2904, 'Mergulho'], [3246, 'Junção'], [3984, 'Café'],
  ],
  melbourne: [
    [329, 'Jones'], [1067, 'Turn 3'], [1433, 'Turn 5'], [1865, 'Turn 6'],
    [2483, 'Lakeside'], [3330, 'Turns 9 – 10'], [4090, 'Turn 11'],
    [4350, 'Turn 12'], [4612, 'Turn 13'], [4762, 'Turn 14'],
  ],
  austin: [
    [329, 'Big Red'], [581, 'Turn 2'], [942, 'The Esses'], [1589, 'Turns 8 – 9'],
    [1865, 'Turn 10'], [2267, 'Turn 11 hairpin'], [2900, 'Back straight'],
    [3437, 'Turn 12'], [3652, 'Stadium'], [3977, 'Turn 15'], [4320, 'Tower'],
    [4745, 'Turn 19'], [5051, 'Turn 20'],
  ],
  spa: [
    [245, 'La Source'],
    [890, 'Eau Rouge'],
    [1040, 'Raidillon'],
    [2240, 'Les Combes'],
    [2475, 'Malmedy'],
    [2880, 'Bruxelles'],
    [3685, 'Pouhon'],
    [4400, 'Fagnes'],
    [4835, 'Stavelot'],
    [6080, 'Blanchimont'],
    [6605, 'Bus Stop'],
  ],
  monza: [
    [615, 'Rettifilo'],
    [1010, 'Curva Grande'],
    [1805, 'Roggia'],
    [2230, 'Lesmo 1'],
    [2560, 'Lesmo 2'],
    [3630, 'Ascari'],
    [4850, 'Parabolica'],
  ],
  silverstone: [
    [295, 'Abbey'],
    [515, 'Farm'],
    [785, 'Village'],
    [930, 'The Loop'],
    [1900, 'Brooklands'],
    [2030, 'Luffield'],
    [2995, 'Copse'],
    [3510, 'Maggotts'],
    [3785, 'Becketts'],
    [4085, 'Chapel'],
    [4995, 'Stowe'],
    [5405, 'Vale'],
    [5480, 'Club'],
  ],
  bahrain: [
    [575, 'Turn 1'],
    [1350, 'Turn 4'],
    [1625, 'Turns 5 – 7'],
    [2125, 'Turn 8'],
    [2610, 'Turn 10'],
    [3310, 'Turn 11'],
    [3655, 'Turn 12'],
    [4015, 'Turn 13'],
    [4780, 'Turn 14'],
  ],
}

for (const track of calendar) {
  profiles[track.id] = track.profile
  turns[track.id] = track.turns
}

export function elevation(id: string, length: number) {
  const knots = profiles[id] ?? [[0, 0]]
  const points = [...knots, [length, 0]]
  // Harmonic mean slopes keep crests and valleys smooth without overshooting.
  const slopes = knots.map(([x, y], i) => (points[i + 1][1] - y) / (points[i + 1][0] - x))
  const tangents = points.map((_, i) => {
    const a = slopes[i - 1],
      b = slopes[i]
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  })
  const levels = knots.map((p) => p[1])
  const low = Math.min(...levels),
    high = Math.max(...levels)
  function height(d: number) {
    if (high === low) return 0
    const x = ((d % length) + length) % length
    let i = 0
    while (i < knots.length - 1 && points[i + 1][0] <= x) i++
    const [a, y] = points[i],
      [b, z] = points[i + 1]
    const t = (x - a) / (b - a)
    return (
      y +
      (z - y) * t * t * (3 - 2 * t) +
      (b - a) * t * (1 - t) * ((1 - t) * tangents[i] - t * tangents[i + 1])
    )
  }
  const grade = (d: number) => (height(d + 1) - height(d - 1)) / 2
  const sectors = turns[id] ?? []
  function landmark(d: number) {
    const x = ((d % length) + length) % length
    return sectors.find(([at]) => x >= at - 135 && x < at + 70)?.[1] ?? ''
  }
  return { height, grade, low, high, landmark }
}
