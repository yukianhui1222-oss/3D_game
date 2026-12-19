import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { glow, groundShadow } from './car.ts'

export interface F1GlbNodes {
  steer: string
  drs: string[]
  wheels: [wheel: string, tire: string, front: boolean, camberDeg?: number][]
}

export async function loadF1Glb(url: string, name: string, nodes: F1GlbNodes, env: T.Texture) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: raw } = await loader.loadAsync(url)
  const group = new T.Group()
  group.name = name

  const model = new T.Group()
  model.add(raw)

  let paint: T.MeshStandardMaterial | null = null
  const red = new T.MeshBasicMaterial({ color: 0xff144a })

  raw.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    if (!mat) return
    mat.envMap = env
    mat.envMapIntensity = /glass|visor|mirror/i.test(mat.name) ? 1.25 : /paint/i.test(mat.name) ? 1.2 : 0.85
    for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap]) {
      if (tex) tex.anisotropy = 8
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

    if (!refBox.isEmpty() && centerWorld.distanceTo(originWorld) > 0.05) {
      // Off-center pivot (e.g. MCL39/SF-26/R26/W17/RB22):
      // align the spin axis with the wheel's baked camber angle so it spins with zero wobble.
      const steerPivot = new T.Group()
      steerPivot.name = `F1_STEER_${wi}`
      steerPivot.position.copy(centerWorld)
      group.add(steerPivot)
      const camberPivot = new T.Group()
      camberPivot.rotation.z = T.MathUtils.degToRad(camberDeg)
      steerPivot.add(camberPivot)
      const spinPivot = new T.Group()
      spinPivot.name = `F1_SPIN_${wi}`
      camberPivot.add(spinPivot)
      steerPivot.updateMatrixWorld(true)
      spinPivot.attach(wNode)
      wheels.push(spinPivot)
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

  const rearGlow = glow('#ff0738', 0.55, 0.3)
  rearGlow.position.set(0, 0.42, 2.55)
  const jet = glow('#6ecfff', 0.72, 0.58)
  jet.position.set(0, 0.52, 2.6)
  jet.visible = false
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
    },
    wing(open: boolean, dt = 1) {
      if (!drsFlap) return
      const target = drsBase + (open ? 0.32 : 0)
      drsFlap.rotation.x += (target - drsFlap.rotation.x) * (1 - Math.exp(-20 * dt))
    },
  }
}

export type LoadedF1 = Awaited<ReturnType<typeof loadF1Glb>>

// Lightweight clone that shares GPU geometries and textures with the loaded F1 car.
export function cloneF1(src: LoadedF1): LoadedF1 {
  const group = src.group.clone(true)
  const wheels: T.Object3D[] = []
  const frontPivots: T.Object3D[] = []
  group.traverse((obj) => {
    if (obj.name.startsWith('F1_SPIN_')) wheels.push(obj)
    else if (obj.name.startsWith('F1_STEER_')) frontPivots.push(obj)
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
    },
    wing() {},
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
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -3.176],
        ['WHEEL_RF', 'WHEEL_RF', true, 3.176],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -1.747],
        ['WHEEL_RF', 'WHEEL_RF', true, 1.746],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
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
        ['WHEEL_LF', 'WHEEL_LF', true, -2.282],
        ['WHEEL_RF', 'WHEEL_RF', true, 2.282],
        ['WHEEL_LR', 'WHEEL_LR', false, 0],
        ['WHEEL_RR', 'WHEEL_RR', false, 0],
      ],
    },
    env,
  )
}
