import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { glow, groundShadow } from './car.ts'
import { rigVcarbWheels } from './vcarb-wheels.ts'

export interface F1GlbNodes {
  steer: string
  drs: string[]
  wheels: [wheel: string, tire: string, front: boolean, camberDeg?: number][]
  noDriver?: boolean
}

const driverPalettes: Record<string, { helmet: number; suit: number; stripe: number; visor: number }> = {
  'Mercedes-AMG W17': { helmet: 0x0e1a20, suit: 0x11161c, stripe: 0x27f4d2, visor: 0x1ee6c8 },
  'Oracle Red Bull RB22': { helmet: 0x121d4f, suit: 0x141d42, stripe: 0xfcd700, visor: 0xff5a1f },
  'McLaren MCL40': { helmet: 0xff8000, suit: 0x1c1e24, stripe: 0x2eeeff, visor: 0x1f8fff },
  'Ferrari SF-26': { helmet: 0xd90429, suit: 0xc8001e, stripe: 0xffd100, visor: 0x1a1e2e },
  'Audi R26': { helmet: 0x1a1a1f, suit: 0x18181c, stripe: 0xe6002b, visor: 0xe63946 },
  'Aston Martin AMR26': { helmet: 0x00594f, suit: 0x004a42, stripe: 0xcedc00, visor: 0x12b886 },
  'Cadillac MAC-26': { helmet: 0xd8dde8, suit: 0x151922, stripe: 0xd4af37, visor: 0x2b3a55 },
  'Haas VF-26': { helmet: 0xf4f5f8, suit: 0x181a1f, stripe: 0xe10600, visor: 0x2b3446 },
  'Williams FW48': { helmet: 0x0b2a7d, suit: 0x0e2a66, stripe: 0x00a3ff, visor: 0xff6b00 },
  'Alpine A526': { helmet: 0x0072ce, suit: 0x0a2b6b, stripe: 0xff5fa2, visor: 0x00b4ff },
  'Racing Bulls VCARB 03': { helmet: 0xf4f6fa, suit: 0x0f3b8c, stripe: 0x2b7fff, visor: 0x1e90ff },
}

function buildF1Driver(
  name: string,
  env: T.Texture,
  steerPos?: T.Vector3,
  steerHalfW = 0.125,
  gripLocal?: T.Vector3,
) {
  const pal = driverPalettes[name] ?? { helmet: 0x222831, suit: 0x181c24, stripe: 0x33f5ff, visor: 0x33f5ff }
  const root = new T.Group()
  root.name = 'F1_DRIVER'

  const suitMat = new T.MeshStandardMaterial({
    color: pal.suit,
    roughness: 0.78,
    metalness: 0.08,
    envMap: env,
    envMapIntensity: 0.45,
  })
  const helmetMat = new T.MeshStandardMaterial({
    color: pal.helmet,
    roughness: 0.14,
    metalness: 0.35,
    envMap: env,
    envMapIntensity: 1.35,
  })
  const stripeMat = new T.MeshStandardMaterial({
    color: pal.stripe,
    roughness: 0.2,
    metalness: 0.35,
    envMap: env,
    envMapIntensity: 1.1,
  })
  const visorMat = new T.MeshStandardMaterial({
    color: pal.visor,
    roughness: 0.06,
    metalness: 0.92,
    envMap: env,
    envMapIntensity: 1.6,
  })
  const hansMat = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.55, metalness: 0.25 })

  // Reclined torso & shoulders seated inside the cockpit behind the Halo
  const torso = new T.Mesh(new T.BoxGeometry(0.32, 0.26, 0.38), suitMat)
  torso.position.set(0, 0.36, 0.2)
  torso.rotation.x = 0.62
  const shoulders = new T.Mesh(new T.CapsuleGeometry(0.085, 0.24, 6, 12), suitMat)
  shoulders.rotation.z = Math.PI / 2
  shoulders.position.set(0, 0.49, 0.18)

  // HANS device collar
  const hans = new T.Mesh(new T.TorusGeometry(0.11, 0.024, 8, 18, Math.PI * 1.15), hansMat)
  hans.rotation.set(Math.PI / 2 - 0.18, 0, Math.PI * 0.92)
  hans.position.set(0, 0.545, 0.145)

  // Invisible pivot aligned directly to the car's REAL steering wheel grips (no fake wheel generated!)
  const wheelPivot = new T.Group()
  wheelPivot.name = 'F1_STEER_WHEEL'
  if (steerPos) {
    // Convert from group coordinates into root's local coordinates (root.position.y = 0.095)
    wheelPivot.position.set(steerPos.x, steerPos.y - 0.095, steerPos.z)
  } else {
    wheelPivot.position.set(0, 0.48, -0.52)
  }
  wheelPivot.rotation.x = gripLocal ? 0 : -0.25

  // Left/right gloved hands gripping the original car's real steering wheel rim
  const gripTargets: T.Object3D[] = []
  const arms: { mesh: T.Mesh; shoulder: T.Vector3 }[] = []
  for (const s of [-1, 1]) {
    const hand = new T.Mesh(new T.SphereGeometry(0.032, 10, 8), stripeMat)
    hand.scale.set(0.88, 0.85, 1.02)
    hand.position.set(
      s * (gripLocal ? gripLocal.x : steerHalfW),
      gripLocal ? gripLocal.y : 0,
      gripLocal ? gripLocal.z : 0.018,
    )
    wheelPivot.add(hand)
    gripTargets.push(hand)

    const arm = new T.Mesh(new T.CapsuleGeometry(0.038, 1, 6, 10), suitMat)
    root.add(arm)
    arms.push({ mesh: arm, shoulder: new T.Vector3(s * 0.155, 0.47, 0.18) })
  }
  root.add(wheelPivot)

  const tmpHand = new T.Vector3()
  const tmpDir = new T.Vector3()
  const upVec = new T.Vector3(0, 1, 0)
  const updateArms = (turn: number) => {
    wheelPivot.rotation.z = -turn * 0.38
    wheelPivot.updateMatrix()
    for (let i = 0; i < 2; i++) {
      // Pure local-space transform (zero matrixWorld lag, zero clipping through the nose at 380 km/h!)
      tmpHand.copy(gripTargets[i].position).applyMatrix4(wheelPivot.matrix)
      const { mesh, shoulder } = arms[i]
      tmpDir.subVectors(tmpHand, shoulder)
      const len = tmpDir.length()
      mesh.position.copy(shoulder).addScaledVector(tmpDir, 0.5)
      mesh.scale.set(1, Math.max(0.08, len - 0.08), 1)
      mesh.quaternion.setFromUnitVectors(upVec, tmpDir.normalize())
    }
  }
  updateArms(0)

  // Sculpted F1 helmet group (turns slightly into corners!)
  const head = new T.Group()
  head.name = 'F1_DRIVER_HEAD'
  head.position.set(0, 0.635, 0.125)

  const shell = new T.Mesh(new T.SphereGeometry(0.132, 20, 16), helmetMat)
  shell.scale.set(0.94, 0.97, 1.14)
  const stripe = new T.Mesh(new T.SphereGeometry(0.134, 18, 12, 0, Math.PI * 2, 0, 1.05), stripeMat)
  stripe.scale.set(0.95, 0.98, 1.15)
  const aeroLip = new T.Mesh(new T.BoxGeometry(0.13, 0.036, 0.09), stripeMat)
  aeroLip.position.set(0, 0.055, 0.125)
  aeroLip.rotation.x = -0.35
  const visor = new T.Mesh(
    new T.SphereGeometry(0.136, 18, 12, Math.PI * 0.68, Math.PI * 0.64, Math.PI * 0.34, Math.PI * 0.25),
    visorMat,
  )
  visor.scale.set(0.95, 0.97, 1.14)
  const chin = new T.Mesh(new T.BoxGeometry(0.145, 0.075, 0.09), helmetMat)
  chin.position.set(0, -0.055, -0.115)

  head.add(shell, stripe, aeroLip, visor, chin)
  root.add(torso, shoulders, hans, head)
  root.position.y = 0.095
  return { root, head, updateArms }
}

const MAX_F1_TEX_DIM = 1024
const resizedF1Images = new WeakMap<object, HTMLCanvasElement>()

// Runtime-only texture cap: leaves original GLB files untouched (safe with EXT_meshopt_compression)
// Preserve extra resolution on desktop for both flanks and the small VCARB, Haas and Alpine nose decals.
function capF1Texture(tex: T.Texture | null | undefined, limit = MAX_F1_TEX_DIM) {
  if (!tex) return
  tex.anisotropy = 4
  const img = tex.image as (ImageBitmap | HTMLImageElement | HTMLCanvasElement | undefined)
  if (!img || typeof img !== 'object') return
  const cached = resizedF1Images.get(img)
  if (cached) {
    tex.image = cached
    tex.needsUpdate = true
    return
  }
  const w = 'naturalWidth' in img && img.naturalWidth ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img && img.naturalHeight ? img.naturalHeight : img.height
  if (!w || !h || Math.max(w, h) <= limit) return
  try {
    const scale = limit / Math.max(w, h)
    const nw = Math.max(1, Math.round(w * scale))
    const nh = Math.max(1, Math.round(h * scale))
    const canvas = document.createElement('canvas')
    canvas.width = nw
    canvas.height = nh
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh)
    resizedF1Images.set(img, canvas)
    tex.image = canvas
    tex.needsUpdate = true
    if ('close' in img && typeof img.close === 'function') {
      img.close()
    }
  } catch {
    /* Non-fatal: keep original texture if browser disallows canvas draw */
  }
}

type WheelRigEntry = {
  steerPivot: T.Group
  camberPivot: T.Group
  spinPivot: T.Group
  minX: number
  maxX: number
  rad: number
}

// Re-parent brake rotors, inner wheel rim barrels, and upright drum caps that were
// baked into the chassis mesh (e.g. VCARB03/VF26/FW48/A526/R26) onto their wheel rigs
// so rims, inner barrels, and discs steer and spin cleanly with every tyre.
function rigChassisWheelParts(raw: T.Object3D, group: T.Group, rigs: WheelRigEntry[]) {
  if (rigs.length !== 4) return
  group.updateMatrixWorld(true)
  const wBox = new T.Box3()
  const p = new T.Vector3()
  const wheelMeshes: T.Mesh[] = []
  raw.traverse((obj) => {
    for (let anc: T.Object3D | null = obj; anc; anc = anc.parent) {
      if (
        anc.name.startsWith('F1_STEER_') ||
        anc.name.startsWith('F1_REAR_') ||
        anc.name === 'F1_REAL_SW' ||
        /^WHEEL_/i.test(anc.name) ||
        /^STEER_/i.test(anc.name)
      ) {
        return
      }
    }
    if (!(obj instanceof T.Mesh)) return
    const pos = obj.geometry.getAttribute('position')
    const idx = obj.geometry.index
    if (!pos || !idx) return
    obj.updateMatrixWorld(true)
    wBox.setFromObject(obj)
    if (wBox.isEmpty()) return
    for (const r of rigs) {
      const c = r.steerPivot.position
      const leftSide = c.x < 0
      const minAllowedX = leftSide ? r.minX - r.rad * 0.04 : r.minX - r.rad * 0.24
      const maxAllowedX = leftSide ? r.maxX + r.rad * 0.24 : r.maxX + r.rad * 0.04
      if (
        wBox.max.x >= minAllowedX &&
        wBox.min.x <= maxAllowedX &&
        wBox.max.y >= c.y - r.rad &&
        wBox.min.y <= c.y + r.rad &&
        wBox.max.z >= c.z - r.rad &&
        wBox.min.z <= c.z + r.rad
      ) {
        wheelMeshes.push(obj)
        break
      }
    }
  })

  for (const mesh of wheelMeshes) {
    const geom = mesh.geometry
    const pos = geom.getAttribute('position')
    const idxArr = geom.index!.array
    const nVerts = pos.count
    const parent = Int32Array.from({ length: nVerts }, (_, i) => i)
    const find = (i: number) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]]
      return i
    }
    for (let i = 0; i < idxArr.length; i += 3) {
      const a = find(idxArr[i])
      const b = find(idxArr[i + 1])
      const c = find(idxArr[i + 2])
      parent[b] = a
      parent[c] = a
    }

    type CompStats = {
      minX: number
      maxX: number
      minY: number
      maxY: number
      minZ: number
      maxZ: number
    }
    const stats = new Map<number, CompStats>()
    const wy = new Float32Array(nVerts)
    const wz = new Float32Array(nVerts)
    for (let i = 0; i < nVerts; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      wy[i] = p.y
      wz[i] = p.z
      const root = find(i)
      let st = stats.get(root)
      if (!st) {
        st = {
          minX: Infinity,
          maxX: -Infinity,
          minY: Infinity,
          maxY: -Infinity,
          minZ: Infinity,
          maxZ: -Infinity,
        }
        stats.set(root, st)
      }
      if (p.x < st.minX) st.minX = p.x
      if (p.x > st.maxX) st.maxX = p.x
      if (p.y < st.minY) st.minY = p.y
      if (p.y > st.maxY) st.maxY = p.y
      if (p.z < st.minZ) st.minZ = p.z
      if (p.z > st.maxZ) st.maxZ = p.z
    }

    const matName = (mesh.material as T.MeshStandardMaterial | undefined)?.name || ''
    const isDiscMat = /disc/i.test(matName)
    // Targets 0..3 -> spinPivot (spins + steers), 4..7 -> camberPivot (steers with upright), -1 -> chassis
    const compTarget = new Map<number, number>()
    const offCenterSpin: { root: number; wi: number; st: CompStats }[] = []
    for (const [root, st] of stats) {
      let target = -1
      for (let wi = 0; wi < rigs.length; wi++) {
        const r = rigs[wi]
        const c = r.steerPivot.position
        const leftSide = c.x < 0
        const minAllowedX = leftSide ? r.minX - r.rad * 0.04 : r.minX - r.rad * 0.24
        const maxAllowedX = leftSide ? r.maxX + r.rad * 0.24 : r.maxX + r.rad * 0.04
        if (st.minX < minAllowedX || st.maxX > maxAllowedX) continue
        if (st.maxY - st.minY > r.rad * 1.44 || st.maxZ - st.minZ > r.rad * 1.44) continue
        // Verify all vertices lie inside the wheel hub/drum cylinder (excludes wishbones & eyebrows)
        let minR = Infinity
        let maxR = 0
        for (let i = 0; i < nVerts; i++) {
          if (find(i) !== root) continue
          const d = Math.hypot(wy[i] - c.y, wz[i] - c.z)
          if (d < minR) minR = d
          if (d > maxR) maxR = d
        }
        if (maxR > r.rad * 0.72) continue
        const inTyreWidth = leftSide
          ? st.maxX <= r.maxX + r.rad * 0.025
          : st.minX >= r.minX - r.rad * 0.025
        const reachesOutboard = leftSide
          ? st.minX < r.maxX - r.rad * 0.17
          : st.maxX > r.minX + r.rad * 0.17
        const wantSpin = isDiscMat || (inTyreWidth && (minR >= r.rad * 0.45 || reachesOutboard))
        if (!wantSpin) {
          target = wi + 4
        } else {
          const midY = (st.minY + st.maxY) * 0.5
          const midZ = (st.minZ + st.maxZ) * 0.5
          if (Math.hypot(midY - c.y, midZ - c.z) <= r.rad * 0.1) {
            target = wi
          } else {
            // Defer off-center candidates so quadrant-split barrels pass together while
            // lone one-sided calipers/fairings fall back to camberPivot (no spin wobble).
            offCenterSpin.push({ root, wi, st })
            target = wi + 4
          }
        }
        break
      }
      compTarget.set(root, target)
    }

    for (let wi = 0; wi < rigs.length; wi++) {
      const groupParts = offCenterSpin.filter((e) => e.wi === wi)
      if (!groupParts.length) continue
      const c = rigs[wi].steerPivot.position
      const rad = rigs[wi].rad
      let minY = Infinity,
        maxY = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity
      for (const e of groupParts) {
        if (e.st.minY < minY) minY = e.st.minY
        if (e.st.maxY > maxY) maxY = e.st.maxY
        if (e.st.minZ < minZ) minZ = e.st.minZ
        if (e.st.maxZ > maxZ) maxZ = e.st.maxZ
      }
      const centered = Math.hypot((minY + maxY) * 0.5 - c.y, (minZ + maxZ) * 0.5 - c.z) <= rad * 0.08
      if (centered && maxY - minY > rad * 0.85 && maxZ - minZ > rad * 0.85) {
        for (const e of groupParts) compTarget.set(e.root, wi)
      }
    }

    const bins: number[][] = Array.from({ length: 8 }, () => [])
    const chassisIdx: number[] = []
    let moved = false
    for (let i = 0; i < idxArr.length; i += 3) {
      const t = compTarget.get(find(idxArr[i])) ?? -1
      const dst = t >= 0 ? bins[t] : chassisIdx
      if (t >= 0) moved = true
      dst.push(idxArr[i], idxArr[i + 1], idxArr[i + 2])
    }
    if (!moved) continue

    geom.setIndex(chassisIdx)
    const chBox = new T.Box3()
    for (const vi of chassisIdx) chBox.expandByPoint(p.fromBufferAttribute(pos, vi))
    geom.boundingBox = chBox
    geom.boundingSphere = chBox.isEmpty() ? new T.Sphere() : chBox.getBoundingSphere(new T.Sphere())

    const meshParent = mesh.parent || raw
    meshParent.updateMatrixWorld(true)
    for (let bin = 0; bin < 8; bin++) {
      const indices = bins[bin]
      if (!indices.length) continue
      const partGeom = new T.BufferGeometry()
      for (const [attrName, attr] of Object.entries(geom.attributes)) {
        partGeom.setAttribute(attrName, attr)
      }
      partGeom.setIndex(indices)
      const bBox = new T.Box3()
      for (const vi of indices) bBox.expandByPoint(p.fromBufferAttribute(pos, vi))
      partGeom.boundingBox = bBox
      partGeom.boundingSphere = bBox.getBoundingSphere(new T.Sphere())
      const piece = new T.Mesh(partGeom, mesh.material)
      piece.name = (bin < 4 ? 'F1_WHEEL_PART_' : 'F1_UPRIGHT_PART_') + (bin % 4)
      piece.position.copy(mesh.position)
      piece.quaternion.copy(mesh.quaternion)
      piece.scale.copy(mesh.scale)
      meshParent.add(piece)
      const rig = rigs[bin % 4]
      const pivot = bin < 4 ? rig.spinPivot : rig.camberPivot
      pivot.updateMatrixWorld(true)
      pivot.attach(piece)
    }
  }
}

export async function loadF1Glb(url: string, name: string, nodes: F1GlbNodes, env: T.Texture) {
  const manager = new T.LoadingManager()
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  // Limit inactivity, not total download time on slower connections.
  let stall = setTimeout(() => manager.abort(), 45000)
  const { scene: raw } = await loader.loadAsync(url, () => {
    clearTimeout(stall)
    stall = setTimeout(() => manager.abort(), 45000)
  }).finally(() => clearTimeout(stall))
  const group = new T.Group()
  group.name = name

  const model = new T.Group()
  model.add(raw)

  let paint: T.MeshStandardMaterial | null = null
  const red = new T.MeshBasicMaterial({ color: 0xff144a })
  const rearMats: T.MeshStandardMaterial[] = []

  raw.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    if (!mat) return
    mat.envMap = env
    mat.envMapIntensity = /glass|visor|mirror/i.test(mat.name) ? 1.25 : /paint/i.test(mat.name) ? 1.2 : 0.85
    const highResPaint = typeof innerWidth !== 'undefined' && innerWidth >= 960 &&
      /^(?:(VF26|FW48|A526|VCARB)_(SIDE|DURACELL)|(VCARB|VF26|A526|FW48)_TOP|VF26_HALO_WHITE|A526_HALO_PINK)$/.test(mat.name)
    for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap]) {
      capF1Texture(tex, highResPaint && tex === mat.map ? 2048 : MAX_F1_TEX_DIM)
    }
    if (/decal|number/i.test(mat.name)) {
      // Fix exporters that left decal/number PNGs with alphaMode: OPAQUE (eliminates white/black box patches).
      mat.alphaTest = 0.12
      mat.polygonOffset = true
      mat.polygonOffsetFactor = -1
      mat.polygonOffsetUnits = -1
      mat.needsUpdate = true
    }
    if (/paint/i.test(mat.name) && !mat.roughnessMap) {
      mat.roughness = Math.min(mat.roughness, 0.26)
      mat.metalness = Math.max(mat.metalness, 0.32)
      mat.needsUpdate = true
    }
    if (mat.name === 'BODY' || mat.name === '12_-_Car_Paint' || /_paint/i.test(mat.name)) paint = mat
    if (/rear_light/i.test(mat.name) && 'emissive' in mat) {
      mat.emissive?.setHex(0xff144a)
      mat.emissiveIntensity = 2.0
      rearMats.push(mat)
    }
  })

  // Auto-detect forward axis using steering wheel vs DRS rear wing, and orient front to -Z.
  model.updateMatrixWorld(true)
  const steerNode = raw.getObjectByName(nodes.steer)
  const drsNode = nodes.drs.map((n) => raw.getObjectByName(n)).find(Boolean)
  if (steerNode && drsNode) {
    const sb = new T.Box3().setFromObject(steerNode).getCenter(new T.Vector3())
    const db = new T.Box3().setFromObject(drsNode).getCenter(new T.Vector3())
    if (sb.z > db.z) model.rotation.y = Math.PI
  } else {
    model.rotation.y = Math.PI
  }

  // Scale to authentic ~5.45m F1 length, center X/Z, and rest the 4 actual tyres flush on y = 0.
  model.updateMatrixWorld(true)
  const fullBox = new T.Box3().setFromObject(model)
  const size = fullBox.getSize(new T.Vector3())
  const scale = 5.45 / Math.max(size.x, size.z, 0.001)
  model.scale.setScalar(scale)
  model.updateMatrixWorld(true)

  const tyreBox = new T.Box3()
  for (const [, tName] of nodes.wheels) {
    const tNode = raw.getObjectByName(tName)
    if (tNode) tyreBox.expandByObject(tNode)
  }
  const groundY = tyreBox.isEmpty() ? fullBox.min.y * scale : tyreBox.min.y
  const scaled = new T.Box3().setFromObject(model)
  const center = scaled.getCenter(new T.Vector3())
  model.position.set(-center.x, -groundY, -center.z)
  group.add(model)
  group.updateMatrixWorld(true)

  // Spin every wheel around its true axle center: keep centered HUB_* rigs intact (W14/RB19),
  // and re-pivot off-center exported wheels (MCL39) cleanly inside `group`.
  const wheels: T.Object3D[] = []
  const wheelRigs: WheelRigEntry[] = []
  const frontHubs: { hub: T.Object3D; base: T.Quaternion; parentInv: T.Quaternion }[] = []
  const frontPivots: T.Object3D[] = []
  for (let wi = 0; wi < nodes.wheels.length; wi++) {
    const [wName, , front, camberDeg = 0] = nodes.wheels[wi]
    const wNode = raw.getObjectByName(wName)
    if (!wNode) continue
    const refBox = new T.Box3().setFromObject(wNode)
    const centerWorld = refBox.getCenter(new T.Vector3())
    const originWorld = new T.Vector3()
    wNode.getWorldPosition(originWorld)

    if (!refBox.isEmpty()) {
      // Dedicated steer -> camber -> spin pivot hierarchy around the exact wheel center.
      // Works for BOTH off-center rigs (W17/RB22/MCL40/SF-26/R26/AMR26/MAC-26) AND
      // direct GLTF_SceneRootNode children (Haas VF-26 / Williams FW48) so wheels steer & spin cleanly.
      const steerPivot = new T.Group()
      steerPivot.name = front ? `F1_STEER_${wi}` : `F1_REAR_${wi}`
      steerPivot.position.copy(centerWorld)
      group.add(steerPivot)
      const camberPivot = new T.Group()
      camberPivot.rotation.z = T.MathUtils.degToRad(camberDeg)
      steerPivot.add(camberPivot)
      const spinPivot = new T.Group()
      spinPivot.name = `F1_SPIN_${wi}`
      // Capture the unsteered tyre span before camber, wheel spin and body pose change its bounds.
      const tyre = raw.getObjectByName(nodes.wheels[wi][1])
      const tyreBounds = tyre && tyre !== wNode ? new T.Box3().setFromObject(tyre) : refBox
      spinPivot.userData.tyreHalfWidth = (tyreBounds.max.x - tyreBounds.min.x) / 2
      camberPivot.add(spinPivot)
      steerPivot.updateMatrixWorld(true)
      spinPivot.attach(wNode)
      wheels.push(spinPivot)
      wheelRigs.push({
        steerPivot,
        camberPivot,
        spinPivot,
        minX: tyreBounds.min.x,
        maxX: tyreBounds.max.x,
        rad: Math.max(tyreBounds.max.y - tyreBounds.min.y, tyreBounds.max.z - tyreBounds.min.z) * 0.5,
      })
      if (front) frontPivots.push(steerPivot)
    } else {
      wheels.push(wNode)
      if (front && wNode.parent) {
        const hub = wNode.parent
        const parentWorldQ = new T.Quaternion()
        hub.parent?.getWorldQuaternion(parentWorldQ)
        frontHubs.push({
          hub,
          base: hub.quaternion.clone(),
          parentInv: parentWorldQ.invert(),
        })
      }
    }
  }
  rigChassisWheelParts(raw, group, wheelRigs)

  // Auto-compute each car's real steering wheel grip position in group space from measured rawCenter
  const steerRaw: Record<string, [y: number, z: number, halfW: number]> = {
    'Mercedes-AMG W17': [0.622, -0.552, 0.125],
    'Oracle Red Bull RB22': [0.723, -0.579, 0.118],
    'McLaren MCL40': [0.679, -0.581, 0.122],
    'Ferrari SF-26': [0.48, -0.654, 0.124],
    'Audi R26': [0.545, -0.606, 0.122],
    'Aston Martin AMR26': [0.448, -0.599, 0.126],
    'Cadillac MAC-26': [0.57, -0.622, 0.126],
  }
  const sr = steerRaw[name]
  // Re-pivot the real original steering wheel node onto its true column center
  let realSwPivot: T.Group | null = null
  let autoHalfW = sr ? sr[2] * scale : 0.125
  let gripLocal: T.Vector3 | undefined
  const realSwNode = raw.getObjectByName(nodes.steer || 'STEER_WHEEL')
  const isUnder = (root: T.Object3D, o: T.Object3D) => {
    for (let p: T.Object3D | null = o; p; p = p.parent) {
      if (p === root) return true
    }
    return false
  }
  const detachedFromSw = new Set<T.Object3D>()
  if (realSwNode) {
    // Keep cockpit buckles/pull-loops, numbers & rim trims fixed to the chassis when
    // Blender sliced surrounding cockpit meshes into STEER_WHEEL (e.g. MCL40 `generics2`).
    const chassisMats = new Set<string>()
    raw.traverse((o) => {
      if (isUnder(realSwNode, o) || !(o instanceof T.Mesh)) return
      const mat = o.material as T.MeshStandardMaterial | undefined
      if (mat?.name) chassisMats.add(mat.name)
    })
    const steerMatRe = /sw|steer|lcd|led|indicator|kers|revs|whitelight|carbon3|chrome/i
    const swParent = realSwNode.parent || raw
    swParent.updateMatrixWorld(true)
    const toDetach: T.Mesh[] = []
    realSwNode.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mat = o.material as T.MeshStandardMaterial | undefined
      const mn = mat?.name || ''
      if (
        !steerMatRe.test(mn) &&
        (chassisMats.has(mn) || /^(?:mclaren_|generics|sauber_(?:detail|number|decals))/i.test(mn))
      ) {
        toDetach.push(o)
      }
    })
    for (const part of toDetach) {
      swParent.attach(part)
      detachedFromSw.add(part)
    }

    const swBox = new T.Box3().setFromObject(realSwNode)
    if (!swBox.isEmpty()) {
      const swCenter = swBox.getCenter(new T.Vector3())
      const swSize = swBox.getSize(new T.Vector3())
      autoHalfW = T.MathUtils.clamp(swSize.x * 0.41, 0.095, 0.135)
      realSwPivot = new T.Group()
      realSwPivot.name = 'F1_REAL_SW'
      realSwPivot.position.copy(swCenter)
      group.add(realSwPivot)
      realSwPivot.updateMatrixWorld(true)
      realSwPivot.attach(realSwNode)

      // Measure true handlebar grip centroid from STEER_WHEEL outer grip vertices so
      // hands lock directly onto the handles instead of floating ahead of a deep LCD housing.
      let gxSum = 0, gySum = 0, gzSum = 0, gCount = 0
      const vTmp = new T.Vector3()
      const minAx = swSize.x * 0.34
      const minY = swBox.min.y + swSize.y * 0.14
      const maxY = swBox.max.y - swSize.y * 0.24
      realSwNode.updateMatrixWorld(true)
      realSwNode.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const pos = o.geometry.attributes.position
        if (!pos) return
        for (let i = 0; i < pos.count; i++) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
          const ax = Math.abs(vTmp.x - swCenter.x)
          if (ax >= minAx && vTmp.y >= minY && vTmp.y <= maxY) {
            gxSum += ax
            gySum += vTmp.y
            gzSum += vTmp.z
            gCount++
          }
        }
      })
      if (gCount >= 16) {
        gripLocal = new T.Vector3(
          T.MathUtils.clamp(gxSum / gCount, 0.095, 0.132),
          gySum / gCount - swCenter.y,
          gzSum / gCount - swCenter.z + 0.006,
        )
      }

      // Attach any sibling steering-wheel detail nodes (e.g. VCARB_STEER_DETAIL) and any
      // steering-wheel sub-meshes (LCD, carbon shell, shift LEDs) exported inside the chassis node.
      const swExpanded = swBox.clone().expandByScalar(0.025)
      const extraSwParts: T.Object3D[] = []
      const isUnderSw = (o: T.Object3D) => isUnder(realSwPivot!, o) || isUnder(realSwNode, o)
      raw.traverse((obj) => {
        if (isUnderSw(obj) || detachedFromSw.has(obj)) return
        if (obj.name && /steer/i.test(obj.name) && obj !== raw) {
          extraSwParts.push(obj)
          return
        }
        if (!(obj instanceof T.Mesh)) return
        const mat = obj.material as T.MeshStandardMaterial | undefined
        if (mat && /glass|visor|mirror|chassis|body|paint|halo|cockpit|cinture|belt|harness|strap|buckle|generics|detail|number/i.test(mat.name || '')) return
        const mBox = new T.Box3().setFromObject(obj)
        if (!mBox.isEmpty() && swExpanded.containsBox(mBox)) {
          extraSwParts.push(obj)
        }
      })
      for (const part of extraSwParts) {
        if (!isUnderSw(part)) realSwPivot.attach(part)
      }
    }
  }
  const steerPos = realSwPivot
    ? new T.Vector3(realSwPivot.position.x, realSwPivot.position.y, realSwPivot.position.z)
    : sr
      ? new T.Vector3(0, -sr[1] * scale - groundY - 0.055, -sr[0] * scale - center.z)
      : undefined
  const driver = nodes.noDriver ? null : buildF1Driver(name, env, steerPos, autoHalfW, gripLocal)
  const rearGlow = glow('#ff0738', 0.58, 0.34)
  rearGlow.name = 'F1_REAR_GLOW'
  rearGlow.position.set(0, 0.42, 2.55)
  const jet = glow('#6ecfff', 0.72, 0.58)
  jet.position.set(0, 0.52, 2.6)
  jet.visible = false
  if (driver) group.add(driver.root)
  group.add(groundShadow(), rearGlow, jet)

  const paintMat =
    paint || new T.MeshStandardMaterial({ color: '#0c1016', metalness: 0.48, roughness: 0.22 })

  const drsFlap = drsNode
  const drsBase = drsFlap ? drsFlap.rotation.x : 0
  const steerQ = new T.Quaternion()
  const yAxis = new T.Vector3(0, 1, 0)

  return {
    group,
    paint: paintMat,
    wheels,
    red,
    exhaust: [jet],
    points: { track: 0.86, axle: 1.7, pipe: 0, tail: 2.55, jetHeight: 0.52 },
    steerFront(turn: number) {
      steerQ.setFromAxisAngle(yAxis, -turn * 0.28)
      for (const h of frontHubs) {
        h.hub.quaternion
          .copy(h.base)
          .premultiply(h.parentInv.clone().multiply(steerQ).multiply(h.parentInv.clone().invert()))
      }
      for (const p of frontPivots) p.rotation.y = -turn * 0.28
      if (driver) {
        driver.head.rotation.y = -turn * 0.22
        driver.head.rotation.z = turn * 0.08
        driver.updateArms(turn)
      }
      if (realSwPivot) realSwPivot.rotation.z = -turn * 0.38
    },
    wing(open: boolean, dt = 1) {
      if (!drsFlap) return
      const target = drsBase + (open ? 0.32 : 0)
      drsFlap.rotation.x += (target - drsFlap.rotation.x) * (1 - Math.exp(-20 * dt))
    },
    rearLight(on: boolean, brightness = 1) {
      rearGlow.visible = on
      rearGlow.scale.setScalar(0.55 + brightness * 0.28)
      for (const m of rearMats) m.emissiveIntensity = on ? 3.2 * brightness : 0.12
    },
  }
}

export type LoadedF1 = Awaited<ReturnType<typeof loadF1Glb>>

// Lightweight clone that shares GPU geometries and textures with the loaded F1 car.
export function cloneF1(src: LoadedF1): LoadedF1 {
  const group = src.group.clone(true)
  const wheels: T.Object3D[] = []
  const frontPivots: T.Object3D[] = []
  let driverHead: T.Object3D | null = null
  let rearGlow: T.Object3D | null = null
  let realSwPivot: T.Object3D | null = null
  group.traverse((obj) => {
    if (obj.name.startsWith('F1_SPIN_')) wheels.push(obj)
    else if (obj.name.startsWith('F1_STEER_')) frontPivots.push(obj)
    else if (obj.name === 'F1_DRIVER_HEAD') driverHead = obj
    else if (obj.name === 'F1_REAR_GLOW') rearGlow = obj
    else if (obj.name === 'F1_REAL_SW') realSwPivot = obj
  })
  return {
    group,
    paint: src.paint,
    wheels,
    red: src.red,
    exhaust: [],
    points: src.points,
    steerFront(turn: number) {
      for (const p of frontPivots) p.rotation.y = -turn * 0.28
      if (driverHead) {
        driverHead.rotation.y = -turn * 0.22
        driverHead.rotation.z = turn * 0.08
      }
      if (realSwPivot) realSwPivot.rotation.z = -turn * 0.38
    },
    wing() {},
    rearLight(on: boolean, brightness = 1) {
      if (rearGlow) {
        rearGlow.visible = on
        rearGlow.scale.setScalar(0.55 + brightness * 0.28)
      }
    },
  }
}

export function loadW17(env: T.Texture) {
  return loadF1Glb(
    './w17.glb',
    'Mercedes-AMG W17',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadRB22(env: T.Texture) {
  return loadF1Glb(
    './rb22.glb',
    'Oracle Red Bull RB22',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadMCL40(env: T.Texture) {
  return loadF1Glb(
    './mcl40.glb',
    'McLaren MCL40',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -4.05],
        ['WHEEL_RF', 'WHEEL_RF', true, 4.05],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadSF26(env: T.Texture) {
  return loadF1Glb(
    './sf26.glb',
    'Ferrari SF-26',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.0],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.0],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadR26(env: T.Texture) {
  return loadF1Glb(
    './r26.glb',
    'Audi R26',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadAMR26(env: T.Texture) {
  return loadF1Glb(
    './amr26.glb',
    'Aston Martin AMR26',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

export function loadMAC26(env: T.Texture) {
  return loadF1Glb(
    './mac26.glb',
    'Cadillac MAC-26',
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}

interface LiveryPalette {
  base: [number, number, number]   // replaces Mercedes black
  panel: [number, number, number]  // replaces Mercedes silver
  stripe: [number, number, number] // replaces Mercedes Petronas teal
  haloHex: number
  teamLabel: string
  driverName: string
  driverNum: string
  numStroke: string
  accentHex: string
  decalUrl?: string
  haloWhite?: boolean
  clearStars?: boolean
}

function makeNumberSheet(pal: LiveryPalette): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 1024, 512)
  ctx.textBaseline = 'middle'

  // Top-left: driver surname outline
  ctx.textAlign = 'center'
  ctx.font = 'italic 900 76px "Orbitron", "Arial Black", sans-serif'
  ctx.lineWidth = 5
  ctx.strokeStyle = '#9aa3b2'
  ctx.fillStyle = '#ffffff'
  ctx.strokeText(pal.driverName, 256, 72)
  ctx.fillText(pal.driverName, 256, 72)

  // Top-right: dark team banner with team name + driver + number
  ctx.fillStyle = '#0d0f14'
  ctx.fillRect(578, 16, 408, 96)
  ctx.textAlign = 'left'
  ctx.font = '900 32px "Orbitron", "Arial Black", sans-serif'
  ctx.fillStyle = pal.accentHex
  ctx.fillText(pal.teamLabel, 598, 64)
  ctx.font = '800 30px "Rajdhani", "Arial", sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(pal.driverName, 742, 64)
  ctx.textAlign = 'right'
  ctx.font = 'italic 900 44px "Orbitron", "Arial Black", sans-serif'
  ctx.fillText(pal.driverNum, 970, 64)

  // Bottom-left: large dark-outlined white number
  ctx.textAlign = 'center'
  ctx.font = 'italic 900 280px "Orbitron", "Arial Black", sans-serif'
  ctx.lineWidth = 24
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#111318'
  ctx.fillStyle = '#ffffff'
  ctx.strokeText(pal.driverNum, 256, 330)
  ctx.fillText(pal.driverNum, 256, 330)

  // Bottom-right: large team-accent-outlined white number
  ctx.strokeStyle = pal.numStroke
  ctx.fillStyle = '#ffffff'
  ctx.strokeText(pal.driverNum, 768, 330)
  ctx.fillText(pal.driverNum, 768, 330)

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.flipY = false
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function recolorW17Canvas(tex: T.Texture, pal: LiveryPalette, isMainPaint: boolean) {
  const img = tex.image as HTMLCanvasElement | ImageBitmap | HTMLImageElement | undefined
  if (!img || typeof img !== 'object') return
  const w = 'naturalWidth' in img && img.naturalWidth ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img && img.naturalHeight ? img.naturalHeight : img.height
  if (!w || !h) return
  try {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h)
    const id = ctx.getImageData(0, 0, w, h)
    const d = id.data
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3]
      if (a < 10) continue
      const r = d[i], g = d[i + 1], b = d[i + 2]
      const x = (i / 4) % w
      const y = Math.floor((i / 4) / w)
      // Paint over the Mercedes star cluster on the upper-left of mercedes_paint_d
      if (pal.clearStars && isMainPaint && x > w * 0.16 && x < w * 0.68 && y > h * 0.11 && y < h * 0.36) {
        d[i] = pal.base[0]
        d[i + 1] = pal.base[1]
        d[i + 2] = pal.base[2]
        continue
      }
      // Teal / Petronas accent detection (strong green+blue relative to red)
      if (g > r + 28 && b > r + 22 && g > 70) {
        d[i] = pal.stripe[0]
        d[i + 1] = pal.stripe[1]
        d[i + 2] = pal.stripe[2]
      } else if (r > 70 && g > 70 && b > 70) {
        // Silver / light panel detection (keep subtle shading factor)
        const shade = Math.min(1.08, Math.max(0.75, (r + g + b) / (3 * 145)))
        d[i] = Math.min(255, Math.round(pal.panel[0] * shade))
        d[i + 1] = Math.min(255, Math.round(pal.panel[1] * shade))
        d[i + 2] = Math.min(255, Math.round(pal.panel[2] * shade))
      } else {
        // Dark carbon / base chassis
        const shade = 0.85 + Math.min(0.3, (r + g + b) / (3 * 120))
        d[i] = Math.min(255, Math.round(pal.base[0] * shade))
        d[i + 1] = Math.min(255, Math.round(pal.base[1] * shade))
        d[i + 2] = Math.min(255, Math.round(pal.base[2] * shade))
      }
    }
    ctx.putImageData(id, 0, 0)
    // Assign a brand-new CanvasTexture so we never mutate the cached W17 texture source!
    const clonedTex = tex.clone()
    clonedTex.image = canvas
    clonedTex.needsUpdate = true
    return clonedTex
  } catch {
    return undefined
  }
}

function makeHaasSideTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  // Bold sleek HAAS wordmark with crisp dark outline for contrast over black/white/red sidepod
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 900 205px "Orbitron", "Arial Black", sans-serif'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 20
  ctx.strokeStyle = '#0e1015'
  ctx.strokeText('HAAS', 512, 134)
  ctx.fillStyle = '#ffffff'
  ctx.fillText('HAAS', 512, 134)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeMoneyGramFinTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 220
  const ctx = c.getContext('2d')!
  // Clean white shark-fin strip matching the real Haas VF-26 engine cover
  ctx.fillStyle = '#f4f6f9'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#e10600'
  ctx.fillRect(0, 0, c.width, 14)
  ctx.fillRect(0, c.height - 14, c.width, 14)
  // Iconic red MoneyGram globe
  const cx = 132, cy = 110, r = 56
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#e10600'
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.56, Math.PI * 0.72, Math.PI * 1.88)
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(cx + r * 0.25, cy - r * 0.62)
  ctx.lineTo(cx + r * 0.72, cy - r * 0.22)
  ctx.lineTo(cx + r * 0.14, cy - r * 0.16)
  ctx.closePath()
  ctx.fill()
  // Crisp black MoneyGram wordmark
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '800 108px "Segoe UI", "Arial", sans-serif'
  ctx.fillStyle = '#111318'
  ctx.fillText('MoneyGram', 214, 114)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeHaasNoseTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 768
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  // Large racing red #87
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 900 156px "Orbitron", "Arial Black", sans-serif'
  ctx.lineWidth = 10
  ctx.strokeStyle = '#ffffff'
  ctx.strokeText('87', 128, 170)
  ctx.fillStyle = '#e10600'
  ctx.fillText('87', 128, 170)
  // Clean compact USA flag
  const fx = 68, fy = 335, fw = 120, fh = 68
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff'
    ctx.fillRect(fx, fy + (fh * i) / 13, fw, fh / 13 + 0.5)
  }
  ctx.fillStyle = '#3c3b6e'
  ctx.fillRect(fx, fy, fw * 0.44, (fh * 7) / 13)
  // Bold red HAAS roundel near nose tip
  ctx.strokeStyle = '#e10600'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(128, 560, 62, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = 'italic 900 84px "Orbitron", "Arial Black", sans-serif'
  ctx.fillStyle = '#e10600'
  ctx.fillText('H', 128, 564)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeWilliamsSideTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 900 154px "Orbitron", "Arial Black", sans-serif'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 18
  ctx.strokeStyle = '#041338'
  ctx.strokeText('WILLIAMS', 512, 134)
  ctx.fillStyle = '#ffffff'
  ctx.fillText('WILLIAMS', 512, 134)
  // Crisp cyan underline accent
  ctx.fillStyle = '#00c6ff'
  ctx.fillRect(104, 210, 816, 12)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeWilliamsFinTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 220
  const ctx = c.getContext('2d')!
  // Iconic Williams copper-top Duracell airbox/fin strip on deep navy
  ctx.fillStyle = '#061a4a'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#d4954a'
  ctx.fillRect(0, 0, 175, c.height)
  ctx.fillStyle = '#00c6ff'
  ctx.fillRect(0, c.height - 14, c.width, 14)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '900 108px "Orbitron", "Arial Black", sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('DURACELL', 208, 114)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeWilliamsNoseTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 768
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)
  // Bold white/cyan #23
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'italic 900 156px "Orbitron", "Arial Black", sans-serif'
  ctx.lineWidth = 12
  ctx.strokeStyle = '#041338'
  ctx.strokeText('23', 128, 170)
  ctx.fillStyle = '#ffffff'
  ctx.fillText('23', 128, 170)
  // Williams cyan diamond/stripe bars
  ctx.fillStyle = '#00c6ff'
  ctx.fillRect(58, 330, 140, 14)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(58, 354, 140, 8)
  // Crisp Williams 'W' monogram near nose tip
  ctx.font = 'italic 900 112px "Orbitron", "Arial Black", sans-serif'
  ctx.lineWidth = 10
  ctx.strokeStyle = '#041338'
  ctx.strokeText('W', 128, 540)
  ctx.fillStyle = '#00c6ff'
  ctx.fillText('W', 128, 540)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

// Raycast-conformed curved 3D decal panel that hugs the exact W17 bodywork surface.
function addConformedSideDecal(
  parent: T.Group,
  targets: T.Mesh[],
  tex: T.Texture,
  side: 1 | -1,
  zMin: number,
  zMax: number,
  yMin: number,
  yMax: number,
  offset = 0.014,
  segsZ = 16,
  segsY = 4,
  fallbackX = 0.62,
  minHitX = 0.04,
) {
  const ray = new T.Raycaster()
  const origin = new T.Vector3()
  const dir = new T.Vector3(-side, 0, 0)
  const geo = new T.PlaneGeometry(zMax - zMin, yMax - yMin, segsZ, segsY)
  const pos = geo.attributes.position as T.BufferAttribute
  const rawXs: (number | null)[] = []
  const zs: number[] = []
  const ys: number[] = []
  const validXs: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + (zMax - zMin) * 0.5) / (zMax - zMin)
    const v = (pos.getY(i) + (yMax - yMin) * 0.5) / (yMax - yMin)
    // Left-to-right facing each side: +X (right) reads rear(+Z)->front(-Z); -X (left) reads front(-Z)->rear(+Z)
    const z = side === 1 ? zMax - u * (zMax - zMin) : zMin + u * (zMax - zMin)
    const y = yMin + v * (yMax - yMin)
    zs.push(z)
    ys.push(y)
    origin.set(side * 2.5, y, z)
    ray.set(origin, dir)
    const res = ray.intersectObjects(targets, false)
    if (res.length > 0 && res[0].point.x * side >= minHitX) {
      const absX = Math.abs(res[0].point.x)
      rawXs.push(absX)
      validXs.push(absX)
    } else {
      rawXs.push(null)
    }
  }
  if (validXs.length < 4) {
    geo.dispose()
    return
  }
  validXs.sort((a, b) => a - b)
  const medX = validXs[Math.floor(validXs.length / 2)] || fallbackX
  // Clamp outliers to prevent raycast spikes when panel edges graze halo/airbox/opposite side
  const maxX = Math.min(fallbackX + 0.18, medX + 0.14)
  const minClampX = Math.max(minHitX, medX - 0.14)
  for (let i = 0; i < pos.count; i++) {
    const rx = rawXs[i]
    const absX = rx === null ? medX : Math.min(maxX, Math.max(minClampX, rx))
    pos.setXYZ(i, side * (absX + offset), ys[i], zs[i])
  }
  geo.computeVertexNormals()
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: T.DoubleSide,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.renderOrder = 3
  parent.add(mesh)
}

function addConformedTopDecal(
  parent: T.Group,
  targets: T.Mesh[],
  tex: T.Texture,
  xHalf: number,
  zFront: number,
  zRear: number,
  offset = 0.012,
) {
  const ray = new T.Raycaster()
  const origin = new T.Vector3()
  const dir = new T.Vector3(0, -1, 0)
  const geo = new T.PlaneGeometry(xHalf * 2, zRear - zFront, 4, 12)
  const pos = geo.attributes.position as T.BufferAttribute
  let hits = 0
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + xHalf) / (xHalf * 2)
    const v = (pos.getY(i) + (zRear - zFront) * 0.5) / (zRear - zFront)
    const x = -xHalf + u * xHalf * 2
    const z = zRear - v * (zRear - zFront)
    origin.set(x, 2.0, z)
    ray.set(origin, dir)
    const res = ray.intersectObjects(targets, false)
    if (res.length > 0) {
      const p = res[0].point
      pos.setXYZ(i, p.x, p.y + offset, p.z)
      hits++
    } else {
      pos.setXYZ(i, x, 0.36, z)
    }
  }
  if (hits < 4) {
    geo.dispose()
    return
  }
  geo.computeVertexNormals()
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: T.DoubleSide,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.renderOrder = 3
  parent.add(mesh)
}

async function loadReliveriedW17(name: string, env: T.Texture, pal: LiveryPalette) {
  const car = await loadF1Glb(
    './w17.glb',
    name,
    {
      steer: '',
      drs: [],
      wheels: [
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
  const bodyTargets: T.Mesh[] = []
  car.group.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    if (!mat) return
    const mn = (mat.name || '').toLowerCase()
    // Hide Mercedes-specific sponsor decals & steering wheel Mercedes emblem when using 3D panels
    if (mn.includes('mercedes_decal') || mn.includes('sw_decal')) {
      obj.visible = false
      return
    }
    // Replace Mercedes #63 number plate cleanly with team's real number & driver name
    if (mn.includes('number_63') || mn.includes('driver_63') || mn.includes('mercedes_number')) {
      const cm = mat.clone()
      cm.map = makeNumberSheet(pal)
      cm.alphaTest = 0.08
      cm.transparent = true
      cm.needsUpdate = true
      obj.material = cm
      return
    }
    if (mn.includes('mercedes_paint2')) {
      // Halo & secondary painted accents
      const cm = mat.clone()
      if (pal.haloWhite) {
        cm.map = null
        cm.color.setHex(pal.haloHex)
        cm.roughness = 0.22
        cm.metalness = 0.15
      } else {
        const next = mat.map ? recolorW17Canvas(mat.map, pal, false) : undefined
        if (next) cm.map = next
        else cm.color.setHex(pal.haloHex)
      }
      cm.needsUpdate = true
      obj.material = cm
    } else if (mn.includes('mercedes_paint')) {
      // Main body livery sheet
      bodyTargets.push(obj)
      const next = mat.map ? recolorW17Canvas(mat.map, pal, true) : undefined
      if (next) {
        const cm = mat.clone()
        cm.map = next
        cm.roughness = 0.24
        cm.metalness = 0.28
        cm.needsUpdate = true
        obj.material = cm
      }
    } else if (mn.includes('mercedes_carbon')) {
      bodyTargets.push(obj)
    }
  })

  // Attach raycast-conformed 3D sponsor decal panels matching the real Haas VF-26 / Williams FW48!
  if (bodyTargets.length > 0) {
    car.group.updateMatrixWorld(true)
    if (name === 'Haas VF-26') {
      const haasTex = makeHaasSideTexture()
      const mgTex = makeMoneyGramFinTexture()
      const noseTex = makeHaasNoseTexture()
      for (const side of [-1, 1] as const) {
        addConformedSideDecal(car.group, bodyTargets, haasTex, side, -0.15, 0.96, 0.34, 0.56, 0.015, 16, 4, 0.62, 0.35)
        addConformedSideDecal(car.group, bodyTargets, mgTex, side, 0.52, 1.46, 0.65, 0.81, 0.014, 12, 3, 0.16, 0.03)
      }
      addConformedTopDecal(car.group, bodyTargets, noseTex, 0.145, -2.18, -1.24, 0.014)
    } else if (name === 'Williams FW48') {
      const wilTex = makeWilliamsSideTexture()
      const finTex = makeWilliamsFinTexture()
      const noseTex = makeWilliamsNoseTexture()
      for (const side of [-1, 1] as const) {
        addConformedSideDecal(car.group, bodyTargets, wilTex, side, -0.15, 0.96, 0.34, 0.56, 0.015, 16, 4, 0.62, 0.35)
        addConformedSideDecal(car.group, bodyTargets, finTex, side, 0.52, 1.46, 0.65, 0.81, 0.014, 12, 3, 0.16, 0.03)
      }
      addConformedTopDecal(car.group, bodyTargets, noseTex, 0.145, -2.18, -1.24, 0.014)
    }
  }
  return car
}

// The four 2026 chassis use the same Blender rig. Liveries are embedded in each GLB.
const chassis26: F1GlbNodes = {
  steer: '',
  drs: [],
  wheels: [
    ['WHEEL_LF', 'WHEEL_LF', true, -2.9],
    ['WHEEL_RF', 'WHEEL_RF', true, 2.9],
    ['WHEEL_LR', 'WHEEL_LR', false, 0],
    ['WHEEL_RR', 'WHEEL_RR', false, 0],
  ],
}

export function loadVF26(env: T.Texture) {
  return loadF1Glb('./vf26.glb', 'Haas VF-26', chassis26, env)
}

export function loadFW48(env: T.Texture) {
  return loadF1Glb('./fw48.glb', 'Williams FW48', chassis26, env)
}

export function loadA526(env: T.Texture) {
  return loadF1Glb('./a526.glb', 'Alpine A526', chassis26, env)
}

export function loadVCARB01(env: T.Texture) {
  return loadF1Glb('./vcarb03.glb', 'Racing Bulls VCARB 03', chassis26, env)
}
