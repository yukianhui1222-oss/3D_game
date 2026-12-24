import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { glow, groundShadow } from './car.ts'
import type { LoadedF1 } from './mercedes.ts'

type Vec3 = [number, number, number]

// Procedural subtle carbon-weave roughness/color texture for authentic F1 aero parts
function makeCarbonTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#171b23'
  ctx.fillRect(0, 0, 64, 64)
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0
      ctx.fillStyle = diag ? '#222834' : '#12151c'
      ctx.fillRect(x, y, 4, 4)
      ctx.fillRect(x + 4, y + 4, 4, 4)
      ctx.fillStyle = diag ? '#141820' : '#1d222d'
      ctx.fillRect(x + 4, y, 4, 4)
      ctx.fillRect(x, y + 4, 4, 4)
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(10, 10)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Mirror a BufferGeometry across X = 0 while preserving outward-facing triangle winding
function mirrorGeoX(src: T.BufferGeometry): T.BufferGeometry {
  const g = src.clone()
  const pos = g.getAttribute('position') as T.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i))
  }
  pos.needsUpdate = true
  const idx = g.getIndex()
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1)
      const c = idx.getX(i + 2)
      idx.setX(i + 1, c)
      idx.setX(i + 2, b)
    }
    idx.needsUpdate = true
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      for (const attrName of ['position', 'uv'] as const) {
        const attr = g.getAttribute(attrName) as T.BufferAttribute | undefined
        if (!attr) continue
        if (attr.itemSize === 3) {
          const x1 = attr.getX(i + 1), y1 = attr.getY(i + 1), z1 = attr.getZ(i + 1)
          attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2))
          attr.setXYZ(i + 2, x1, y1, z1)
        } else if (attr.itemSize === 2) {
          const u1 = attr.getX(i + 1), v1 = attr.getY(i + 1)
          attr.setXY(i + 1, attr.getX(i + 2), attr.getY(i + 2))
          attr.setXY(i + 2, u1, v1)
        }
        attr.needsUpdate = true
      }
    }
  }
  g.computeVertexNormals()
  return g
}

// Catmull-Rom scalar interpolation for silky-smooth longitudinal loft stations
function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

function sampleStations(stations: number[][], subSteps = 3): number[][] {
  if (stations.length < 2 || subSteps <= 1) return stations
  const out: number[][] = []
  const n = stations.length
  const dims = stations[0].length
  for (let i = 0; i < n - 1; i++) {
    const s0 = stations[Math.max(0, i - 1)]
    const s1 = stations[i]
    const s2 = stations[i + 1]
    const s3 = stations[Math.min(n - 1, i + 2)]
    const steps = i === n - 2 ? subSteps : subSteps
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const row: number[] = []
      for (let d = 0; d < dims; d++) row.push(catmull(s0[d], s1[d], s2[d], s3[d], t))
      out.push(row)
    }
  }
  out.push(stations[n - 1].slice())
  return out
}

// Loft a closed cross-section (CCW in XY when viewed from +Z) along increasing Z with clean UVs & end caps
function loftClosedRings(
  rings: { z: number; pts: [number, number][] }[],
  capFront = true,
  capRear = true,
): T.BufferGeometry {
  const ringLen = rings[0].pts.length
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const zMin = rings[0].z
  const zSpan = Math.max(0.001, rings[rings.length - 1].z - zMin)

  for (let i = 0; i < rings.length; i++) {
    const { z, pts } = rings[i]
    const vCoord = (z - zMin) / zSpan
    for (let k = 0; k < ringLen; k++) {
      const [x, y] = pts[k]
      positions.push(x, y, z)
      uvs.push(k / ringLen, vCoord)
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < ringLen; k++) {
      const kNext = (k + 1) % ringLen
      const a = i * ringLen + k
      const b = i * ringLen + kNext
      const c = (i + 1) * ringLen + k
      const d = (i + 1) * ringLen + kNext
      indices.push(a, b, d, a, d, c)
    }
  }

  if (capFront) {
    let cx = 0, cy = 0
    for (const [x, y] of rings[0].pts) { cx += x; cy += y }
    cx /= ringLen; cy /= ringLen
    const cIdx = positions.length / 3
    positions.push(cx, cy, rings[0].z)
    uvs.push(0.5, 0)
    for (let k = 0; k < ringLen; k++) {
      const a = k
      const b = (k + 1) % ringLen
      indices.push(cIdx, b, a)
    }
  }

  if (capRear) {
    const last = rings.length - 1
    let cx = 0, cy = 0
    for (const [x, y] of rings[last].pts) { cx += x; cy += y }
    cx /= ringLen; cy /= ringLen
    const cIdx = positions.length / 3
    positions.push(cx, cy, rings[last].z)
    uvs.push(0.5, 1)
    const base = last * ringLen
    for (let k = 0; k < ringLen; k++) {
      const a = base + k
      const b = base + ((k + 1) % ringLen)
      indices.push(cIdx, a, b)
    }
  }

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Smooth symmetric rounded-trapezoid cross-section (CCW in XY from +Z)
function makeChassisRing(
  halfW: number,
  yBot: number,
  yTop: number,
  topWFrac = 0.72,
  botWFrac = 0.68,
  crownBulge = 0.02,
): [number, number][] {
  const h = yTop - yBot
  const yMid = yBot + h * 0.48
  const yShoulder = yBot + h * 0.82
  const yChine = yBot + h * 0.18
  const topW = halfW * topWFrac
  const botW = halfW * botWFrac
  return [
    [0, yBot],
    [botW * 0.65, yBot + h * 0.02],
    [botW, yChine],
    [halfW, yMid],
    [halfW * 0.96, yShoulder],
    [topW, yTop - crownBulge * 0.2],
    [topW * 0.45, yTop + crownBulge * 0.65],
    [0, yTop + crownBulge],
    [-topW * 0.45, yTop + crownBulge * 0.65],
    [-topW, yTop - crownBulge * 0.2],
    [-halfW * 0.96, yShoulder],
    [-halfW, yMid],
    [-botW, yChine],
    [-botW * 0.65, yBot + h * 0.02],
  ]
}

// Asymmetric sculpted sidepod cross-section (right side X > 0, CCW in XY from +Z)
// Captures the FW48's high shoulder lip, voluptuous mid-flank bulge, and deep concave undercut!
function makeSidepodRing(
  xIn: number,
  xOut: number,
  yBot: number,
  yTop: number,
  undercut: number, // 0..1 depth of lower inward scoop
  topSlope: number, // outer shoulder drop relative to inner top
): [number, number][] {
  const w = xOut - xIn
  const h = yTop - yBot
  const xLow = xIn + w * (1 - undercut * 0.62)
  const xUnderMid = xIn + w * (1 - undercut * 0.34)
  return [
    [xIn, yBot],
    [xLow * 0.55 + xIn * 0.45, yBot],
    [xLow, yBot + h * 0.06],
    [xUnderMid, yBot + h * 0.28],
    [xOut * 0.98 + xIn * 0.02, yBot + h * 0.54],
    [xOut, yBot + h * 0.74],
    [xOut - w * 0.09, yTop - topSlope * 0.85],
    [xIn + w * 0.62, yTop - topSlope * 0.32],
    [xIn + w * 0.28, yTop],
    [xIn, yTop - h * 0.03],
    [xIn, yBot + h * 0.5],
  ]
}

// Aerofoil wing element lofted along span X from x0 to x1 (right side; mirror for left)
function makeWingFoil(
  x0: number,
  x1: number,
  spans: number,
  sampleFn: (t: number) => { y: number; z: number; chord: number; thick: number; pitch: number; camber: number },
): T.BufferGeometry {
  const ringPts = 14
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= spans; i++) {
    const t = i / spans
    const x = x0 + (x1 - x0) * t
    const { y, z, chord, thick, pitch, camber } = sampleFn(t)
    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    for (let k = 0; k < ringPts; k++) {
      // Traverse around airfoil in YZ so outward normal points cleanly out
      const a = (k / ringPts) * Math.PI * 2
      const u = Math.cos(a) * 0.5 // -0.5 (leading -Z) .. +0.5 (trailing +Z)
      const s = Math.sin(a)
      const taper = 1 - 0.38 * Math.max(0, u * 2) // sharper trailing edge
      const ly = s * thick * 0.5 * taper + (1 - 4 * u * u) * camber
      const lz = u * chord
      const rz = lz * cp - ly * sp
      const ry = lz * sp + ly * cp
      positions.push(x, y + ry, z + rz)
      uvs.push(t, k / ringPts)
    }
  }

  // With x increasing (i) and angle going around (z, y) = (cos a, sin a):
  // T_i = (+1, 0, 0), T_k = (0, cos a, -sin a) => T_i x T_k = (0, sin a, cos a) = OUTWARD!
  for (let i = 0; i < spans; i++) {
    for (let k = 0; k < ringPts; k++) {
      const kn = (k + 1) % ringPts
      const a = i * ringPts + k
      const b = i * ringPts + kn
      const c = (i + 1) * ringPts + k
      const d = (i + 1) * ringPts + kn
      indices.push(a, c, d, a, d, b)
    }
  }

  // Cap tip (x = x1) and root (x = x0)
  for (const [endIdx, flip] of [[0, true], [spans, false]] as const) {
    const base = endIdx * ringPts
    let cx = 0, cy = 0, cz = 0
    for (let k = 0; k < ringPts; k++) {
      cx += positions[(base + k) * 3]
      cy += positions[(base + k) * 3 + 1]
      cz += positions[(base + k) * 3 + 2]
    }
    const cIdx = positions.length / 3
    positions.push(cx / ringPts, cy / ringPts, cz / ringPts)
    uvs.push(endIdx === 0 ? 0 : 1, 0.5)
    for (let k = 0; k < ringPts; k++) {
      const a = base + k
      const b = base + ((k + 1) % ringPts)
      if (flip) indices.push(cIdx, b, a)
      else indices.push(cIdx, a, b)
    }
  }

  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Sleek oval-section carbon suspension strut between points A and B
function makeAeroLink(a: Vec3, b: Vec3, rVert: number, rHoriz = rVert * 1.9): T.BufferGeometry {
  const p = new T.Vector3(...a)
  const q = new T.Vector3(...b)
  const dir = q.clone().sub(p)
  const len = dir.length()
  const mid = p.clone().lerp(q, 0.5)
  const g = new T.CylinderGeometry(rVert, rVert, len, 10)
  g.scale(1, 1, rHoriz / rVert)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
  g.translate(mid.x, mid.y, mid.z)
  return g
}

function prepGeo(g: T.BufferGeometry): T.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone()
  if (!out.getAttribute('uv')) {
    const count = out.getAttribute('position').count
    out.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(count * 2), 2))
  }
  if (!out.getAttribute('normal')) out.computeVertexNormals()
  return out
}

function mergeList(list: T.BufferGeometry[]): T.BufferGeometry {
  return mergeGeometries(list.map(prepGeo), false)
}

// Build a single 2026 FW48 wheel with rounded slick tyre, stepped outer barrel,
// deep concave 14-spoke dish, inner brake drum, and conical center-lock wheel nut (Image 6)
function buildFW48Wheel(
  front: boolean,
  side: -1 | 1,
  mats: {
    rubber: T.MeshStandardMaterial
    rim: T.MeshStandardMaterial
    nut: T.MeshStandardMaterial
    carbon: T.MeshStandardMaterial
    brake: T.MeshStandardMaterial
  },
) {
  const w = front ? 0.155 : 0.188
  const rOut = 0.360
  const rRim = 0.228
  const wheel = new T.Group()

  // 1. Rounded F1 slick tyre profile (smooth shoulders matching Image 6)
  const tyreProfile: [number, number][] = [
    [rRim - 0.008, -w + 0.006],
    [rRim + 0.032, -w + 0.002],
    [rRim + 0.082, -w],
    [rOut - 0.026, -w + 0.012],
    [rOut - 0.006, -w + 0.034],
    [rOut, -w + 0.056],
    [rOut, w - 0.056],
    [rOut - 0.006, w - 0.034],
    [rOut - 0.026, w - 0.012],
    [rRim + 0.082, w],
    [rRim + 0.032, w - 0.002],
    [rRim - 0.008, w - 0.006],
    [rRim - 0.012, -w + 0.006],
  ]
  const tyreGeo = new T.LatheGeometry(
    tyreProfile.map(([r, y]) => new T.Vector2(r, y)),
    40,
  )
  tyreGeo.rotateZ(-Math.PI / 2)
  const tyreMesh = new T.Mesh(tyreGeo, mats.rubber)
  tyreMesh.name = 'FW48_TYRE'
  wheel.add(tyreMesh)

  // 2. Stepped outer rim lip & deep concave dish barrel (Image 6)
  const outerX = side * (w - 0.008)
  const dir = side
  const rimProfile: [number, number][] = [
    [rRim - 0.006, -w + 0.014],
    [rRim + 0.004, w - 0.005],
    [rRim - 0.014, w - 0.002],
    [rRim - 0.022, w - 0.018],
    [rRim - 0.034, w - 0.022],
    [rRim - 0.046, w - 0.052],
    [0.105, w - 0.118],
    [0.068, w - 0.122],
    [0.068, -w + 0.035],
    [rRim - 0.016, -w + 0.035],
  ]
  const rawRimGeo = new T.LatheGeometry(
    rimProfile.map(([r, y]) => new T.Vector2(r, y)),
    36,
  ).rotateZ(-Math.PI / 2)
  const rimMesh = new T.Mesh(dir < 0 ? mirrorGeoX(rawRimGeo) : rawRimGeo, mats.rim)
  rimMesh.name = 'FW48_RIM'
  wheel.add(rimMesh)

  // 3. 14 Sculpted concave multi-spokes recessed inside the dish (Image 6!)
  const spokeGeos: T.BufferGeometry[] = []
  const spokeCount = 14
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2
    const c = Math.cos(ang), s = Math.sin(ang)
    const pInner: Vec3 = [dir * (w - 0.112), c * 0.072, s * 0.072]
    const pMid: Vec3 = [dir * (w - 0.070), c * 0.145, s * 0.145]
    const pOuter: Vec3 = [dir * (w - 0.024), c * (rRim - 0.022), s * (rRim - 0.022)]
    spokeGeos.push(makeAeroLink(pInner, pMid, 0.010, 0.014))
    spokeGeos.push(makeAeroLink(pMid, pOuter, 0.009, 0.013))
  }
  // Subtle stepped outer flange ring
  const lipRing = new T.TorusGeometry(rRim - 0.014, 0.010, 10, 36)
  lipRing.rotateY(Math.PI / 2)
  lipRing.translate(outerX, 0, 0)
  spokeGeos.push(lipRing)

  const spokesMesh = new T.Mesh(mergeList(spokeGeos), mats.rim)
  spokesMesh.name = 'FW48_SPOKES'
  wheel.add(spokesMesh)

  // 4. Stepped conical center-lock wheel nut (exact match to Image 6!)
  const nutProfile: [number, number][] = [
    [0.068, w - 0.125],
    [0.064, w - 0.098],
    [0.048, w - 0.088],
    [0.044, w - 0.062],
    [0.024, w - 0.034],
    [0.006, w - 0.022],
    [0.001, w - 0.020],
  ]
  const rawNut = new T.LatheGeometry(
    nutProfile.map(([r, y]) => new T.Vector2(r, y)),
    20,
  ).rotateZ(-Math.PI / 2)
  const nutMesh = new T.Mesh(dir < 0 ? mirrorGeoX(rawNut) : rawNut, mats.nut)
  nutMesh.name = 'FW48_NUT'
  wheel.add(nutMesh)

  // 5. Recessed inner carbon brake drum & rotor disc inside the rim barrel
  const brakeDrum = new T.CylinderGeometry(0.165, 0.165, 0.068, 24)
  brakeDrum.rotateZ(Math.PI / 2)
  brakeDrum.translate(-dir * 0.032, 0, 0)
  wheel.add(new T.Mesh(brakeDrum, mats.brake))

  const innerFlange = new T.CylinderGeometry(0.195, 0.185, 0.024, 24)
  innerFlange.rotateZ(Math.PI / 2)
  innerFlange.translate(-dir * (w - 0.032), 0, 0)
  wheel.add(new T.Mesh(innerFlange, mats.carbon))

  return wheel
}

export async function buildFW48(env: T.Texture): Promise<LoadedF1> {
  const group = new T.Group()
  group.name = 'Williams FW48'

  const carbonTex = makeCarbonTexture()

  // Clean unpainted studio/prototype finish so every 3D curve & undercut is crisp
  // Ready for Williams FW48 livery paint & sponsor decals in the next pass!
  const paint = new T.MeshStandardMaterial({
    name: 'FW48_PAINT',
    color: 0xdce3ed,
    metalness: 0.24,
    roughness: 0.28,
    envMap: env,
    envMapIntensity: 1.15,
  })
  const carbon = new T.MeshStandardMaterial({
    name: 'FW48_CARBON',
    color: 0x202530,
    map: carbonTex,
    metalness: 0.34,
    roughness: 0.44,
    envMap: env,
    envMapIntensity: 0.9,
  })
  const darkRecess = new T.MeshStandardMaterial({
    name: 'FW48_DARK',
    color: 0x07090d,
    metalness: 0.12,
    roughness: 0.72,
    envMap: env,
    envMapIntensity: 0.35,
  })
  const rimMat = new T.MeshStandardMaterial({
    name: 'Forged',
    color: 0x4b5567,
    metalness: 0.80,
    roughness: 0.24,
    envMap: env,
    envMapIntensity: 1.25,
  })
  const titaniumMat = new T.MeshStandardMaterial({
    name: 'FW48_TITANIUM',
    color: 0x9aa4b4,
    metalness: 0.88,
    roughness: 0.22,
    envMap: env,
    envMapIntensity: 1.35,
  })
  const rubberMat = new T.MeshStandardMaterial({
    name: 'FW48_RUBBER',
    color: 0x0d0e12,
    metalness: 0.02,
    roughness: 0.88,
    envMap: env,
    envMapIntensity: 0.24,
  })
  const mirrorGlass = new T.MeshStandardMaterial({
    name: 'FW48_MIRROR_GLASS',
    color: 0x9ec5e6,
    metalness: 0.95,
    roughness: 0.06,
    envMap: env,
    envMapIntensity: 1.6,
  })
  const brakeMat = new T.MeshStandardMaterial({
    name: 'FW48_BRAKE',
    color: 0x2b2d34,
    metalness: 0.55,
    roughness: 0.48,
    envMap: env,
    envMapIntensity: 0.7,
  })
  const rainLightMat = new T.MeshStandardMaterial({
    name: 'FW48_REAR_LIGHT',
    color: 0x800818,
    emissive: new T.Color(0xff144a),
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.1,
  })
  const red = new T.MeshBasicMaterial({ color: 0xff144a })

  const carbonParts: T.BufferGeometry[] = []
  const darkParts: T.BufferGeometry[] = []
  const metalParts: T.BufferGeometry[] = []
  const mirrorParts: T.BufferGeometry[] = []

  // =========================================================================
  // 1. SLENDER DROOPING NOSE CONE & MONOCOQUE BULKHEAD (Images 1, 3, 5)
  // =========================================================================
  const noseStations = sampleStations(
    [
      // [z, halfW, yBot, yTop, topWFrac, botWFrac, crown]
      [-2.70, 0.062, 0.155, 0.200, 0.72, 0.65, 0.012],
      [-2.52, 0.095, 0.160, 0.242, 0.75, 0.68, 0.016],
      [-2.20, 0.132, 0.188, 0.318, 0.76, 0.70, 0.020],
      [-1.84, 0.172, 0.215, 0.415, 0.78, 0.72, 0.024],
      [-1.46, 0.215, 0.232, 0.505, 0.80, 0.74, 0.024],
      [-1.08, 0.262, 0.220, 0.578, 0.80, 0.76, 0.022],
      [-0.72, 0.312, 0.175, 0.625, 0.78, 0.78, 0.018],
      [-0.50, 0.345, 0.145, 0.640, 0.76, 0.80, 0.012],
    ],
    3,
  )
  const noseGeo = loftClosedRings(
    noseStations.map(([z, hw, yb, yt, tf, bf, cr]) => ({
      z,
      pts: makeChassisRing(hw, yb, yt, tf, bf, cr),
    })),
    true,
    true,
  )
  const noseMesh = new T.Mesh(noseGeo, paint)
  noseMesh.name = 'FW48_NOSE'
  group.add(noseMesh)

  // Sculpted cockpit coaming side walls (left & right) framing a genuine hollow cockpit opening
  const coamStations = sampleStations(
    [
      // [z, xIn, xOut, yBot, yTop]
      [-0.52, 0.215, 0.345, 0.145, 0.642],
      [-0.28, 0.245, 0.365, 0.138, 0.652],
      [0.02, 0.240, 0.372, 0.138, 0.665],
      [0.24, 0.205, 0.365, 0.142, 0.690],
      [0.36, 0.145, 0.350, 0.145, 0.710],
    ],
    3,
  )
  const coamRightGeo = loftClosedRings(
    coamStations.map(([z, xi, xo, yb, yt]) => ({
      z,
      pts: [
        [xi, yb],
        [xo * 0.92, yb],
        [xo, yb + (yt - yb) * 0.22],
        [xo, yt - 0.06],
        [xo - 0.035, yt],
        [xi + 0.025, yt],
        [xi, yt - 0.03],
        [xi, yb + 0.12],
      ],
    })),
    true,
    true,
  )
  const coamLeftGeo = mirrorGeoX(coamRightGeo)
  const cockpitWallsMesh = new T.Mesh(mergeList([coamRightGeo, coamLeftGeo]), paint)
  cockpitWallsMesh.name = 'FW48_COCKPIT_RIM'
  group.add(cockpitWallsMesh)

  // Empty cockpit interior tub, carbon bucket seat & lateral headrest collar (NO driver/helmet!)
  const tubFloor = new T.BoxGeometry(0.49, 0.09, 0.92)
  tubFloor.translate(0, 0.18, -0.06)
  darkParts.push(tubFloor)

  const dashBulkhead = new T.BoxGeometry(0.46, 0.34, 0.08)
  dashBulkhead.rotateX(-0.22)
  dashBulkhead.translate(0, 0.44, -0.49)
  darkParts.push(dashBulkhead)

  // Sculpted carbon bucket seat reclined inside the cockpit
  const seatBack = new T.BoxGeometry(0.36, 0.38, 0.05)
  seatBack.rotateX(0.56)
  seatBack.translate(0, 0.40, 0.18)
  carbonParts.push(seatBack)

  const seatCushion = new T.BoxGeometry(0.36, 0.055, 0.42)
  seatCushion.rotateX(-0.14)
  seatCushion.translate(0, 0.24, -0.08)
  carbonParts.push(seatCushion)

  // Ergonomic wrap-around FIA headrest pad (tucked neatly inside cockpit rim)
  const headrestBack = new T.BoxGeometry(0.26, 0.10, 0.07)
  headrestBack.translate(0, 0.59, 0.245)
  carbonParts.push(headrestBack)
  for (const s of [-1, 1] as const) {
    const pad = new T.BoxGeometry(0.045, 0.085, 0.24)
    pad.translate(s * 0.195, 0.585, 0.12)
    carbonParts.push(pad)
  }

  // Animated F1 Steering Wheel (`F1_REAL_SW`) — stays responsive even without a driver
  const swPivot = new T.Group()
  swPivot.name = 'F1_REAL_SW'
  swPivot.position.set(0, 0.565, -0.415)
  swPivot.rotation.x = -0.26
  const swBody = new T.BoxGeometry(0.255, 0.115, 0.026)
  const swScreen = new T.BoxGeometry(0.096, 0.054, 0.030)
  swScreen.translate(0, 0.015, 0.002)
  const swGrips: T.BufferGeometry[] = [swBody]
  for (const s of [-1, 1] as const) {
    const grip = new T.CapsuleGeometry(0.016, 0.085, 4, 8)
    grip.translate(s * 0.118, -0.005, 0.008)
    swGrips.push(grip)
  }
  swPivot.add(new T.Mesh(mergeList(swGrips), carbon))
  swPivot.add(new T.Mesh(swScreen, darkRecess))
  // Steering column shaft
  carbonParts.push(makeAeroLink([0, 0.565, -0.425], [0, 0.525, -0.58], 0.016, 0.016))
  group.add(swPivot)

  // Nose accessories: twin wing pylons, side camera pods, L-shaped pitot tube & tall radio aerial
  for (const s of [-1, 1] as const) {
    const pylon = new T.BoxGeometry(0.020, 0.115, 0.24)
    pylon.rotateX(-0.08)
    pylon.translate(s * 0.072, 0.135, -2.52)
    carbonParts.push(pylon)

    // Nose-flank FOM horizontal camera pod (Images 1, 3, 5)
    const camStalk = new T.BoxGeometry(0.095, 0.016, 0.042)
    camStalk.translate(s * 0.205, 0.415, -1.68)
    const camPod = new T.CapsuleGeometry(0.016, 0.072, 4, 10)
    camPod.rotateX(Math.PI / 2)
    camPod.translate(s * 0.248, 0.415, -1.68)
    carbonParts.push(camStalk, camPod)
  }
  // Forward L-shaped pitot tube (Images 1, 2, 3, 5)
  metalParts.push(makeAeroLink([0, 0.520, -1.42], [0, 0.648, -1.42], 0.0045, 0.0045))
  metalParts.push(makeAeroLink([0, 0.648, -1.42], [0, 0.648, -1.49], 0.004, 0.004))
  // Tall radio antenna mast behind pitot
  metalParts.push(makeAeroLink([0, 0.578, -1.10], [0, 0.775, -1.09], 0.0038, 0.0038))

  // =========================================================================
  // 2. ENGINE COVER, ROLL HOOP AIRBOX, SHOULDER CANNONS, SHARK FIN & T-CAM
  // =========================================================================
  // Central engine cover spine behind cockpit
  const spineStations = sampleStations(
    [
      // [z, halfW, yBot, yTop, topWFrac, botWFrac, crown]
      [0.24, 0.295, 0.145, 0.680, 0.75, 0.85, 0.022],
      [0.44, 0.255, 0.150, 0.945, 0.58, 0.85, 0.024],
      [0.72, 0.235, 0.160, 0.935, 0.52, 0.82, 0.022],
      [1.06, 0.210, 0.180, 0.845, 0.46, 0.78, 0.018],
      [1.42, 0.175, 0.220, 0.710, 0.48, 0.74, 0.014],
      [1.76, 0.135, 0.285, 0.595, 0.55, 0.72, 0.012],
      [2.04, 0.095, 0.355, 0.530, 0.64, 0.76, 0.008],
    ],
    3,
  )
  const spineGeo = loftClosedRings(
    spineStations.map(([z, hw, yb, yt, tf, bf, cr]) => ({
      z,
      pts: makeChassisRing(hw, yb, yt, tf, bf, cr),
    })),
    true,
    true,
  )
  const spineMesh = new T.Mesh(spineGeo, paint)
  spineMesh.name = 'FW48_ENGINE_COVER'
  group.add(spineMesh)

  // Signature squared/D-shaped Roll Hoop Airbox Hood (Images 1, 3, 5)
  const airboxStations = sampleStations(
    [
      [0.25, 0.148, 0.695, 0.945, 0.74, 0.86, 0.024],
      [0.34, 0.168, 0.685, 0.962, 0.72, 0.88, 0.026],
      [0.52, 0.182, 0.665, 0.958, 0.66, 0.88, 0.024],
      [0.78, 0.165, 0.640, 0.925, 0.58, 0.85, 0.020],
    ],
    2,
  )
  const airboxGeo = loftClosedRings(
    airboxStations.map(([z, hw, yb, yt, tf, bf, cr]) => ({
      z,
      pts: makeChassisRing(hw, yb, yt, tf, bf, cr),
    })),
    true,
    true,
  )
  const airboxMesh = new T.Mesh(airboxGeo, paint)
  airboxMesh.name = 'FW48_AIRBOX'
  group.add(airboxMesh)

  // Recessed dark airbox mouth + twin internal vertical carbon splitter blades (Images 1, 3, 5)
  const airboxMouth = new T.BoxGeometry(0.225, 0.185, 0.065)
  airboxMouth.translate(0, 0.822, 0.252)
  darkParts.push(airboxMouth)
  for (const s of [-1, 1] as const) {
    const splitter = new T.BoxGeometry(0.014, 0.180, 0.075)
    splitter.rotateZ(s * 0.10)
    splitter.translate(s * 0.056, 0.822, 0.248)
    carbonParts.push(splitter)
  }

  // Overhead T-Cam on aerodynamic stalk (Images 1, 2, 3, 5)
  carbonParts.push(makeAeroLink([0, 0.955, 0.35], [0, 1.045, 0.35], 0.016, 0.036))
  const tCamBar = new T.BoxGeometry(0.285, 0.026, 0.064)
  tCamBar.translate(0, 1.050, 0.35)
  carbonParts.push(tCamBar)
  for (const s of [-1, 1] as const) {
    const camTip = new T.BoxGeometry(0.052, 0.034, 0.088)
    camTip.translate(s * 0.132, 1.050, 0.345)
    carbonParts.push(camTip)
  }

  // Tall sculpted Dorsal Shark Fin (Images 2, 4)
  const finShape = new T.Shape()
  finShape.moveTo(0.68, 0.915)
  finShape.lineTo(1.78, 0.805)
  finShape.lineTo(1.82, 0.625)
  finShape.lineTo(1.52, 0.640)
  finShape.lineTo(0.68, 0.815)
  finShape.closePath()
  const finGeo = new T.ExtrudeGeometry(finShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  })
  finGeo.translate(0, 0, -0.008)
  finGeo.rotateY(-Math.PI / 2)
  const finMesh = new T.Mesh(finGeo, paint)
  finMesh.name = 'FW48_SHARK_FIN'
  group.add(finMesh)

  // High Engine-Cover Shoulder Cannons / Cooling Shelves (Images 1, 2, 4)
  const cannonStations = sampleStations(
    [
      // [z, xIn, xOut, yBot, yTop, undercut, topSlope]
      [0.24, 0.16, 0.36, 0.56, 0.695, 0.10, 0.035],
      [0.54, 0.15, 0.43, 0.56, 0.720, 0.15, 0.040],
      [0.92, 0.14, 0.44, 0.55, 0.715, 0.20, 0.042],
      [1.30, 0.13, 0.41, 0.54, 0.695, 0.24, 0.038],
      [1.62, 0.12, 0.35, 0.53, 0.665, 0.25, 0.032],
    ],
    3,
  )
  const cannonRightGeo = loftClosedRings(
    cannonStations.map(([z, xi, xo, yb, yt, uc, ts]) => ({
      z,
      pts: makeSidepodRing(xi, xo, yb, yt, uc, ts),
    })),
    true,
    true,
  )
  const cannonLeftGeo = mirrorGeoX(cannonRightGeo)
  const cannonsMesh = new T.Mesh(mergeList([cannonRightGeo, cannonLeftGeo]), paint)
  cannonsMesh.name = 'FW48_CANNONS'
  group.add(cannonsMesh)

  // Recessed rear hot-air cooling outlets at the tail of each shoulder cannon (Image 2, 4)
  for (const s of [-1, 1] as const) {
    const vent = new T.BoxGeometry(0.185, 0.105, 0.05)
    vent.translate(s * 0.235, 0.595, 1.625)
    darkParts.push(vent)
  }

  // =========================================================================
  // 3. VOLUPTUOUS SCULPTED SIDEPODS WITH OVERBITE INLET & DEEP UNDERCUT
  // =========================================================================
  const podStations = sampleStations(
    [
      // [z, xIn, xOut, yBot, yTop, undercut, topSlope]
      [-0.50, 0.16, 0.72, 0.43, 0.592, 0.12, 0.015], // sleek overbite upper lip
      [-0.38, 0.15, 0.77, 0.30, 0.618, 0.68, 0.024], // sharp deep undercut behind inlet
      [-0.14, 0.14, 0.82, 0.105, 0.630, 0.58, 0.036], // wide sculpted shoulder merging flush to floor
      [0.20, 0.13, 0.83, 0.100, 0.618, 0.44, 0.054],  // full sculpted waist
      [0.56, 0.12, 0.78, 0.100, 0.570, 0.36, 0.072],  // smooth downwash ramp
      [0.92, 0.11, 0.62, 0.100, 0.485, 0.30, 0.068],  // tight Coca-Cola bottle tuck
      [1.26, 0.10, 0.41, 0.105, 0.405, 0.22, 0.048],  // slim rear waist exposing carbon floor
      [1.56, 0.09, 0.24, 0.145, 0.355, 0.12, 0.028],  // seamless merge into rear gearbox body
      [1.78, 0.08, 0.15, 0.245, 0.375, 0.05, 0.014],  // clean transition into crash structure
    ],
    3,
  )
  const podRightGeo = loftClosedRings(
    podStations.map(([z, xi, xo, yb, yt, uc, ts]) => ({
      z,
      pts: makeSidepodRing(xi, xo, yb, yt, uc, ts),
    })),
    true,
    true,
  )
  const podLeftGeo = mirrorGeoX(podRightGeo)
  const sidepodsMesh = new T.Mesh(mergeList([podRightGeo, podLeftGeo]), paint)
  sidepodsMesh.name = 'FW48_SIDEPODS'
  group.add(sidepodsMesh)

  // Smooth rounded-oval recessed radiator intakes under the overbite lip (Images 1, 5)
  const inletShape = new T.Shape()
  const iw = 0.195, ih = 0.052, ir = 0.034
  inletShape.moveTo(-iw + ir, -ih)
  inletShape.lineTo(iw - ir, -ih)
  inletShape.quadraticCurveTo(iw, -ih, iw, -ih + ir)
  inletShape.lineTo(iw, ih - ir)
  inletShape.quadraticCurveTo(iw, ih, iw - ir, ih)
  inletShape.lineTo(-iw + ir, ih)
  inletShape.quadraticCurveTo(-iw, ih, -iw, ih - ir)
  inletShape.lineTo(-iw, -ih + ir)
  inletShape.quadraticCurveTo(-iw, -ih, -iw + ir, -ih)
  inletShape.closePath()
  const inletExtrude = new T.ExtrudeGeometry(inletShape, { depth: 0.09, bevelEnabled: false })
  for (const s of [-1, 1] as const) {
    const mouth = inletExtrude.clone()
    mouth.translate(s * 0.515, 0.502, -0.505)
    darkParts.push(mouth)

    // Thin curved lower intake splitter shelf
    const lowerLip = new T.BoxGeometry(0.38, 0.014, 0.095)
    lowerLip.translate(s * 0.515, 0.442, -0.478)
    carbonParts.push(lowerLip)
  }

  // =========================================================================
  // 4. 2026 FLOOR, UNDERFLOOR VENTURI FENCES & VERTICAL IN-WASH BARGEBOARDS
  // =========================================================================
  // Main sculpted carbon floor tray
  const floorShape = new T.Shape()
  floorShape.moveTo(0, -0.96)
  floorShape.lineTo(0.42, -0.92)
  floorShape.lineTo(0.84, -0.58)
  floorShape.lineTo(0.86, 0.92)
  floorShape.lineTo(0.78, 1.18)
  floorShape.lineTo(0.56, 1.32)
  floorShape.lineTo(0.54, 1.72)
  floorShape.lineTo(0.52, 2.24)
  floorShape.lineTo(0, 2.24)
  floorShape.closePath()
  const floorRight = new T.ExtrudeGeometry(floorShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 2,
  })
  floorRight.rotateX(Math.PI / 2)
  floorRight.translate(0, 0.098, 0)
  carbonParts.push(floorRight, mirrorGeoX(floorRight))

  // Prominent 2026 Vertical In-Wash Bargeboards + Footplate + Slotted Aero Strakes (Images 1-4)
  const bbShape = new T.Shape()
  bbShape.moveTo(-0.92, 0.088)
  bbShape.lineTo(-0.88, 0.395)
  bbShape.quadraticCurveTo(-0.68, 0.435, -0.44, 0.410)
  bbShape.lineTo(-0.40, 0.105)
  bbShape.closePath()
  const bbRight = new T.ExtrudeGeometry(bbShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  })
  bbRight.rotateY(-Math.PI / 2)
  bbRight.rotateZ(-0.06)
  bbRight.translate(0.775, 0, 0)
  carbonParts.push(bbRight, mirrorGeoX(bbRight))

  for (const s of [-1, 1] as const) {
    // Stepped bargeboard lower footplate extending slightly outward
    const bbFoot = new T.BoxGeometry(0.145, 0.018, 0.62)
    bbFoot.rotateY(s * 0.06)
    bbFoot.translate(s * 0.81, 0.092, -0.68)
    carbonParts.push(bbFoot)

    // 3 layered horizontal slotted aero strakes on outer bargeboard face (Images 1, 2, 3)
    for (let j = 0; j < 3; j++) {
      const strake = new T.BoxGeometry(0.075 - j * 0.012, 0.012, 0.46 - j * 0.05)
      strake.rotateX(-0.08)
      strake.translate(s * (0.818 - j * 0.008), 0.145 + j * 0.048, -0.64 + j * 0.03)
      carbonParts.push(strake)
    }

    // Floor edge scroll wing along outer sidepod floor edge
    const edgeWing = new T.BoxGeometry(0.055, 0.018, 1.48)
    edgeWing.rotateZ(s * 0.22)
    edgeWing.translate(s * 0.865, 0.110, 0.24)
    carbonParts.push(edgeWing)

    // 4 Underfloor Venturi splitter fences visible from the front low view (Image 5!)
    for (let f = 0; f < 4; f++) {
      const fx = s * (0.27 + f * 0.105)
      const fence = new T.BoxGeometry(0.014, 0.125 + f * 0.012, 0.36)
      fence.rotateY(s * 0.14)
      fence.translate(fx, 0.142, -0.78 + f * 0.04)
      carbonParts.push(fence)
    }
  }

  // =========================================================================
  // 5. 2026 ACTIVE-AERO FRONT WING ASSEMBLY (Images 1, 3, 5)
  // =========================================================================
  const frontWingParts: T.BufferGeometry[] = []

  // Mainplane: V-dip under nose -> high mid-span arch -> curved outer footplate channel (Image 5!)
  const fwMainR = makeWingFoil(0.0, 0.945, 22, (t) => {
    // Arched profile peaking near t = 0.65, dipping back down at outer footplate (t > 0.82)
    let y: number
    if (t < 0.78) {
      const u = t / 0.78
      y = 0.088 + 0.072 * Math.sin(u * Math.PI * 0.62)
    } else {
      const u = (t - 0.78) / 0.22
      y = 0.154 - 0.052 * Math.sin(u * Math.PI * 0.65)
    }
    const z = -2.62 + 0.24 * t * t
    const chord = 0.23 - 0.04 * t
    return { y, z, chord, thick: 0.024, pitch: -0.09, camber: 0.016 }
  })
  frontWingParts.push(fwMainR, mirrorGeoX(fwMainR))

  // 2nd slotted active-aero flap (x = 0.10 .. 0.76)
  const fwFlap2R = makeWingFoil(0.095, 0.76, 16, (t) => {
    const y = 0.145 + 0.068 * Math.sin(t * Math.PI * 0.72)
    const z = -2.47 + 0.20 * t * t
    const chord = 0.185 - 0.035 * t
    return { y, z, chord, thick: 0.019, pitch: -0.22, camber: 0.014 }
  })
  frontWingParts.push(fwFlap2R, mirrorGeoX(fwFlap2R))

  // 3rd upper active-aero flap (x = 0.12 .. 0.75)
  const fwFlap3R = makeWingFoil(0.115, 0.75, 16, (t) => {
    const y = 0.202 + 0.062 * Math.sin(t * Math.PI * 0.74)
    const z = -2.34 + 0.18 * t * t
    const chord = 0.155 - 0.03 * t
    return { y, z, chord, thick: 0.016, pitch: -0.34, camber: 0.012 }
  })
  frontWingParts.push(fwFlap3R, mirrorGeoX(fwFlap3R))

  // Sculpted inward-curving Front Wing Endplates + Outboard Horizontal Diveplanes (Images 1, 3, 5)
  const fepShape = new T.Shape()
  fepShape.moveTo(-2.58, 0.11)
  fepShape.quadraticCurveTo(-2.46, 0.29, -2.30, 0.365)
  fepShape.lineTo(-2.14, 0.350)
  fepShape.quadraticCurveTo(-2.12, 0.20, -2.18, 0.115)
  fepShape.closePath()
  const fepRight = new T.ExtrudeGeometry(fepShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  })
  fepRight.rotateY(-Math.PI / 2)
  fepRight.rotateZ(0.10)
  fepRight.translate(0.795, 0.01, 0)
  frontWingParts.push(fepRight, mirrorGeoX(fepRight))

  for (const s of [-1, 1] as const) {
    // Sleek thin swept outboard horizontal diveplane winglet (Images 1, 3, 5)
    const diveplane = new T.BoxGeometry(0.185, 0.010, 0.19)
    diveplane.rotateX(-0.11)
    diveplane.rotateY(-s * 0.16)
    diveplane.rotateZ(s * 0.04)
    diveplane.translate(s * 0.858, 0.215, -2.30)
    frontWingParts.push(diveplane)

    // Downturned outer footplate edge fence
    const footLip = new T.BoxGeometry(0.014, 0.046, 0.30)
    footLip.rotateZ(-s * 0.28)
    footLip.translate(s * 0.946, 0.094, -2.41)
    frontWingParts.push(footLip)

    // Twin vertical flap-adjuster strakes / actuator pods on upper front wing elements (Image 5)
    for (const ax of [0.34, 0.56]) {
      const pod = new T.BoxGeometry(0.012, 0.056, 0.078)
      pod.translate(s * ax, 0.212, -2.36)
      frontWingParts.push(pod)
      metalParts.push(makeAeroLink([s * ax, 0.14, -2.44], [s * ax, 0.245, -2.34], 0.0038, 0.0038))
    }
  }

  const frontWingMesh = new T.Mesh(mergeList(frontWingParts), paint)
  frontWingMesh.name = 'FW48_FRONT_WING'
  group.add(frontWingMesh)

  // =========================================================================
  // 6. HALO SAFETY HOOP & DUAL-STALK WING MIRRORS (Images 1, 2, 3, 5)
  // =========================================================================
  const haloPts = [
    new T.Vector3(-0.315, 0.655, 0.24),
    new T.Vector3(-0.328, 0.845, 0.06),
    new T.Vector3(-0.265, 0.888, -0.26),
    new T.Vector3(0, 0.882, -0.45),
    new T.Vector3(0.265, 0.888, -0.26),
    new T.Vector3(0.328, 0.845, 0.06),
    new T.Vector3(0.315, 0.655, 0.24),
  ]
  const haloHoop = new T.TubeGeometry(new T.CatmullRomCurve3(haloPts), 44, 0.026, 12, false)
  const haloPylon = makeAeroLink([0, 0.620, -0.535], [0, 0.882, -0.445], 0.022, 0.036)
  const haloMesh = new T.Mesh(mergeList([haloHoop, haloPylon]), paint)
  haloMesh.name = 'FW48_HALO'
  group.add(haloMesh)

  // Dual-stalk aerodynamic wing mirrors (Images 1, 2, 3, 5)
  const mirrorBodyParts: T.BufferGeometry[] = []
  for (const s of [-1, 1] as const) {
    // Inner chassis stalk + outer vertical sidepod stay
    carbonParts.push(makeAeroLink([s * 0.34, 0.615, -0.35], [s * 0.61, 0.680, -0.37], 0.010, 0.018))
    carbonParts.push(makeAeroLink([s * 0.635, 0.575, -0.38], [s * 0.635, 0.675, -0.37], 0.008, 0.016))

    const housing = new T.BoxGeometry(0.155, 0.056, 0.088)
    housing.rotateY(-s * 0.12)
    housing.translate(s * 0.648, 0.688, -0.372)
    mirrorBodyParts.push(housing)

    const glass = new T.BoxGeometry(0.132, 0.040, 0.008)
    glass.rotateY(-s * 0.12)
    glass.translate(s * 0.648, 0.688, -0.326)
    mirrorParts.push(glass)
  }
  const mirrorsMesh = new T.Mesh(mergeList(mirrorBodyParts), paint)
  mirrorsMesh.name = 'FW48_MIRRORS'
  group.add(mirrorsMesh)

  // =========================================================================
  // 7. EXPOSED MULTI-LINK DOUBLE-WISHBONE SUSPENSION & BRAKE DUCTS
  // =========================================================================
  const frontZ = -1.72
  const rearZ = 1.70
  for (const s of [-1, 1] as const) {
    // Front upper wishbone (splayed aero arms)
    carbonParts.push(makeAeroLink([s * 0.165, 0.455, frontZ - 0.18], [s * 0.665, 0.430, frontZ], 0.014, 0.032))
    carbonParts.push(makeAeroLink([s * 0.220, 0.440, frontZ + 0.34], [s * 0.665, 0.430, frontZ], 0.014, 0.032))
    // Front lower wishbone
    carbonParts.push(makeAeroLink([s * 0.155, 0.225, frontZ - 0.12], [s * 0.675, 0.235, frontZ], 0.014, 0.030))
    carbonParts.push(makeAeroLink([s * 0.215, 0.215, frontZ + 0.32], [s * 0.675, 0.235, frontZ], 0.014, 0.030))
    // Diagonal front pushrod & steering track-rod
    carbonParts.push(makeAeroLink([s * 0.195, 0.485, frontZ + 0.06], [s * 0.665, 0.265, frontZ], 0.012, 0.022))
    carbonParts.push(makeAeroLink([s * 0.175, 0.335, frontZ + 0.02], [s * 0.665, 0.335, frontZ + 0.02], 0.012, 0.020))
    // Front inner brake duct housing & winglets
    const fDuct = new T.BoxGeometry(0.065, 0.24, 0.22)
    fDuct.translate(s * 0.648, 0.355, frontZ)
    carbonParts.push(fDuct)
    const fScoop = new T.BoxGeometry(0.048, 0.12, 0.09)
    fScoop.translate(s * 0.618, 0.375, frontZ - 0.11)
    carbonParts.push(fScoop)

    // Rear upper wishbone
    carbonParts.push(makeAeroLink([s * 0.135, 0.445, rearZ - 0.26], [s * 0.635, 0.425, rearZ], 0.014, 0.030))
    carbonParts.push(makeAeroLink([s * 0.115, 0.435, rearZ + 0.24], [s * 0.635, 0.425, rearZ], 0.014, 0.030))
    // Rear lower wishbone
    carbonParts.push(makeAeroLink([s * 0.145, 0.245, rearZ - 0.28], [s * 0.645, 0.240, rearZ], 0.014, 0.030))
    carbonParts.push(makeAeroLink([s * 0.125, 0.255, rearZ + 0.22], [s * 0.645, 0.240, rearZ], 0.014, 0.030))
    // Rear diagonal pullrod & driveshaft
    carbonParts.push(makeAeroLink([s * 0.140, 0.480, rearZ - 0.10], [s * 0.635, 0.275, rearZ], 0.012, 0.022))
    carbonParts.push(makeAeroLink([s * 0.125, 0.355, rearZ], [s * 0.655, 0.360, rearZ], 0.018, 0.018))
    // Rear brake duct drum & inner winglets
    const rDuct = new T.BoxGeometry(0.065, 0.23, 0.22)
    rDuct.translate(s * 0.625, 0.355, rearZ)
    carbonParts.push(rDuct)
  }

  // =========================================================================
  // 8. 2026 REAR WING, DUAL PYLONS, DRS POD, BEAM WING, EXHAUST & DIFFUSER
  // =========================================================================
  // Twin Swan-Neck Rear Wing Pylons straddling the central exhaust (exact match to Image 4!)
  const pylonShape = new T.Shape()
  pylonShape.moveTo(1.88, 0.48)
  pylonShape.quadraticCurveTo(1.98, 0.68, 2.08, 0.84)
  pylonShape.lineTo(2.18, 0.855)
  pylonShape.lineTo(2.14, 0.80)
  pylonShape.quadraticCurveTo(2.04, 0.65, 1.95, 0.48)
  pylonShape.closePath()
  const pylonBlade = new T.ExtrudeGeometry(pylonShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  })
  pylonBlade.translate(0, 0, -0.009)
  pylonBlade.rotateY(-Math.PI / 2)
  for (const s of [-1, 1] as const) {
    const p = pylonBlade.clone()
    p.translate(s * 0.105, 0, 0)
    carbonParts.push(p)
  }

  // Gently spoon-dipped Rear Wing Mainplane (Images 1, 2, 4)
  const rwMainR = makeWingFoil(0.0, 0.555, 14, (t) => {
    const y = 0.835 + 0.032 * t * t
    const z = 2.22 + 0.03 * t * t
    return { y, z, chord: 0.275 - 0.025 * t, thick: 0.026, pitch: -0.22, camber: 0.022 }
  })
  const rwMainMesh = new T.Mesh(mergeList([rwMainR, mirrorGeoX(rwMainR)]), paint)
  rwMainMesh.name = 'FW48_REAR_WING_MAIN'
  group.add(rwMainMesh)

  // Pivoting Upper DRS / Active-Aero Flap (Images 1, 2, 3, 4)
  const drsGroup = new T.Group()
  drsGroup.name = 'DRS'
  drsGroup.position.set(0, 1.005, 2.385)
  const drsFlapR = makeWingFoil(0.0, 0.545, 14, (t) => {
    const y = -0.025 + 0.012 * t * t
    const z = -0.095 + 0.010 * t * t
    return { y, z, chord: 0.195 - 0.015 * t, thick: 0.019, pitch: -0.44, camber: 0.014 }
  })
  const drsMesh = new T.Mesh(mergeList([drsFlapR, mirrorGeoX(drsFlapR)]), paint)
  drsMesh.name = 'FW48_DRS_FLAP'
  drsGroup.add(drsMesh)
  group.add(drsGroup)

  // Central Top DRS Actuator Pod arching prominently over the rear wing center (Images 1, 2, 3)
  const podShape = new T.Shape()
  podShape.moveTo(2.10, 0.84)
  podShape.quadraticCurveTo(2.12, 1.06, 2.24, 1.095)
  podShape.lineTo(2.38, 1.085)
  podShape.quadraticCurveTo(2.40, 1.02, 2.34, 0.96)
  podShape.lineTo(2.20, 0.85)
  podShape.closePath()
  const drsPodGeo = new T.ExtrudeGeometry(podShape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  })
  drsPodGeo.translate(0, 0, -0.024)
  drsPodGeo.rotateY(-Math.PI / 2)
  const drsPodMesh = new T.Mesh(drsPodGeo, paint)
  drsPodMesh.name = 'FW48_DRS_POD'
  group.add(drsPodMesh)

  // Sculpted Tapered Rear Wing Endplates (wider at top, sweeping narrower to beam wing — Images 2 & 4!)
  const repShape = new T.Shape()
  repShape.moveTo(1.98, 1.035)
  repShape.lineTo(2.43, 1.065)
  repShape.quadraticCurveTo(2.46, 0.88, 2.38, 0.72)
  repShape.quadraticCurveTo(2.28, 0.56, 2.24, 0.475)
  repShape.lineTo(2.04, 0.485)
  repShape.quadraticCurveTo(2.00, 0.72, 1.98, 1.035)
  repShape.closePath()
  const repRight = new T.ExtrudeGeometry(repShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  })
  repRight.rotateY(-Math.PI / 2)
  repRight.translate(0.568, 0, 0)
  const repMesh = new T.Mesh(mergeList([repRight, mirrorGeoX(repRight)]), paint)
  repMesh.name = 'FW48_REAR_ENDPLATES'
  group.add(repMesh)

  // Lower Beam Wing spanning across the rear crash structure (Images 2 & 4)
  const beamR = makeWingFoil(0.08, 0.54, 10, (t) => ({
    y: 0.505 + 0.025 * t,
    z: 2.22 + 0.02 * t,
    chord: 0.18,
    thick: 0.018,
    pitch: -0.26,
    camber: 0.012,
  }))
  carbonParts.push(beamR, mirrorGeoX(beamR))

  // Central Circular Exhaust Tailpipe between the twin pylons (prominent in Image 4!)
  const exhaustOuter = new T.CylinderGeometry(0.068, 0.072, 0.42, 24)
  exhaustOuter.rotateX(Math.PI / 2)
  exhaustOuter.translate(0, 0.59, 2.04)
  metalParts.push(exhaustOuter)
  const exhaustBore = new T.CylinderGeometry(0.056, 0.056, 0.06, 20)
  exhaustBore.rotateX(Math.PI / 2)
  exhaustBore.translate(0, 0.59, 2.228)
  darkParts.push(exhaustBore)

  // Rectangular Rear Crash Structure + Vertical FIA Rain Light (Images 2 & 4!)
  const crashBox = new T.BoxGeometry(0.165, 0.165, 0.44)
  crashBox.translate(0, 0.415, 2.24)
  carbonParts.push(crashBox)

  const rainBezel = new T.BoxGeometry(0.115, 0.135, 0.026)
  rainBezel.translate(0, 0.415, 2.462)
  darkParts.push(rainBezel)

  const rainLightMesh = new T.Mesh(new T.BoxGeometry(0.048, 0.098, 0.016), rainLightMat)
  rainLightMesh.position.set(0, 0.415, 2.474)
  rainLightMesh.name = 'FW48_RAIN_LIGHT'
  group.add(rainLightMesh)

  // Multi-Strake Rear Diffuser & Tall Vertical Outer Diffuser Fences (Images 4 & 6!)
  const diffRoof = new T.BoxGeometry(1.06, 0.024, 0.66)
  diffRoof.rotateX(0.32)
  diffRoof.translate(0, 0.215, 1.98)
  carbonParts.push(diffRoof)

  for (const sx of [-0.36, -0.18, 0, 0.18, 0.36]) {
    const strake = new T.BoxGeometry(0.016, 0.175, 0.58)
    strake.rotateX(0.10)
    strake.translate(sx, 0.175, 2.00)
    carbonParts.push(strake)
  }
  // Prominent vertical outer diffuser end-fences behind rear tyres (Image 6!)
  for (const s of [-1, 1] as const) {
    const outerFence = new T.BoxGeometry(0.018, 0.275, 0.44)
    outerFence.translate(s * 0.545, 0.195, 2.02)
    carbonParts.push(outerFence)

    // Small horizontal outer diffuser gurney winglet sticking out beside the tyre (Image 6)
    const gurney = new T.BoxGeometry(0.095, 0.016, 0.26)
    gurney.rotateX(0.14)
    gurney.translate(s * 0.59, 0.315, 2.08)
    carbonParts.push(gurney)
  }

  // Merge static shared-material detail batches for ultra-fast GPU draw calls
  const carbonMesh = new T.Mesh(mergeList(carbonParts), carbon)
  carbonMesh.name = 'FW48_CARBON_PARTS'
  group.add(carbonMesh)

  const darkMesh = new T.Mesh(mergeList(darkParts), darkRecess)
  darkMesh.name = 'FW48_DARK_RECESS'
  group.add(darkMesh)

  const metalMesh = new T.Mesh(mergeList(metalParts), titaniumMat)
  metalMesh.name = 'FW48_METAL_DETAILS'
  group.add(metalMesh)

  const mirrorGlassMesh = new T.Mesh(mergeList(mirrorParts), mirrorGlass)
  mirrorGlassMesh.name = 'FW48_MIRROR_GLASS'
  group.add(mirrorGlassMesh)

  // =========================================================================
  // 9. 2026 CONCAVE 14-SPOKE WHEELS WITH STEER / CAMBER / SPIN RIG
  // =========================================================================
  const wheels: T.Object3D[] = []
  const frontPivots: T.Object3D[] = []
  const wheelSpecs: [side: -1 | 1, front: boolean, x: number, z: number, camberDeg: number][] = [
    [-1, true, -0.82, frontZ, -2.2],
    [1, true, 0.82, frontZ, 2.2],
    [-1, false, -0.81, rearZ, -0.8],
    [1, false, 0.81, rearZ, 0.8],
  ]

  wheelSpecs.forEach(([side, front, x, z, camberDeg], wi) => {
    const steerPivot = new T.Group()
    steerPivot.name = front ? `F1_STEER_${wi}` : `F1_REAR_${wi}`
    steerPivot.position.set(x, 0.360, z)
    group.add(steerPivot)

    const camberPivot = new T.Group()
    camberPivot.rotation.z = T.MathUtils.degToRad(camberDeg)
    steerPivot.add(camberPivot)

    const spinPivot = new T.Group()
    spinPivot.name = `F1_SPIN_${wi}`
    spinPivot.userData.tyreHalfWidth = front ? 0.155 : 0.188
    camberPivot.add(spinPivot)

    spinPivot.add(
      buildFW48Wheel(front, side, {
        rubber: rubberMat,
        rim: rimMat,
        nut: titaniumMat,
        carbon,
        brake: brakeMat,
      }),
    )

    wheels.push(spinPivot)
    if (front) frontPivots.push(steerPivot)
  })

  // Rear rain-light halo sprite, exhaust jet sprite & contact ground shadow
  const rearGlow = glow('#ff0738', 0.56, 0.34)
  rearGlow.name = 'F1_REAR_GLOW'
  rearGlow.position.set(0, 0.415, 2.53)

  const jet = glow('#6ecfff', 0.72, 0.58)
  jet.position.set(0, 0.59, 2.52)
  jet.visible = false

  group.add(groundShadow(), rearGlow, jet)

  const drsBase = drsGroup.rotation.x
  return {
    group,
    paint,
    wheels,
    red,
    exhaust: [jet],
    points: { track: 0.82, axle: 1.71, pipe: 0, tail: 2.50, jetHeight: 0.59 },
    steerFront(turn: number) {
      for (const p of frontPivots) p.rotation.y = -turn * 0.28
      swPivot.rotation.z = -turn * 0.38
    },
    wing(open: boolean, dt = 1) {
      const target = drsBase + (open ? 0.34 : 0)
      drsGroup.rotation.x += (target - drsGroup.rotation.x) * (1 - Math.exp(-20 * dt))
    },
    rearLight(on: boolean, brightness = 1) {
      rearGlow.visible = on
      rearGlow.scale.setScalar(0.55 + brightness * 0.28)
      rainLightMat.emissiveIntensity = on ? 3.2 * brightness : 0.12
    },
  }
}
