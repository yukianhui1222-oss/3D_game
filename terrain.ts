import * as T from 'three'
import type { Circuit } from './race.ts'

// Extend the surveyed route into a ground mesh. Pin vertices near the asphalt,
// then soften the terrain between neighbouring sections at different heights.
export function terrain(course: Circuit, group: T.Group) {
  const { samples, id } = course
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z)
  const step = 6,
    padding = 480
  const left = Math.min(...xs) - padding,
    top = Math.min(...zs) - padding
  const cols = Math.ceil((Math.max(...xs) + padding - left) / step) + 1
  const rows = Math.ceil((Math.max(...zs) + padding - top) / step) + 1
  const size = cols * rows
  const distance = new Float32Array(size).fill(Infinity)
  let heights = new Float32Array(size),
    next = new Float32Array(size)
  const queue = new Int32Array(size)
  let tail = 0
  for (const p of samples) {
    const x = (p.x - left) / step,
      z = (p.z - top) / step
    for (let j = Math.floor(z) - 4; j <= Math.ceil(z) + 4; j++) {
      for (let i = Math.floor(x) - 4; i <= Math.ceil(x) + 4; i++) {
        const index = j * cols + i
        const d = (i - x) ** 2 + (j - z) ** 2
        if (d >= distance[index]) continue
        if (distance[index] === Infinity) queue[tail++] = index
        distance[index] = d
        heights[index] = p.y
      }
    }
  }
  // Flood away from the track rather than scanning the whole lap per vertex.
  const neighbors = [1, -1, cols, -cols]
  for (let head = 0; head < tail; head++) {
    const at = queue[head]
    for (const delta of neighbors) {
      const i = at + delta
      if (i < 0 || i >= size || distance[i] !== Infinity) continue
      if (Math.abs((i % cols) - (at % cols)) > 1) continue
      heights[i] = heights[at]
      distance[i] = 1e6
      queue[tail++] = i
    }
  }
  const geometry = new T.PlaneGeometry((cols - 1) * step, (rows - 1) * step, cols - 1, rows - 1)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(left + ((cols - 1) * step) / 2, 0, top + ((rows - 1) * step) / 2)
  const vertices = geometry.getAttribute('position')
  const pinned = (22 / step) ** 2
  for (let i = 0; i < size; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i)
    // Keep the pit complex level, including the narrow strip between Spa's two straights.
    if (x > -44 && x < 49 && z > -168 && z < 180 && distance[i] >= pinned) {
      heights[i] = -1.65
      distance[i] = pinned - 1
    } else if (distance[i] < pinned) heights[i] -= 1.65
    else if (id === 'spa')
      heights[i] += 12 + 9 * Math.sin(x / 60) * Math.cos(z / 75) + 6 * Math.sin((x + z) / 31)
    else heights[i] += 2 * Math.sin(x / 45) * Math.cos(z / 58)
  }
  next.set(heights)
  for (let pass = 0; pass < 48; pass++) {
    for (let i = cols + 1; i < size - cols - 1; i++) {
      if (i % cols === 0 || i % cols === cols - 1 || distance[i] < pinned) continue
      next[i] =
        (heights[i] * 2 + heights[i - 1] + heights[i + 1] + heights[i - cols] + heights[i + cols]) / 6
    }
    ;[next, heights] = [heights, next]
  }
  for (let i = 0; i < size; i++) vertices.setY(i, heights[i])
  geometry.computeVertexNormals()
  const ground = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({
      color:
        id === 'bahrain'
          ? 0xb5815a
          : id === 'silverstone'
            ? 0x497c59
            : id === 'spa'
              ? 0x175747
              : 0x226244,
      flatShading: true,
    }),
  )
  group.add(ground)
  // Match PlaneGeometry's triangle split so trees sit exactly on the rendered surface.
  return (x: number, z: number) => {
    const u = (x - left) / step,
      v = (z - top) / step
    const col = Math.floor(u),
      row = Math.floor(v)
    const i = row * cols + col,
      a = u - col,
      b = v - row
    if (a + b <= 1) return heights[i] * (1 - a - b) + heights[i + 1] * a + heights[i + cols] * b
    return heights[i + cols + 1] * (a + b - 1) + heights[i + cols] * (1 - a) + heights[i + 1] * (1 - b)
  }
}
