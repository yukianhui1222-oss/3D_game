// Distances along our simplified racing lines and heights relative to the grid (metres).
// The lap ranges and key climbs follow Formula 1's "Highs and lows" (see README).
// Intermediate heights are authored approximations, with level pit boxes.
const profiles: Record<string, [number, number][]> = {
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
