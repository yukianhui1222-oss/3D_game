import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { glow, groundShadow } from './car.ts'

export async function loadW14(env: T.Texture) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: raw } = await loader.loadAsync('./w14.glb')
  const group = new T.Group()
  group.name = 'Mercedes-AMG W14'

  const model = new T.Group()
  model.add(raw)

  let paint: T.MeshStandardMaterial | null = null
  const red = new T.MeshBasicMaterial({ color: 0xff144a })

  raw.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    if (!mat) return
    mat.envMap = env
    mat.envMapIntensity = /glass|visor|mirror/i.test(mat.name) ? 1.25 : 0.85
    if (mat.name === 'BODY' || mat.name === '12_-_Car_Paint') paint = mat
    if (/rear_light/i.test(mat.name) && 'emissive' in mat) {
      mat.emissive?.setHex(0xff144a)
      mat.emissiveIntensity = 2.0
    }
  })

  // Auto-detect forward axis using steering wheel vs DRS rear wing, and orient front to -Z.
  model.updateMatrixWorld(true)
  const steerNode = raw.getObjectByName('STEER_HR_233')
  const drsNode = raw.getObjectByName('DRS_157') || raw.getObjectByName('FLAP_DRS_161')
  if (steerNode && drsNode) {
    const sb = new T.Box3().setFromObject(steerNode).getCenter(new T.Vector3())
    const db = new T.Box3().setFromObject(drsNode).getCenter(new T.Vector3())
    // Front should have smaller Z than rear (-Z is forward in Neon Rush).
    if (sb.z > db.z) model.rotation.y = Math.PI
  } else {
    model.rotation.y = Math.PI
  }

  // Scale to authentic ~5.45m F1 length, center X/Z, and rest tyres cleanly on y = 0.
  model.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(model)
  const size = box.getSize(new T.Vector3())
  const scale = 5.45 / Math.max(size.x, size.z, 0.001)
  model.scale.setScalar(scale)
  model.updateMatrixWorld(true)
  const scaled = new T.Box3().setFromObject(model)
  const center = scaled.getCenter(new T.Vector3())
  model.position.set(-center.x, -scaled.min.y, -center.z)
  model.updateMatrixWorld(true)

  group.add(model)

  // Wrap each wheel assembly at its true Box3 centre so spinning & front steering work cleanly.
  const wheels: T.Object3D[] = []
  const frontPivots: T.Group[] = []
  for (const name of ['WHEEL_LF_72', 'WHEEL_RF_92', 'WHEEL_LR_154', 'WHEEL_RR_108']) {
    const wNode = raw.getObjectByName(name)
    if (!wNode) continue
    const wb = new T.Box3().setFromObject(wNode)
    const wc = wb.getCenter(new T.Vector3())
    const pivot = new T.Group()
    pivot.position.copy(wc)
    const spin = new T.Group()
    pivot.add(spin)
    group.add(pivot)
    spin.attach(wNode)
    wheels.push(spin)
    if (name.includes('F_')) frontPivots.push(pivot)
  }

  // Add subtle rear rain-light glow & central exhaust flame.
  const rearGlow = glow('#ff0738', 0.55, 0.3)
  rearGlow.position.set(0, 0.42, 2.55)
  const jet = glow('#6ecfff', 0.72, 0.58)
  jet.position.set(0, 0.52, 2.6)
  jet.visible = false
  group.add(groundShadow(), rearGlow, jet)

  // Fallback paint handle if BODY material wasn't found.
  const paintMat =
    paint || new T.MeshStandardMaterial({ color: '#0c1016', metalness: 0.48, roughness: 0.22 })

  const drsFlap = raw.getObjectByName('DRS_157') || raw.getObjectByName('FLAP_DRS_161')
  const drsBase = drsFlap ? drsFlap.rotation.x : 0

  return {
    group,
    paint: paintMat,
    wheels,
    red,
    exhaust: [jet],
    points: { track: 0.86, axle: 1.7, pipe: 0, tail: 2.55, jetHeight: 0.52 },
    steerFront(turn: number) {
      for (const p of frontPivots) p.rotation.y = -turn * 0.28
    },
    wing(open: boolean, dt = 1) {
      if (!drsFlap) return
      const target = drsBase + (open ? 0.38 : 0)
      drsFlap.rotation.x += (target - drsFlap.rotation.x) * (1 - Math.exp(-20 * dt))
    },
  }
}
