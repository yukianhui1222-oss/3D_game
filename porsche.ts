/// <reference types="vite/client" />
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import gt3Url from './gt3rs.glb?url&inline'
import { glow, groundShadow } from './car.ts'

// A small panoramic light rig keeps the curved paint readable on dark streets.
export function reflections() {
  const panel = document.createElement('canvas')
  panel.width = 512
  panel.height = 256
  const c = panel.getContext('2d')!
  const sky = c.createLinearGradient(0, 0, 0, 256)
  for (const [n, color] of [
    [0, '#9893d9'],
    [0.36, '#6575bc'],
    [0.51, '#301649'],
    [0.57, '#08071f'],
    [1, '#191933'],
  ] as const)
    sky.addColorStop(n, color)
  c.fillStyle = sky
  c.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#ff71b2' : '#69daff'
    c.fillRect(i * 64 + 7, 88, 6, 52)
    c.fillStyle = '#fffaff'
    c.fillRect(i * 64, 68, 46, 12)
  }
  const env = new T.CanvasTexture(panel)
  env.mapping = T.EquirectangularReflectionMapping
  env.colorSpace = T.SRGBColorSpace
  return env
}

export async function loadGT3(color: string, env = reflections()) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: group } = await loader.loadAsync(gt3Url)
  const finishes = new Map<string, T.MeshStandardMaterial>()
  group.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const mat = obj.material as T.MeshStandardMaterial
    finishes.set(mat.name, mat)
    mat.envMap = env
    mat.envMapIntensity = mat.name === 'Glass' ? 1.15 : 0.7
    if (mat.name === 'Lens') mat.depthWrite = false
    if (mat.name === 'Light') mat.emissiveIntensity = 2
  })
  const paint = finishes.get('Paint')!
  paint.color.set(color)
  // Keep the glass strip lit at night. Its emissive colour also follows the brake input.
  const red = finishes.get('Rear')!
  red.color = red.emissive
  red.emissiveIntensity = 1.55
  const wheels: T.Object3D[] = [],
    front: T.Group[] = []
  for (const code of ['FL', 'FR', 'RL', 'RR']) {
    const wheel = group.getObjectByName(code + 'Wheel')!
    const brake = group.getObjectByName(code + 'Brake')!
    if (code.startsWith('F')) {
      const pivot = new T.Group()
      pivot.position.copy(wheel.position)
      group.add(pivot)
      pivot.attach(wheel)
      pivot.attach(brake)
      front.push(pivot)
    }
    wheels.push(wheel)
  }
  group.add(groundShadow())
  const exhaust = [-1, 1].map((s) => {
    const tail = glow('#ff0738', 0.95, 0.33)
    tail.position.set(s * 0.48, 0.815, 2.115)
    const jet = glow('#42edff', 0.68, 0.78)
    jet.position.set(s * 0.065, 0.32, 2.44)
    jet.visible = false
    group.add(tail, jet)
    return jet
  })
  function steerFront(angle: number) {
    for (const pivot of front) pivot.rotation.y = -angle * 0.29
  }
  return { group, paint, red, wheels, exhaust, steerFront }
}
